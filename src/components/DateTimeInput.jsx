// @ts-check
import { useRef } from "react";
import { ActionIcon, CheckIcon, Group } from "@mantine/core";
import { DatePicker, PickerInputBase, TimePicker } from "@mantine/dates";
import { useDisclosure } from "@mantine/hooks";
import dayjs from "dayjs";
import { formatDateTime } from "../utils/dates";

/**
 * @typedef {object} DateTimeInputOwnProps
 * @property {Date | null} [value]
 * @property {(value: Date) => void} [onChange]
 * @property {import("@mantine/core").MantineSize} [size]
 * @property {(opened: boolean) => void} [onOpenedChange] runs when the field's dialog opens or closes
 * @typedef {DateTimeInputOwnProps & Omit<import("@mantine/dates").PickerInputBaseProps, keyof DateTimeInputOwnProps | "children" | "type" | "formattedValue" | "dropdownHandlers" | "dropdownOpened" | "onClear" | "shouldClear">} DateTimeInputProps
 */

/**
 * A date and time field whose dialog holds a calendar and a time field that is always 24-hour. The
 * browser's own time field isn't used: the browser or device would decide between 24-hour and AM/PM.
 * @param {DateTimeInputProps} props
 */
export default function DateTimeInput({
  value = null,
  onChange,
  size = "sm",
  onOpenedChange,
  ...props
}) {
  /** @type {import("react").RefObject<HTMLInputElement | null>} */
  const hoursRef = useRef(null);
  const [opened, handlers] = useDisclosure(false, {
    onOpen: () => onOpenedChange?.(true),
    onClose: () => onOpenedChange?.(false),
  });
  const current = dayjs(value ?? undefined); // now, while the field is empty

  /** Both in local time; `day` is the "YYYY-MM-DD" the calendar answers. */
  const change = (/** @type {string} */ day, /** @type {string} */ time) =>
    onChange?.(dayjs(`${day}T${time}`).toDate());

  const changeDate = (/** @type {string} */ day) => {
    change(day, current.format("HH:mm:ss"));
    hoursRef.current?.focus();
  };

  const changeTime = (/** @type {string} */ time) => {
    // "" while the time is half-typed: the field shows the typing itself, and the value waits for the rest
    if (time) change(current.format("YYYY-MM-DD"), time);
  };

  return (
    <PickerInputBase
      {...props}
      type="default"
      dropdownType="modal"
      size={size}
      value={value}
      formattedValue={formatDateTime(value)}
      dropdownOpened={opened && !props.disabled}
      dropdownHandlers={handlers}
      shouldClear={false}
      onClear={() => {}}
    >
      <DatePicker
        size={size}
        highlightToday
        value={value}
        defaultDate={current.toDate()}
        onChange={changeDate}
      />
      <Group gap="md" mt="md" wrap="nowrap" align="stretch">
        <TimePicker
          hoursRef={hoursRef}
          format="24h"
          role="group"
          aria-label="Time"
          hoursInputLabel="Hours"
          minutesInputLabel="Minutes"
          flex={1}
          size={size}
          value={value ? current.format("HH:mm") : ""}
          onChange={changeTime}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault(); // don't submit the form around the field
            handlers.close();
          }}
        />
        <ActionIcon
          variant="default"
          size={`input-${size}`}
          aria-label="Done"
          onClick={handlers.close}
        >
          <CheckIcon size="30%" />
        </ActionIcon>
      </Group>
    </PickerInputBase>
  );
}
