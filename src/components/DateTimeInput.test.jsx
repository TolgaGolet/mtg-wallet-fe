import { useState } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import DateTimeInput from "./DateTimeInput";
import { renderWithProviders } from "../test/renderWithProviders";

const openField = async (initialValue) => {
  const onChange = vi.fn();
  const onSubmit = vi.fn((event) => event.preventDefault());
  function Field() {
    const [value, setValue] = useState(initialValue);
    return (
      <form onSubmit={onSubmit}>
        <DateTimeInput
          label="When"
          placeholder="Pick one"
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      </form>
    );
  }
  const view = renderWithProviders(<Field />);
  const input = screen.getByLabelText("When");
  await view.user.click(input);
  const dialog = within(await screen.findByRole("dialog"));
  return { ...view, input, dialog, onChange, onSubmit };
};

const hours = (dialog) => dialog.getByRole("spinbutton", { name: "Hours" });
const minutes = (dialog) => dialog.getByRole("spinbutton", { name: "Minutes" });
const expectTime = (dialog, time) =>
  expect(`${hours(dialog).value}:${minutes(dialog).value}`).toBe(time);

const dialogCloses = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

// Regression: the browser's own time field showed 02:30 PM where the browser or device uses 12-hour time
test.each([
  ["14:30", [14, 30]],
  ["00:00", [0, 0]],
  ["12:00", [12, 0]],
])(
  "shows the value day first with a 24-hour time (%s)",
  async (time, [hour, minute]) => {
    const { input, dialog } = await openField(
      new Date(2026, 11, 5, hour, minute)
    );

    expect(input).toHaveTextContent(`05.12.2026 ${time}`);
    expect(dialog.getByRole("group", { name: "Time" })).toBeInTheDocument();
    expectTime(dialog, time);
    expect(dialog.queryByText(/^(AM|PM)$/)).toBeNull();
  }
);

test.each([
  ["2345", "23:45", [23, 45]],
  ["23:45", "23:45", [23, 45]],
  ["0005", "00:05", [0, 5]],
  ["1200", "12:00", [12, 0]],
  ["930", "09:30", [9, 30]],
])(
  "typing %s gives %s, keeps the day and drops the seconds",
  async (typed, time, [hour, minute]) => {
    const { user, input, dialog, onChange } = await openField(
      new Date(2026, 11, 5, 14, 31, 45)
    );

    await user.click(hours(dialog));
    await user.keyboard(typed);

    expectTime(dialog, time);
    expect(input).toHaveTextContent(`05.12.2026 ${time}`);
    expect(onChange).toHaveBeenLastCalledWith(
      new Date(2026, 11, 5, hour, minute)
    );
  }
);

test("the arrow keys move between hours and minutes and change them", async () => {
  const { user, input, dialog } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(hours(dialog));
  await user.keyboard("{ArrowUp}{ArrowRight}{ArrowDown}");

  expect(minutes(dialog)).toHaveFocus();
  expect(input).toHaveTextContent("05.12.2026 15:29");
});

test("picking another day keeps the time and moves on to the time field", async () => {
  const { user, input, dialog, onChange } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(dialog.getByRole("button", { name: "31 December 2026" }));

  expect(input).toHaveTextContent("31.12.2026 14:30");
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 11, 31, 14, 30));
  expect(hours(dialog)).toHaveFocus();
});

// The field reports a half-typed time as "": neither the value nor the other half may change
test("an incomplete time changes nothing", async () => {
  const { user, input, dialog, onChange } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(hours(dialog));
  await user.keyboard("{Backspace}");
  expectTime(dialog, ":30");
  expect(onChange).not.toHaveBeenCalled();
  await user.click(dialog.getByRole("button", { name: "Done" }));
  await dialogCloses();
  expect(input).toHaveTextContent("05.12.2026 14:30");

  await user.click(input);
  expectTime(within(await screen.findByRole("dialog")), "14:30");
});

test("a cleared hour can be typed again", async () => {
  const { user, input, dialog } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(hours(dialog));
  await user.keyboard("{Backspace}8");

  expectTime(dialog, "08:30");
  expect(input).toHaveTextContent("05.12.2026 08:30");
});

test.each([
  ["hours", hours],
  ["minutes", minutes],
])(
  "Enter in the %s closes the dialog without submitting the form",
  async (_name, box) => {
    const { user, dialog, onSubmit } = await openField(
      new Date(2026, 11, 5, 14, 30)
    );

    await user.click(box(dialog));
    await user.keyboard("{Enter}");

    await dialogCloses();
    expect(onSubmit).not.toHaveBeenCalled();
  }
);

test("an empty field shows its placeholder", async () => {
  const { input } = await openField(null);

  expect(input).toHaveTextContent("Pick one");
});

test("typing a time into an empty field picks today", async () => {
  const { user, dialog, onChange } = await openField(null);

  await user.click(hours(dialog));
  await user.keyboard("23");
  expect(onChange).not.toHaveBeenCalled();
  await user.keyboard("45");

  const today = new Date();
  today.setHours(23, 45, 0, 0);
  expect(onChange).toHaveBeenLastCalledWith(today);
});
