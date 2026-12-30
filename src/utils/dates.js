import dayjs from "dayjs";

/**
 * The backend stores LocalDateTime (no zone), so send the user's wall-clock time as-is.
 * Uses the date's own offset, so dates in the other daylight-saving season are correct too.
 */
export function toLocalDateTime(date) {
  return dayjs(date).format("YYYY-MM-DDTHH:mm:ss");
}

/**
 * The "YYYY-MM-DD" a Mantine calendar answers, as that day's local midnight (`new Date(day)` would be
 * UTC midnight: another day west of Greenwich). A Date is what the API client sends as LocalDateTime.
 * @param {string | null} day
 */
export function parseDay(day) {
  return day ? dayjs(day).toDate() : null;
}

/** How the app shows dates and times to everyone, whatever the browser's language. */
export const DATE_FORMAT = "DD.MM.YYYY";
export const DATE_TIME_FORMAT = `${DATE_FORMAT} HH:mm`;

/**
 * "23.12.2026", in the user's local time; "" without a value.
 * @param {string | Date | null | undefined} value
 */
export function formatDate(value) {
  return value ? dayjs(value).format(DATE_FORMAT) : "";
}

/**
 * "23.12.2026 14:30" (24-hour), in the user's local time; "" without a value.
 * @param {string | Date | null | undefined} value
 */
export function formatDateTime(value) {
  return value ? dayjs(value).format(DATE_TIME_FORMAT) : "";
}

/** getDateGroup's buckets, newest first. */
export const DATE_GROUP_ORDER = [
  "Today",
  "Yesterday",
  "Last Week",
  "Last Month",
  "Older",
];

/**
 * Home's recent-transaction buckets, by calendar days before today. Calendar-day diff (not ms / 24h),
 * so a daylight-saving change doesn't move "yesterday" into "Today". Future dates count as today.
 */
export function getDateGroup(dateTime, now = new Date()) {
  if (!dateTime) {
    return "Older";
  }
  const diffDays = Math.max(
    0,
    dayjs(now).startOf("day").diff(dayjs(dateTime).startOf("day"), "day")
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays <= 7) return "Last Week";
  if (diffDays <= 30) return "Last Month";
  return "Older";
}
