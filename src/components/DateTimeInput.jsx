// @ts-check
import { useRef, useState } from "react";
import { ActionIcon, CheckIcon, Group } from "@mantine/core";
import { DatePicker, PickerInputBase, TimeInput } from "@mantine/dates";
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
 * A date and time field whose dialog holds a calendar and the browser's own time field, so phones keep
 * their time wheel. Mantine's DateTimePicker did the same until version 7; since 8 it has separate
 * hour and minute boxes to type in.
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
  const timeRef = useRef(null);
  // The browser reports a half-typed time as "": keep it, so the typing isn't overwritten
  const [isTimeIncomplete, setIsTimeIncomplete] = useState(false);
  const [opened, handlers] = useDisclosure(false, {
    onOpen: () => onOpenedChange?.(true),
    onClose: () => {
      setIsTimeIncomplete(false);
      onOpenedChange?.(false);
    },
  });
  const current = dayjs(value ?? undefined); // now, while the field is empty

  /** Both in local time; `day` is the "YYYY-MM-DD" the calendar answers. */
  const change = (/** @type {string} */ day, /** @type {string} */ time) =>
    onChange?.(dayjs(`${day}T${time}`).toDate());

  const changeDate = (/** @type {string} */ day) => {
    change(day, current.format("HH:mm:ss"));
    timeRef.current?.focus();
  };

  const changeTime = (/** @type {string} */ time) => {
    setIsTimeIncomplete(!time);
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
        <TimeInput
          ref={timeRef}
          aria-label="Time"
          flex={1}
          size={size}
          value={value && !isTimeIncomplete ? current.format("HH:mm") : ""}
          onChange={(event) => changeTime(event.currentTarget.value)}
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
