// @ts-check
import { useRef } from "react";
import { ActionIcon, CheckIcon, Group, NativeSelect } from "@mantine/core";
import { DatePicker, PickerInputBase } from "@mantine/dates";
import { useDisclosure } from "@mantine/hooks";
import dayjs from "dayjs";
import { formatDateTime } from "../utils/dates";

/** @param {number} count "00" up to count - 1, two digits each */
const twoDigitOptions = (count) =>
  Array.from({ length: count }, (_, i) => String(i).padStart(2, "0"));
const HOURS = twoDigitOptions(24);
const MINUTES = twoDigitOptions(60);

/**
 * @typedef {object} DateTimeInputOwnProps
 * @property {Date | null} [value]
 * @property {(value: Date) => void} [onChange]
 * @property {import("@mantine/core").MantineSize} [size]
 * @typedef {DateTimeInputOwnProps & Omit<import("@mantine/dates").PickerInputBaseProps, keyof DateTimeInputOwnProps | "children" | "type" | "formattedValue" | "dropdownHandlers" | "dropdownOpened" | "onClear" | "shouldClear">} DateTimeInputProps
 */

/**
 * A date and time field with a 24-hour time, whatever the browser's language. Mantine 7's
 * DateTimePicker can't do that: its time field is the browser's own `<input type="time">`, which
 * shows AM/PM in e.g. US English. (Mantine 8's DateTimePicker is 24-hour, so it can replace this.)
 * @param {DateTimeInputProps} props
 */
export default function DateTimeInput({ value, onChange, size, ...props }) {
  const [opened, handlers] = useDisclosure(false);
  /** @type {import("react").RefObject<HTMLSelectElement>} */
  const hourRef = useRef(null);
  const current = dayjs(value ?? undefined); // now, while the field is empty

  const changeDate = (/** @type {Date | null} */ date) => {
    if (!date) return;
    onChange?.(
      current
        .year(date.getFullYear())
        .month(date.getMonth())
        .date(date.getDate())
        .toDate()
    );
    hourRef.current?.focus();
  };
  const changeTime = (
    /** @type {"hour" | "minute"} */ unit,
    /** @type {string} */ next
  ) => onChange?.(current.set(unit, Number(next)).startOf("minute").toDate());

  return (
    <PickerInputBase
      {...props}
      type="default"
      dropdownType="modal"
      size={size}
      value={value ?? null}
      formattedValue={formatDateTime(value)}
      dropdownOpened={opened && !props.disabled}
      dropdownHandlers={handlers}
      shouldClear={false}
      onClear={() => {}}
    >
      <DatePicker
        size={size}
        highlightToday
        value={value ?? null}
        defaultDate={current.toDate()}
        onChange={changeDate}
      />
      <Group gap="xs" mt="md" wrap="nowrap">
        <NativeSelect
          ref={hourRef}
          aria-label="Hour"
          flex={1}
          size={size}
          data={HOURS}
          value={current.format("HH")}
          onChange={(event) => changeTime("hour", event.currentTarget.value)}
        />
        :
        <NativeSelect
          aria-label="Minute"
          flex={1}
          size={size}
          data={MINUTES}
          value={current.format("mm")}
          onChange={(event) => changeTime("minute", event.currentTarget.value)}
        />
        <ActionIcon
          variant="default"
          size={`input-${size ?? "sm"}`}
          aria-label="Done"
          onClick={handlers.close}
        >
          <CheckIcon size="30%" />
        </ActionIcon>
      </Group>
    </PickerInputBase>
  );
}
