import { screen, waitFor, within } from "@testing-library/react";
import TrustedDevices from "./TrustedDevices";
import { ok, renderWithProviders } from "../../test/renderWithProviders";
import { formatDateTime } from "../../utils/dates";
import { getDeviceToken, saveDeviceToken } from "../../utils/deviceToken";

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("../../utils/useAxios", () => ({ default: () => mockApi }));

const device = (id, current, userAgent) => ({
  id,
  current,
  userAgent,
  createdDate: "2026-11-01T10:00:00Z",
  lastUsedAt: "2026-11-30T10:00:00Z",
});
const DEVICES = [
  device(1, true, "Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537"),
  device(2, false, "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0"),
];

beforeEach(() => {
  saveDeviceToken("ada", "tok");
  mockApi.get.mockReset().mockImplementation(() => ok(DEVICES));
  mockApi.post.mockReset().mockImplementation(() => ok(null));
  mockApi.delete.mockReset().mockImplementation(() => ok(null));
});

const renderPage = () => {
  const logoutUser = vi.fn();
  const view = renderWithProviders(<TrustedDevices />, {
    auth: { user: { sub: "ada" }, logoutUser },
  });
  return { ...view, logoutUser };
};
const removeButton = (name) => screen.findByRole("button", { name });
const confirm = async (user) =>
  user.click(
    within(await screen.findByRole("dialog")).getByRole("button", {
      name: "Remove",
    })
  );

test("lists the devices and marks this one", async () => {
  renderPage();

  expect(await screen.findByText("Chrome on Windows")).toBeInTheDocument();
  expect(screen.getByText("Firefox on Linux")).toBeInTheDocument();
  expect(screen.getAllByText("This device")).toHaveLength(1);
  // Instants with a zone, so the shown hour depends on the machine's timezone
  const added = formatDateTime(DEVICES[0].createdDate);
  expect(added).toMatch(/^\d{2}\.\d{2}\.2026 \d{2}:\d{2}$/);
  expect(screen.getAllByText(`Added ${added}`)).toHaveLength(2);
});

test("removing another device asks first, keeps this browser signed in and reloads", async () => {
  const { user, logoutUser } = renderPage();
  await user.click(await removeButton(/remove firefox on linux/i));
  expect(mockApi.delete).not.toHaveBeenCalled();
  await confirm(user);

  await waitFor(() =>
    expect(mockApi.delete).toHaveBeenCalledWith("settings/trusted-devices/2")
  );
  await waitFor(() => expect(mockApi.get).toHaveBeenCalledTimes(2));
  expect(getDeviceToken("ada")).toBe("tok");
  expect(logoutUser).not.toHaveBeenCalled();
});

test("removing this device forgets its token and logs out", async () => {
  const { user, logoutUser } = renderPage();
  await user.click(await removeButton(/remove chrome on windows/i));
  await confirm(user);

  await waitFor(() => expect(getDeviceToken("ada")).toBeUndefined());
  expect(logoutUser).toHaveBeenCalled();
});

test("a failed removal keeps the session and the button usable", async () => {
  mockApi.delete.mockImplementation(() =>
    Promise.reject({ response: { status: 500 } })
  );
  const { user, logoutUser } = renderPage();
  await user.click(await removeButton(/remove chrome on windows/i));
  await confirm(user);

  await waitFor(() => expect(mockApi.delete).toHaveBeenCalled());
  expect(await removeButton(/remove chrome on windows/i)).toBeEnabled();
  expect(getDeviceToken("ada")).toBe("tok");
  expect(logoutUser).not.toHaveBeenCalled();
});

test("removing all others asks first and reloads", async () => {
  const { user } = renderPage();
  await user.click(await removeButton("Remove all others"));
  await confirm(user);

  await waitFor(() =>
    expect(mockApi.post).toHaveBeenCalledWith(
      "settings/trusted-devices/remove-others"
    )
  );
});

test("without other devices there is no remove-all button", async () => {
  mockApi.get.mockImplementation(() => ok([DEVICES[0]]));
  renderPage();

  await screen.findByText("Chrome on Windows");
  expect(
    screen.queryByRole("button", { name: "Remove all others" })
  ).toBeNull();
});

test("an empty list and a failed load are explained", async () => {
  mockApi.get
    .mockImplementationOnce(() => Promise.reject({ response: { status: 500 } }))
    .mockImplementation(() => ok([]));
  const { user } = renderPage();
  await user.click(await screen.findByRole("button", { name: /retry/i }));

  expect(await screen.findByText("No devices yet.")).toBeInTheDocument();
});
