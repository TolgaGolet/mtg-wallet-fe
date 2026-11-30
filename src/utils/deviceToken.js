// @ts-check
// A login makes this browser a trusted device: other people's wrong guesses then can't lock its owner
// out here. The token never replaces the password, so it stays after a logout. Kept per username, so
// people sharing a browser don't overwrite each other's. Login works without it (e.g. blocked storage).
const STORAGE_KEY = "deviceTokens";

/** @returns {Record<string, string>} */
function readAll() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

/** @param {Record<string, string>} tokens */
function writeAll(tokens) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Not stored: the next login just counts as one from an unknown device
  }
}

/**
 * @param {string | undefined} username
 * @returns {string | undefined}
 */
export function getDeviceToken(username) {
  const tokens = readAll();
  return username && Object.hasOwn(tokens, username)
    ? tokens[username]
    : undefined;
}

/**
 * Does nothing without a token (the server sends one only for a newly trusted browser).
 * @param {string} username
 * @param {string | null | undefined} token
 */
export function saveDeviceToken(username, token) {
  if (token) {
    writeAll({ ...readAll(), [username]: token });
  }
}

/** @param {string} username */
export function forgetDeviceToken(username) {
  const { [username]: _removed, ...rest } = readAll();
  writeAll(rest);
}
