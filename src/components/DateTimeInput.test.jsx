import { useState } from "react";
import { screen, within } from "@testing-library/react";
import { DatesProvider } from "@mantine/dates";
import DateTimeInput from "./DateTimeInput";
import { renderWithProviders } from "../test/renderWithProviders";
import { userTimezone } from "../utils/timezone";

const renderInput = async (initialValue) => {
  const onChange = vi.fn();
  function Field() {
    const [value, setValue] = useState(initialValue);
    return (
      <DateTimeInput
        label="When"
        placeholder="Pick one"
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  // The user's timezone, as in the app: the calendar's days are local ones
  const view = renderWithProviders(
    <DatesProvider settings={{ timezone: userTimezone }}>
      <Field />
    </DatesProvider>
  );
  const input = screen.getByLabelText("When");
  await view.user.click(input);
  const dialog = await screen.findByRole("dialog");
  return { ...view, input, dialog: within(dialog), onChange };
};

test("shows the value day first with a 24-hour time", async () => {
  const { input, dialog } = await renderInput(new Date(2026, 11, 5, 14, 30));

  expect(input).toHaveTextContent("05.12.2026 14:30");
  expect(dialog.getByLabelText("Hour")).toHaveValue("14");
  expect(dialog.getByLabelText("Minute")).toHaveValue("30");
});

// The browser's own time field shows AM/PM in e.g. US English, so the hours are our own list
test("the time is picked from 24 hours, midnight and noon included", async () => {
  const { user, input, dialog, onChange } = await renderInput(
    new Date(2026, 11, 5, 14, 30, 45)
  );
  expect(document.querySelector('input[type="time"]')).toBeNull();
  const hour = dialog.getByLabelText("Hour");
  expect(within(hour).getAllByRole("option")).toHaveLength(24);

  await user.selectOptions(hour, "00");
  expect(input).toHaveTextContent("05.12.2026 00:30");
  await user.selectOptions(hour, "12");
  await user.selectOptions(dialog.getByLabelText("Minute"), "05");

  expect(input).toHaveTextContent("05.12.2026 12:05");
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 11, 5, 12, 5, 0));
});

test("picking another day keeps the time", async () => {
  const { user, input, dialog, onChange } = await renderInput(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(dialog.getByRole("button", { name: "31 December 2026" }));

  expect(input).toHaveTextContent("31.12.2026 14:30");
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 11, 31, 14, 30));
  expect(dialog.getByLabelText("Hour")).toHaveFocus();
});

test("an empty field shows its placeholder", async () => {
  const { input } = await renderInput(null);

  expect(input).toHaveTextContent("Pick one");
});
