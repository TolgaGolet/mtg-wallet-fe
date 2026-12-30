import {
  formatDate,
  formatDateTime,
  parseDay,
  getDateGroup,
  toLocalDateTime,
} from "./dates";

describe("toLocalDateTime (FE-14)", () => {
  test("formats the local wall-clock time without a zone", () => {
    expect(toLocalDateTime(new Date(2026, 0, 5, 7, 4, 9))).toBe(
      "2026-01-05T07:04:09"
    );
  });

  // The old code added one offset taken at page load, which was an hour off for dates in the
  // other daylight-saving season. Formatting uses each date's own local time instead.
  test("summer and winter dates keep the time the user picked", () => {
    expect(toLocalDateTime(new Date(2026, 0, 15, 12, 0))).toBe(
      "2026-01-15T12:00:00"
    );
    expect(toLocalDateTime(new Date(2026, 6, 15, 12, 0))).toBe(
      "2026-07-15T12:00:00"
    );
  });

  test("a date-only pick (local midnight) stays on the same day", () => {
    expect(toLocalDateTime(new Date(2026, 10, 14))).toBe("2026-11-14T00:00:00");
  });
});

describe("getDateGroup", () => {
  const now = new Date(2026, 10, 14, 9, 0);

  test("buckets by calendar days before today", () => {
    expect(getDateGroup(new Date(2026, 10, 14, 0, 1), now)).toBe("Today");
    expect(getDateGroup(new Date(2026, 10, 13, 23, 59), now)).toBe("Yesterday");
    expect(getDateGroup(new Date(2026, 10, 7), now)).toBe("Last Week");
    expect(getDateGroup(new Date(2026, 9, 15), now)).toBe("Last Month");
    expect(getDateGroup(new Date(2026, 9, 14), now)).toBe("Older");
  });

  test("future dates and missing dates", () => {
    expect(getDateGroup(new Date(2026, 10, 15), now)).toBe("Today");
    expect(getDateGroup(null, now)).toBe("Older");
  });
});

describe("parseDay", () => {
  // Mantine 8 calendars answer strings; the backend needs the day's local midnight
  test("a calendar day is its local midnight, not UTC's", () => {
    expect(parseDay("2026-03-05")).toEqual(new Date(2026, 2, 5));
    expect(toLocalDateTime(parseDay("2026-07-15"))).toBe("2026-07-15T00:00:00");
  });

  test("a cleared date stays empty", () => {
    expect(parseDay(null)).toBeNull();
  });
});

describe("formatDate and formatDateTime", () => {
  test("day first with dots, two digits, and a 24-hour time", () => {
    expect(formatDate("2026-03-05T09:07:00")).toBe("05.03.2026");
    expect(formatDateTime("2026-03-05T09:07:00")).toBe("05.03.2026 09:07");
    expect(formatDateTime(new Date(2026, 11, 23, 14, 30))).toBe(
      "23.12.2026 14:30"
    );
  });

  test("midnight is 00:00 and noon is 12:00", () => {
    expect(formatDateTime("2026-12-23T00:00:00")).toBe("23.12.2026 00:00");
    expect(formatDateTime("2026-12-23T12:00:00")).toBe("23.12.2026 12:00");
  });

  // The backend sends the user's wall-clock time without a zone: it must not shift
  test("a time without a zone is shown as it is, in summer and winter", () => {
    expect(formatDateTime("2026-07-15T23:59:59.123")).toBe("15.07.2026 23:59");
    expect(formatDateTime("2026-01-15T00:01:00")).toBe("15.01.2026 00:01");
  });

  test("a missing value is empty", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDateTime(undefined)).toBe("");
  });
});
