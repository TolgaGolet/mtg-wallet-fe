import { screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import NetValueCard from "./NetValueCard";
import { resetHomeCurrencySave } from "./homeCurrencySave";
import { formatDateTime } from "../../utils/dates";
import { ok, renderWithProviders } from "../../test/renderWithProviders";

const mockApi = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../../utils/useAxios", () => ({ default: () => mockApi }));

const ENUMS = {
  currencies: [
    { value: "TRY", label: "Turkish Lira" },
    { value: "USD", label: "US Dollar" },
  ],
  selectedCurrency: null,
};
const GAIN = { netValue: 1500, profitLoss: 250.5, profitLossPercentage: 20 };

/** Answers home/enums and home/net-value with the given functions. */
const mockHome = ({
  enums = () => ok(ENUMS),
  netValue = () => ok(GAIN),
} = {}) =>
  mockApi.get
    .mockReset()
    .mockImplementation((url, config) =>
      url === "home/enums" ? enums() : netValue(config.params)
    );

const callsTo = (url) =>
  mockApi.get.mock.calls.filter(([calledUrl]) => calledUrl === url);
const netValueParams = () =>
  callsTo("home/net-value").map(([, config]) => config.params);

beforeEach(() => {
  resetHomeCurrencySave();
  mockHome();
});

const renderCard = (props = {}) =>
  renderWithProviders(<NetValueCard {...props} />, {
    auth: { user: { sub: "ada" } },
  });

const hideButton = () => screen.getByRole("button", { name: "Hide balances" });

test("shows the net value and a gain with its percentage in the selected currency", async () => {
  renderCard();

  expect(await screen.findByText("₺ 1,500.00")).toBeInTheDocument();
  expect(screen.getByText("₺ 250.50")).toBeInTheDocument();
  expect(screen.getByText(/\(20%\)/)).toBeInTheDocument();
  expect(netValueParams()).toEqual([
    { currencyValue: "TRY", intervalValue: "D" },
  ]);
});

test("a loss is shown with its minus sign", async () => {
  mockHome({
    netValue: () =>
      ok({ netValue: 900, profitLoss: -100, profitLossPercentage: -10 }),
  });
  renderCard();

  expect(await screen.findByText("-₺ 100.00")).toBeInTheDocument();
  expect(screen.getByText(/\(-10%\)/)).toBeInTheDocument();
});

test("without any net value it asks the user to add an account", async () => {
  mockHome({ netValue: () => ok(null) });
  renderCard();

  expect(
    await screen.findByText("Add an account to see your net value.")
  ).toBeInTheDocument();
});

test("hiding balances masks the amounts and is announced with aria-pressed", async () => {
  const { user } = renderCard();
  await screen.findByText("₺ 1,500.00");
  expect(hideButton()).toHaveAttribute("aria-pressed", "false");

  await user.click(hideButton());

  expect(hideButton()).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("******")).toBeInTheDocument();
  expect(screen.getByText("*** (**%)")).toBeInTheDocument();
  expect(screen.queryByText("₺ 1,500.00")).toBeNull();
});

test("hidden balances stay hidden on the next visit", async () => {
  const { user, unmount } = renderCard();
  await screen.findByText("₺ 1,500.00");
  await user.click(hideButton());
  unmount();

  renderCard();

  await waitFor(() => expect(screen.getByText("******")).toBeInTheDocument());
  expect(hideButton()).toHaveAttribute("aria-pressed", "true");
});

test("picking an interval reloads the net value for it and marks it pressed", async () => {
  const { user } = renderCard();
  await screen.findByText("₺ 1,500.00");

  await user.click(screen.getByRole("button", { name: "Monthly" }));

  await waitFor(() =>
    expect(netValueParams().at(-1)).toEqual({
      currencyValue: "TRY",
      intervalValue: "M",
    })
  );
  expect(screen.getByRole("button", { name: "Monthly" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  expect(screen.getByRole("button", { name: "Daily" })).toHaveAttribute(
    "aria-pressed",
    "false"
  );
});

test("a changed reloadKey loads the net value again (e.g. after a saved transaction)", async () => {
  function Parent() {
    const [reloadKey, setReloadKey] = useState(0);
    return (
      <>
        <button onClick={() => setReloadKey((key) => key + 1)}>Saved</button>
        <NetValueCard reloadKey={reloadKey} />
      </>
    );
  }
  const { user } = renderWithProviders(<Parent />, {
    auth: { user: { sub: "ada" } },
  });
  await screen.findByText("₺ 1,500.00");
  expect(callsTo("home/net-value")).toHaveLength(1);

  await user.click(screen.getByRole("button", { name: "Saved" }));

  await waitFor(() => expect(callsTo("home/net-value")).toHaveLength(2));
  expect(callsTo("home/enums")).toHaveLength(1);
});

test("a failed net value load retries only the net value", async () => {
  mockHome({
    netValue: vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 500 } })
      .mockImplementation(() => ok(GAIN)),
  });
  const { user } = renderCard();

  await user.click(await screen.findByRole("button", { name: /retry/i }));

  expect(await screen.findByText("₺ 1,500.00")).toBeInTheDocument();
  expect(callsTo("home/enums")).toHaveLength(1);
});

test("a failed currency load retries the currencies, then loads the net value", async () => {
  mockHome({
    enums: vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 500 } })
      .mockImplementation(() => ok(ENUMS)),
  });
  const { user } = renderCard();

  await user.click(await screen.findByRole("button", { name: /retry/i }));

  expect(await screen.findByText("₺ 1,500.00")).toBeInTheDocument();
  expect(callsTo("home/enums")).toHaveLength(2);
});

const conversion = (values) => ({
  available: true,
  outdated: false,
  publishedAt: "2026-11-10T09:00:00Z",
  rates: [
    { currency: { value: "USD", label: "US Dollar" }, rate: 40.5 },
    { currency: { value: "EUR", label: "Euro" }, rate: 47.12345 },
  ],
  ...values,
});
const mockConversion = (value) =>
  mockHome({ netValue: () => ok({ ...GAIN, conversion: value }) });

test("shows the exchange rates the total was worked out with, and their local time", async () => {
  mockConversion(conversion());
  renderCard();

  expect(
    await screen.findByText(
      `1 USD = 40.50 TRY · 1 EUR = 47.1235 TRY (${formatDateTime("2026-11-10T09:00:00Z")})`
    )
  ).toBeInTheDocument();
  expect(screen.queryByText(/out of date/)).toBeNull();
});

test("a rate below 1 is shown the other way round", async () => {
  mockHome({
    enums: () =>
      ok({ ...ENUMS, selectedCurrency: { value: "USD", label: "US Dollar" } }),
    netValue: () =>
      ok({
        ...GAIN,
        conversion: conversion({
          rates: [{ currency: { value: "TRY" }, rate: 0.025 }],
        }),
      }),
  });
  renderCard();

  expect(await screen.findByText(/1 USD = 40\.00 TRY/)).toBeInTheDocument();
});

test("outdated rates come with a warning, and the total stays", async () => {
  mockConversion(conversion({ outdated: true }));
  renderCard();

  const warning = await screen.findByText(/exchange rates are out of date/);
  expect(warning.closest("[role=status]")).not.toBeNull();
  expect(screen.getByText(/1 USD = 40\.50 TRY/)).toBeInTheDocument();
  expect(screen.getByText("₺ 1,500.00")).toBeInTheDocument();
});

// A status element that appears together with its text is often not read out
test("the warning appears inside a status that was already on the page", async () => {
  let answer;
  mockHome({ netValue: () => new Promise((resolve) => (answer = resolve)) });
  renderCard();
  await waitFor(() => expect(answer).toBeDefined());
  const statuses = screen.getAllByRole("status");

  answer(ok({ ...GAIN, conversion: conversion({ outdated: true }) }));

  const warning = await screen.findByText(/exchange rates are out of date/);
  expect(statuses).toContain(warning.closest("[role=status]"));
});

test("without rates it says that only the picked currency is counted", async () => {
  mockConversion(
    conversion({ available: false, publishedAt: null, rates: [] })
  );
  renderCard();

  const warning = await screen.findByText(
    /only your TRY\s+accounts are counted/
  );
  expect(warning.closest("[role=status]")).not.toBeNull();
  expect(screen.queryByText(/1 USD/)).toBeNull();
});

test.each([
  ["nothing had to be converted", null],
  ["the backend doesn't convert yet", undefined],
])("no rates or warning when %s", async (_case, value) => {
  mockConversion(value);
  renderCard();

  expect(await screen.findByText("₺ 1,500.00")).toBeInTheDocument();
  expect(screen.queryByText(/exchange rates/i)).toBeNull();
  expect(screen.queryByText(/1 USD/)).toBeNull();
});
