import { describe, expect, it } from "vitest";
import {
  computeAgeFromDob,
  formatDisplayTime,
  getCurrentIstTimeString,
  getIstMonthBounds,
  getTodayIstDateString,
  istDateTimeToDate,
} from "../date";

describe("IST date utilities", () => {
  it("converts UTC boundary into accurate IST YYYY-MM-DD and HH:mm", () => {
    // 2027-01-01T19:00:00Z is 2027-01-02T00:30:00+05:30 in IST
    const utcEvening = new Date("2027-01-01T19:00:00Z");
    expect(getTodayIstDateString(utcEvening)).toBe("2027-01-02");
    expect(getCurrentIstTimeString(utcEvening)).toBe("00:30");
  });

  it("parses IST date & time into UTC timestamp", () => {
    const parsed = istDateTimeToDate("2027-01-01", "14:30");
    expect(parsed.toISOString()).toBe("2027-01-01T09:00:00.000Z");
  });

  it("formats 24h time cleanly into 12h AM/PM", () => {
    expect(formatDisplayTime("00:15")).toBe("12:15 AM");
    expect(formatDisplayTime("14:30")).toBe("02:30 PM");
  });

  it("computes age accurately from DOB", () => {
    const ref = new Date("2027-06-15T10:00:00Z");
    expect(computeAgeFromDob("1997-06-10", ref)).toBe(30);
    expect(computeAgeFromDob("1997-06-20", ref)).toBe(29);
  });

  it("computes calendar month bounds and leap year February correctly", () => {
    const feb2024 = getIstMonthBounds("2024-02");
    expect(feb2024.daysInMonth).toBe(29);
    expect(feb2024.startDate).toBe("2024-02-01");
    expect(feb2024.endDate).toBe("2024-02-29");
  });
});
