import { screen, waitFor } from "@testing-library/react";
import Settings from "./Settings";
import { ok, renderWithProviders } from "../../test/renderWithProviders";

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
// Has its own tests and requests
vi.mock("./TrustedDevices", () => ({ default: () => null }));
vi.mock("../../utils/useAxios", () => ({ default: () => mockApi }));

const SETTINGS = {
  email: "ada@example.com",
  name: "Ada",
  surname: null, // registration allows no surname
  totpEnabled: false,
};

beforeEach(() => {
  mockApi.get.mockReset().mockImplementation(() => ok(SETTINGS));
  mockApi.post.mockReset().mockImplementation(() => ok({}));
});

const renderSettings = (auth = {}) =>
  renderWithProviders(<Settings />, {
    auth: { logoutUser: vi.fn(), adoptTokens: vi.fn(), ...auth },
  });

const ROTATED_TOKENS = {
  accessToken: "new-access",
  refreshToken: "new-refresh",
};
const BACKUP_CODES = ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"];

/** The 2FA setup endpoints: a QR code, then the fresh token pair verify-setup answers. */
const mockTotpSetup = () =>
  mockApi.post.mockImplementation((url) => {
    if (url === "auth/totp/setup") {
      return ok({ qrCodeImage: "iVBORw0KGgo=", secret: "SECRETKEY" });
    }
    if (url === "auth/totp/verify-setup") {
      return ok({ ...ROTATED_TOKENS, backupCodes: BACKUP_CODES });
    }
    return ok({});
  });

// Regression (F10): the whole settings object was sent back, so a null surname hit
// UpdateSettingsRequest's @NotNull and every save answered 400
test("saving the names sends only them, with an empty surname as ''", async () => {
  const { user } = renderSettings();
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: /email/i })).toHaveValue(
      "ada@example.com"
    )
  );
  await user.click(screen.getByRole("button", { name: "Save Settings" }));
  await waitFor(() =>
    expect(mockApi.post).toHaveBeenCalledWith("settings/update", {
      name: "Ada",
      surname: "",
    })
  );
});

// Regression (F12): reopening the dialog showed the passwords typed before
test("closing the change-password dialog clears the typed passwords", async () => {
  const { user } = renderSettings();
  await user.click(
    await screen.findByRole("button", { name: "Change Password" })
  );
  const current = await screen.findByLabelText(/current password/i);
  await user.type(current, "Secret123!");
  expect(current).toHaveValue("Secret123!");

  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByLabelText(/current password/i)).toBeNull()
  );

  await user.click(screen.getByRole("button", { name: "Change Password" }));
  expect(await screen.findByLabelText(/current password/i)).toHaveValue("");
});

// F11: the switch used to have no accessible name
test("the 2FA switch has a label", async () => {
  renderSettings();
  expect(
    await screen.findByRole("switch", {
      name: /two-factor authentication/i,
    })
  ).toBeInTheDocument();
});

// Regression (code quality F1): verify-setup revokes every session and answers new tokens; the
// page kept the revoked ones, so the next request logged the user out
test("enabling 2FA keeps the user signed in with the rotated tokens", async () => {
  mockTotpSetup();
  const adoptTokens = vi.fn();
  const { user } = renderSettings({ adoptTokens });
  await user.click(
    await screen.findByRole("switch", { name: /two-factor authentication/i })
  );
  await user.type(
    await screen.findByRole("textbox", { name: "Verification Code" }),
    "123456"
  );
  await user.type(screen.getByLabelText(/^password/i), "Secret123!");
  await user.click(
    screen.getByRole("button", { name: "Verify and Enable 2FA" })
  );

  await waitFor(() =>
    expect(adoptTokens).toHaveBeenCalledWith(
      expect.objectContaining(ROTATED_TOKENS)
    )
  );
  expect(mockApi.post).toHaveBeenCalledWith("auth/totp/verify-setup", {
    code: "123456",
    password: "Secret123!",
  });
  // The codes can't be shown again, so Escape doesn't close them
  expect(await screen.findByText("AAAA-BBBB-CCCC")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.getByText("DDDD-EEEE-FFFF")).toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: "I have saved my codes" })
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() =>
    expect(
      screen.getByRole("switch", { name: /two-factor authentication/i })
    ).toBeChecked()
  );
});

// Regression: the dialog could be closed while the codes were being created, and they can't be shown again
describe("the 2FA dialog while a request runs", () => {
  /** Opens the dialog and submits it; the request answers when `resolve` / `reject` is called. */
  async function submitDialog({ totpEnabled, codeLabel, button, url }) {
    const pending = {};
    const answer = new Promise((resolve, reject) => {
      Object.assign(pending, { resolve, reject });
    });
    mockApi.get.mockImplementation(() => ok({ ...SETTINGS, totpEnabled }));
    mockTotpSetup();
    const others = mockApi.post.getMockImplementation();
    mockApi.post.mockImplementation((requested, ...rest) =>
      requested === url ? answer : others(requested, ...rest)
    );
    const { user } = renderSettings();
    const toggle = await screen.findByRole("switch", {
      name: /two-factor authentication/i,
    });
    await waitFor(() => expect(toggle).toBeEnabled());
    await user.click(toggle);
    await user.type(
      await screen.findByRole("textbox", { name: codeLabel }),
      "123456"
    );
    await user.type(screen.getByLabelText(/^password/i), "Secret123!");
    await user.click(screen.getByRole("button", { name: button }));
    await waitFor(() =>
      expect(mockApi.post).toHaveBeenCalledWith(url, expect.anything())
    );
    return { user, ...pending };
  }

  const closeButton = () => document.querySelector(".mantine-Modal-close");
  const ENABLE = {
    totpEnabled: false,
    codeLabel: "Verification Code",
    button: "Verify and Enable 2FA",
    url: "auth/totp/verify-setup",
  };
  const REGENERATE = {
    totpEnabled: true,
    codeLabel: /current 2fa code/i,
    button: "Get new backup codes",
    url: "auth/totp/backup-codes",
  };

  test.each([
    ["enabling", ENABLE],
    ["getting new codes", REGENERATE],
  ])("%s can't be dismissed and shows the codes", async (_name, request) => {
    const { user, resolve } = await submitDialog(request);

    await waitFor(() => expect(closeButton()).toBeNull());
    await user.keyboard("{Escape}");
    await user.click(document.querySelector(".mantine-Modal-overlay"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    resolve({ data: { ...ROTATED_TOKENS, backupCodes: BACKUP_CODES } });
    expect(await screen.findByText("AAAA-BBBB-CCCC")).toBeInTheDocument();
    // Still locked; closing is animated, so only a dialog that stays is proof
    expect(closeButton()).toBeNull();
    await user.keyboard("{Escape}");
    await user.click(document.querySelector(".mantine-Modal-overlay"));
    await new Promise((done) => {
      setTimeout(done, 400);
    });
    expect(screen.getByText("AAAA-BBBB-CCCC")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "I have saved my codes" })
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("a rejected request makes it closable again", async () => {
    const { user, reject } = await submitDialog(REGENERATE);
    await waitFor(() => expect(closeButton()).toBeNull());

    reject({ response: { status: 400 } });

    await waitFor(() => expect(closeButton()).not.toBeNull());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("before anything is submitted it closes as usual", async () => {
    mockTotpSetup();
    const { user } = renderSettings();
    await user.click(
      await screen.findByRole("switch", { name: /two-factor authentication/i })
    );
    await screen.findByRole("textbox", { name: "Verification Code" });
    expect(closeButton()).not.toBeNull();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

// The dialog used to have no title, so it had no accessible name
test("the 2FA dialog has an accessible name", async () => {
  mockTotpSetup();
  const { user } = renderSettings();
  await user.click(
    await screen.findByRole("switch", { name: /two-factor authentication/i })
  );
  expect(
    await screen.findByRole("dialog", {
      name: "Set up two-factor authentication",
    })
  ).toBeInTheDocument();
});

// SEC-01: the email changed with nothing but a session
describe("changing the email address", () => {
  const NEW_EMAIL = "new@example.com";

  const typeEmail = async (user) => {
    const email = screen.getByRole("textbox", { name: /email/i });
    await waitFor(() => expect(email).toHaveValue("ada@example.com"));
    await user.clear(email);
    await user.type(email, NEW_EMAIL);
    return email;
  };
  const save = (user) =>
    user.click(screen.getByRole("button", { name: "Save Settings" }));

  test("asks for the password, keeps the old address and shows the pending one", async () => {
    mockApi.post.mockImplementation(() =>
      ok({ ...SETTINGS, pendingEmail: NEW_EMAIL })
    );
    const { user } = renderSettings();
    expect(screen.queryByLabelText(/current password/i)).toBeNull();
    const email = await typeEmail(user);
    await user.type(screen.getByLabelText(/current password/i), "Secret123!");
    await save(user);

    expect(
      await screen.findByText(/waiting for confirmation: new@example.com/i)
    ).toBeInTheDocument();
    expect(mockApi.post).toHaveBeenCalledWith("settings/update", {
      email: NEW_EMAIL,
      name: "Ada",
      surname: "",
      currentPassword: "Secret123!",
    });
    expect(email).toHaveValue("ada@example.com");
    expect(screen.queryByLabelText(/current password/i)).toBeNull();
  });

  test("with 2FA it also asks for a code and sends it", async () => {
    mockApi.get.mockImplementation(() =>
      ok({ ...SETTINGS, totpEnabled: true })
    );
    const { user } = renderSettings();
    await typeEmail(user);
    await user.type(screen.getByLabelText(/current password/i), "Secret123!");
    await user.type(screen.getByLabelText(/2fa code/i), "AAAA-BBBB-CCCC");
    await save(user);

    await waitFor(() =>
      expect(mockApi.post).toHaveBeenCalledWith(
        "settings/update",
        expect.objectContaining({ verificationCode: "AAAA-BBBB-CCCC" })
      )
    );
  });

  // Regression: the old address was sent along, which the server took for another email change
  test("a save after the new address was confirmed elsewhere adopts it", async () => {
    mockApi.get.mockImplementation(() =>
      ok({ ...SETTINGS, pendingEmail: NEW_EMAIL })
    );
    mockApi.post.mockImplementation(() =>
      ok({ ...SETTINGS, email: NEW_EMAIL, pendingEmail: null })
    );
    const { user } = renderSettings();
    expect(
      await screen.findByText(/waiting for confirmation/i)
    ).toBeInTheDocument();
    await save(user);

    const email = screen.getByRole("textbox", { name: /email/i });
    await waitFor(() => expect(email).toHaveValue(NEW_EMAIL));
    expect(mockApi.post).toHaveBeenCalledWith("settings/update", {
      name: "Ada",
      surname: "",
    });
    expect(screen.queryByText(/waiting for confirmation/i)).toBeNull();
    expect(screen.queryByLabelText(/current password/i)).toBeNull();

    // The adopted address is the one later saves compare with
    await user.clear(email);
    await user.type(email, "ada@example.com");
    expect(screen.getByLabelText(/current password/i)).toBeInTheDocument();
  });

  test("a rejected password keeps what was typed", async () => {
    mockApi.post.mockImplementation(() =>
      Promise.reject({ response: { status: 400 } })
    );
    const { user } = renderSettings();
    const email = await typeEmail(user);
    await user.type(screen.getByLabelText(/current password/i), "wrong");
    await save(user);

    await waitFor(() => expect(mockApi.post).toHaveBeenCalled());
    expect(email).toHaveValue(NEW_EMAIL);
  });
});
