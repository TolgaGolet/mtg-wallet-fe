import { useState } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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

const dialogCloses = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

test("shows the value day first with a 24-hour time", async () => {
  const { input, dialog } = await openField(new Date(2026, 11, 5, 14, 30));

  expect(input).toHaveTextContent("05.12.2026 14:30");
  expect(dialog.getByLabelText("Time")).toHaveValue("14:30");
});

// Mantine 8 replaced it with separate hour and minute boxes; phones show a time wheel for this one
test("the time field is the browser's own", async () => {
  const { dialog } = await openField(new Date(2026, 11, 5, 14, 30));

  expect(dialog.getByLabelText("Time")).toHaveAttribute("type", "time");
});

test("a new time keeps the day and drops the seconds", async () => {
  const { input, dialog, onChange } = await openField(
    new Date(2026, 11, 5, 14, 30, 45)
  );

  fireEvent.change(dialog.getByLabelText("Time"), {
    target: { value: "00:05" },
  });

  expect(input).toHaveTextContent("05.12.2026 00:05");
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 11, 5, 0, 5));
});

test("picking another day keeps the time and moves on to the time field", async () => {
  const { user, input, dialog, onChange } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  await user.click(dialog.getByRole("button", { name: "31 December 2026" }));

  expect(input).toHaveTextContent("31.12.2026 14:30");
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 11, 31, 14, 30));
  expect(dialog.getByLabelText("Time")).toHaveFocus();
});

// Browsers report a half-typed time as "": the value must not change under the typing
test("an incomplete time changes nothing", async () => {
  const { user, input, dialog, onChange } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );
  const time = dialog.getByLabelText("Time");

  fireEvent.change(time, { target: { value: "" } });
  expect(time).toHaveValue("");
  expect(onChange).not.toHaveBeenCalled();
  await user.click(dialog.getByRole("button", { name: "Done" }));
  await dialogCloses();

  expect(input).toHaveTextContent("05.12.2026 14:30");
});

test("Enter in the time field closes the dialog without submitting the form", async () => {
  const { user, dialog, onSubmit } = await openField(
    new Date(2026, 11, 5, 14, 30)
  );

  dialog.getByLabelText("Time").focus();
  await user.keyboard("{Enter}");

  await dialogCloses();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("an empty field shows its placeholder", async () => {
  const { input } = await openField(null);

  expect(input).toHaveTextContent("Pick one");
});
