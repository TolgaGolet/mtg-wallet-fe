import { screen } from "@testing-library/react";
import Accounts from "./Accounts";
import { page, renderWithProviders } from "../../test/renderWithProviders";

const mockApi = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("../../utils/useAxios", () => ({ default: () => mockApi }));

const account = (overrides) => ({
  id: 3,
  name: "Wallet",
  type: { label: "Cash" },
  balance: 1234.5,
  currency: { value: "TRY" },
  ...overrides,
});

const renderAccount = async (overrides) => {
  mockApi.post.mockReset().mockImplementation(() => page([account(overrides)]));
  renderWithProviders(<Accounts />, { route: "/accounts" });
  return screen.findByRole("link", { name: /balance/ });
};

// On phones the card used to become a column: the balance sat centered under the name and the
// arrow dropped below it. jsdom has no layout, so this pins what keeps the row on one line.
test("BUG-20: name, type, balance and arrow share one row that can't wrap", async () => {
  const name = "Long Term Retirement Savings Account With Extra Words";
  const card = await renderAccount({ name, balance: 1234567.89 });

  expect(card.children).toHaveLength(1);
  const row = card.firstElementChild;
  expect(row).toHaveStyle({ "--group-wrap": "nowrap" });

  const [info, balanceAndArrow] = row.children;
  expect(row.children).toHaveLength(2);
  expect(info).toContainElement(screen.getByText(name));
  expect(info).toContainElement(screen.getByText("Cash"));
  expect(balanceAndArrow).toHaveStyle({ "--group-wrap": "nowrap" });
  expect(balanceAndArrow).toContainElement(
    screen.getByText("TRY 1,234,567.89")
  );
  expect(balanceAndArrow.querySelector("svg")).toBeInTheDocument();
});

test("BUG-20: a long name is cut with an ellipsis, and screen readers get it whole", async () => {
  const name = "Long Term Retirement Savings Account With Extra Words";
  const card = await renderAccount({ name });

  expect(screen.getByText(name)).toHaveAttribute("data-truncate", "end");
  expect(card).toHaveAccessibleName(`${name}, Cash, balance 1,234.50 TRY`);
});

test("a negative balance keeps its sign, so it doesn't rely on colour", async () => {
  const card = await renderAccount({ balance: -23 });

  expect(card).toHaveTextContent("-TRY 23.00");
  expect(card).toHaveAttribute("href", "/accounts/3");
});
