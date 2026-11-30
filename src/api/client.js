import axios from "axios";
import { jwtDecode } from "jwt-decode";
import showNotification from "../components/showNotification";
import { toLocalDateTime } from "../utils/dates";

// Render's free tier can take close to a minute to wake up, so the timeout leaves room for a cold start.
export const REQUEST_TIMEOUT_MS = 60000;
export const NETWORK_ERROR_MESSAGE =
  "Network error. Check your connection and try again.";
export const TOO_MANY_REQUESTS_MESSAGE =
  "Too many requests. Try again after a few minutes";

const tokensKey = () => import.meta.env.VITE_AUTH_TOKENS_LOCAL_STORAGE_KEY;

/** The one client every authenticated call goes through (see useAxios). */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
});

/** Interceptor-free client for the refresh call, so a failed refresh can't trigger another refresh. */
export const refreshClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
});

let handlers = { onTokensRefreshed: () => {}, onAuthFailure: () => {} };

/** Called once by AuthProvider so the client can update React state and log out. */
export function configureAuth(newHandlers) {
  handlers = { ...handlers, ...newHandlers };
}

export function readTokens() {
  try {
    return JSON.parse(localStorage.getItem(tokensKey())) ?? null;
  } catch {
    localStorage.removeItem(tokensKey());
    return null;
  }
}

/**
 * Stores the session of an answer that carries one, and returns it. Only the two tokens: the rest of the answer
 * (backup codes, device token) must never end up in the session.
 */
export function saveTokens({ accessToken, refreshToken }) {
  const tokens = { accessToken, refreshToken };
  localStorage.setItem(tokensKey(), JSON.stringify(tokens));
  return tokens;
}

/** The access token's claims (`sub` is the username), or null when there is none or it can't be decoded. */
export function decodeUser(tokens) {
  try {
    return tokens?.accessToken ? jwtDecode(tokens.accessToken) : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  try {
    return jwtDecode(token).exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

// Statuses with which the refresh endpoint says the session is gone (JWT_* / missing header are 401).
// Anything else (429 rate limit, 5xx while Render wakes up or deploys) is transient: stay logged in.
const SESSION_GONE_STATUSES = [401, 403];

function authFailure(error) {
  error.isAuthFailure = true;
  // Log out once: requests whose 401 arrives after the logout cleared the tokens just fail quietly
  if (readTokens()) {
    handlers.onAuthFailure();
  }
  return error;
}

// Refresh tokens are single-use: a refresh ends the tokens it replaces. Tabs
// share localStorage but not this module, so two tabs refreshing with the same token would make
// the second one fail and log both out. The Web Locks API (all evergreen browsers) makes tabs
// refresh one at a time; without it the refresh just runs.
const REFRESH_LOCK = "mtg-wallet-token-refresh";

function withRefreshLock(task) {
  return globalThis.navigator?.locks?.request
    ? globalThis.navigator.locks.request(REFRESH_LOCK, task)
    : task();
}

/** Tokens another tab stored after this tab last read them, if they are still usable. */
function refreshedElsewhere(staleAccessToken) {
  const latest = readTokens();
  return latest?.accessToken &&
    latest.accessToken !== staleAccessToken &&
    !isTokenExpired(latest.accessToken)
    ? latest
    : null;
}

async function doRefresh(staleAccessToken) {
  // Waiting for the lock: another tab may have refreshed in the meantime, so use its tokens
  const fromOtherTab = refreshedElsewhere(staleAccessToken);
  if (fromOtherTab) {
    handlers.onTokensRefreshed(fromOtherTab);
    return fromOtherTab;
  }
  const tokens = readTokens();
  const refreshToken = tokens?.refreshToken;
  if (isTokenExpired(refreshToken)) {
    throw authFailure(new Error("Refresh token expired"));
  }
  let response;
  try {
    response = await refreshClient.post(
      import.meta.env.VITE_REFRESH_TOKEN_URL,
      {},
      { headers: { Authorization: `Bearer ${refreshToken}` } }
    );
  } catch (error) {
    // Another tab refreshed while this request was in flight (which revoked the token sent here)
    const latest = refreshedElsewhere(tokens?.accessToken);
    if (latest && latest.refreshToken !== refreshToken) {
      handlers.onTokensRefreshed(latest);
      return latest;
    }
    // Network errors, timeouts, 429 and 5xx say nothing about the session, so stay logged in
    throw SESSION_GONE_STATUSES.includes(error.response?.status)
      ? authFailure(error)
      : error;
  }
  if (!response?.data?.accessToken) {
    throw authFailure(new Error("Failed to refresh token"));
  }
  const newTokens = saveTokens(response.data);
  handlers.onTokensRefreshed(newTokens);
  return newTokens;
}

let refreshing = null;

/**
 * All callers share one in-flight refresh. It is cleared when it settles, so the next expiry refreshes again.
 * `staleAccessToken` is the token that stopped working (by default the stored one): when the stored token
 * differs, another tab already refreshed, and its tokens are used instead of rotating them again.
 * @param {string | null | undefined} [staleAccessToken]
 */
export function refreshTokens(staleAccessToken = readTokens()?.accessToken) {
  refreshing ??= withRefreshLock(() => doRefresh(staleAccessToken)).finally(
    () => {
      refreshing = null;
    }
  );
  return refreshing;
}

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === "[object Object]";
}

// The backend stores LocalDateTime in the user's local time, so top-level Date fields are sent as
// local wall-clock strings (no zone). Works on a copy so the caller's object isn't changed.
function serializeDates(data) {
  if (!isPlainObject(data)) {
    return data;
  }
  const serialized = { ...data };
  Object.keys(serialized).forEach((key) => {
    if (serialized[key] instanceof Date) {
      serialized[key] = toLocalDateTime(serialized[key]);
    }
  });
  return serialized;
}

const sessionChangeListeners = new Set();

/**
 * Runs `listener` when the logged-in user changes (logout, or another user's login, also from another tab),
 * for module-level state that belongs to one session. Returns the unsubscribe function.
 * @param {() => void} listener
 */
export function onSessionChange(listener) {
  sessionChangeListeners.add(listener);
  return () => sessionChangeListeners.delete(listener);
}

/** Called by AuthContext whenever its user changes. */
export function notifySessionChange() {
  sessionChangeListeners.forEach((listener) => listener());
}

api.interceptors.request.use(async (config) => {
  config.data = serializeDates(config.data);
  const tokens = readTokens();
  if (!tokens?.accessToken) {
    if (config.sessionUser) {
      throw new axios.CanceledError(
        "Session ended before the request was sent"
      );
    }
    return config;
  }
  const accessToken = isTokenExpired(tokens.accessToken)
    ? (await refreshTokens()).accessToken
    : tokens.accessToken;
  // `{ sessionUser: user.sub }`: the request only goes out under that user's session. Checked on the
  // token actually attached (after any refresh, which may adopt another tab's newer login).
  if (
    config.sessionUser &&
    decodeUser({ accessToken })?.sub !== config.sessionUser
  ) {
    throw new axios.CanceledError("The session changed to another user");
  }
  config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

/** The server's error text (a plain-string body), or `fallback` when there is none. */
export function getErrorMessage(error, fallback = "Something went wrong") {
  const data = error?.response?.data;
  return typeof data === "string" && data ? data : fallback;
}

// Pass `{ silentErrors: true }` in a request's config when the page shows the error itself
function notifyError(error) {
  if (
    error?.isAuthFailure ||
    axios.isCancel(error) ||
    error?.config?.silentErrors
  ) {
    return;
  }
  if (!error?.response) {
    showNotification(NETWORK_ERROR_MESSAGE, "error");
  } else if (error.response.status === 429) {
    showNotification(TOO_MANY_REQUESTS_MESSAGE, "error");
  } else if (typeof error.response.data === "string" && error.response.data) {
    showNotification(error.response.data, "error");
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config;
    const status = error?.response?.status;
    // A failed refresh from the request interceptor also lands here (with the refresh call's
    // config), so isAuthFailure keeps it from triggering another refresh
    const canRetry = original && !original._retry && !error.isAuthFailure;
    if ((status === 401 || status === 403) && canRetry) {
      original._retry = true;
      // The token this request sent, not the stored one: if another tab rotated the tokens meanwhile
      // (which revoked this one), the stored tokens are already new and this tab adopts them
      const sentAccessToken = String(
        original.headers?.Authorization ?? ""
      ).replace(/^Bearer /, "");
      let tokens;
      try {
        tokens = await refreshTokens(sentAccessToken || undefined);
      } catch (refreshError) {
        notifyError(refreshError);
        throw refreshError;
      }
      original.headers.Authorization = `Bearer ${tokens.accessToken}`;
      // The retry runs through this interceptor again, which shows any error it gets
      return api(original);
    }
    notifyError(error);
    throw error;
  }
);

/**
 * Client for the public auth endpoints (login, sign-up, password reset, email verification, ...).
 * No token handling, but the same base URL, timeout and error toasts as `api`.
 */
export const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
});

publicApi.interceptors.response.use(
  (response) => response,
  (error) => {
    notifyError(error);
    throw error;
  }
);
