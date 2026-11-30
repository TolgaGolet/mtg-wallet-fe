import {
  forgetDeviceToken,
  getDeviceToken,
  saveDeviceToken,
} from "./deviceToken";

test("tokens are kept per username", () => {
  saveDeviceToken("ada", "a");
  saveDeviceToken("bob", "b");
  expect(getDeviceToken("ada")).toBe("a");
  forgetDeviceToken("ada");
  expect(getDeviceToken("ada")).toBeUndefined();
  expect(getDeviceToken("bob")).toBe("b");
});

test("an answer without a token keeps the stored one", () => {
  saveDeviceToken("ada", "a");
  saveDeviceToken("ada", null);
  expect(getDeviceToken("ada")).toBe("a");
});

test("usernames that are object property names are just usernames", () => {
  expect(getDeviceToken("constructor")).toBeUndefined();
  expect(getDeviceToken(undefined)).toBeUndefined();
});

test("broken or blocked storage never throws", () => {
  localStorage.setItem("deviceTokens", "{broken");
  expect(getDeviceToken("ada")).toBeUndefined();
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(() => saveDeviceToken("ada", "a")).not.toThrow();
  spy.mockRestore();
});
