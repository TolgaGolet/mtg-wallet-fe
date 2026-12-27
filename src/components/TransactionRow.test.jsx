import { screen } from "@testing-library/react";
import TransactionRow from "./TransactionRow";
import { renderWithProviders } from "../test/renderWithProviders";

const base = {
  id: 1,
  amount: 1234.5,
  dateTime: "2026-11-01T12:00:00",
  payee: {
    name: "Market",
    category: { name: "Food", parentCategoryName: null },
  },
  sourceAccount: { name: "Cash", currency: { value: "TRY" } },
  targetAccount: null,
};

const renderRow = (overrides = {}, props = {}) =>
  renderWithProviders(
    <TransactionRow
      transaction={{ ...base, ...overrides }}
      onClick={vi.fn()}
      {...props}
    />
  );

const row = () => screen.getByRole("button");

test("an expense carries a minus sign, also in its accessible name", () => {
  renderRow({ type: { value: "EXP" } });

  expect(screen.getByText("−₺ 1,234.50")).toBeInTheDocument();
  expect(row()).toHaveAccessibleName(
    expect.stringMatching(/^Expense, Market, −₺ 1,234\.50, /)
  );
});

test("an income carries a plus sign", () => {
  renderRow({ type: { value: "INC" } });

  expect(screen.getByText("+₺ 1,234.50")).toBeInTheDocument();
  expect(row()).toHaveAccessibleName(
    expect.stringMatching(/^Income, Market, \+₺ 1,234\.50, /)
  );
});

test("a transfer has no sign and names both accounts", () => {
  renderRow({
    type: { value: "TRA" },
    targetAccount: { name: "Bank" },
  });

  expect(screen.getByText("₺ 1,234.50")).toBeInTheDocument();
  expect(screen.getByText("Cash → Bank")).toBeInTheDocument();
  expect(row()).toHaveAccessibleName(
    expect.stringMatching(/^Transfer, Market, ₺ 1,234\.50, .*, Cash → Bank$/)
  );
});

test("the date is day first with a 24-hour time, also in the accessible name", () => {
  renderRow({ type: { value: "EXP" }, dateTime: "2026-03-05T14:07:00" });

  expect(screen.getByText("05.03.2026 14:07")).toBeInTheDocument();
  expect(row()).toHaveAccessibleName(
    expect.stringMatching(/, 05\.03\.2026 14:07$/)
  );
});

test("shows the payee and its category with the parent", () => {
  renderRow({
    type: { value: "EXP" },
    payee: {
      name: "Shell",
      category: { name: "Gas", parentCategoryName: "Auto" },
    },
  });

  expect(screen.getByText("Shell")).toBeInTheDocument();
  expect(screen.getByText("Gas (Auto)")).toBeInTheDocument();
});

test("a currency without a known symbol shows its code", () => {
  renderRow({
    type: { value: "EXP" },
    sourceAccount: { name: "Cash", currency: { value: "GBP" } },
  });

  expect(screen.getByText("−GBP 1,234.50")).toBeInTheDocument();
});

test("an unknown type is shown as a transfer, without a sign", () => {
  renderRow({ type: { value: "XYZ" } });

  expect(row()).toHaveAccessibleName(expect.stringMatching(/^Transfer, /));
  expect(screen.getByText("₺ 1,234.50")).toBeInTheDocument();
});

test("opens on click and on Enter", async () => {
  const onClick = vi.fn();
  const { user } = renderRow({ type: { value: "EXP" } }, { onClick });

  await user.click(row());
  row().focus();
  await user.keyboard("{Enter}");

  expect(onClick).toHaveBeenCalledTimes(2);
});

// On phones a long category used to push the date and amount onto a line of their own, on the
// left, while rows with a short one kept them on the right. jsdom has no layout, so this pins
// what keeps them there: the row can't wrap, only the text shrinks, and the text isn't cut off.
test("a long payee or category keeps the date and amount on the right", () => {
  const name = "Example Store With A Very Long Name";
  const category = {
    name: "Example Subcategory With Extra Words",
    parentCategoryName: "Example Parent",
  };
  renderRow({ type: { value: "EXP" }, payee: { name, category } });

  const layout = row().firstElementChild;
  expect(layout).toHaveStyle({ "--group-wrap": "nowrap" });
  expect(layout.children).toHaveLength(2);

  const [text, dateAndAmount] = layout.children;
  const categoryText = screen.getByText(`${category.name} (Example Parent)`);
  expect(text).toContainElement(screen.getByText(name));
  expect(text).toContainElement(categoryText);
  expect(text).toHaveStyle({ minWidth: "0", overflowWrap: "break-word" });
  expect(categoryText).not.toHaveAttribute("data-truncate");

  expect(dateAndAmount).toContainElement(screen.getByText("−₺ 1,234.50"));
  expect(dateAndAmount.children).toHaveLength(2);
  expect(dateAndAmount).toHaveStyle({ flexShrink: "0" });
});
