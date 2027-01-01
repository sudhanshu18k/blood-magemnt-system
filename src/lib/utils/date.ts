const IST_OFFSET_MS = 330 * 60 * 1000;

/**
 * Returns YYYY-MM-DD in India Standard Time (UTC+05:30).
 */
export function getTodayIstDateString(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

/**
 * Returns HH:mm (24h) in India Standard Time (UTC+05:30).
 */
export function getCurrentIstTimeString(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(11, 16);
}

/**
 * Converts an IST YYYY-MM-DD date and HH:mm time string into a UTC Date.
 */
export function istDateTimeToDate(dateStr: string, timeStr: string): Date {
  const iso = `${dateStr}T${timeStr}:00+05:30`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid IST date/time: ${dateStr} ${timeStr}`);
  }
  return parsed;
}

/**
 * Formats YYYY-MM-DD into compact Indian readable date e.g. "01 Jan 2027".
 */
export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) {
    return "—";
  }
  const parsed = new Date(`${dateStr}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) {
    return dateStr;
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

/**
 * Formats HH:mm (24h) into 12h time e.g. "02:30 PM".
 */
export function formatDisplayTime(timeStr: string | null | undefined): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return timeStr || "—";
  }
  const [hStr, mStr] = timeStr.split(":");
  const h = Number.parseInt(hStr!, 10);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${mStr} ${suffix}`;
}

export function computeAgeFromDob(
  dobStr: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!dobStr || !/^\d{4}-\d{2}-\d{2}$/.test(dobStr)) {
    return null;
  }
  const [y, m, d] = dobStr.split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) {
    return null;
  }

  const refIst = new Date(referenceDate.getTime() + IST_OFFSET_MS);
  const refY = refIst.getUTCFullYear();
  const refM = refIst.getUTCMonth() + 1;
  const refD = refIst.getUTCDate();

  let age = refY - y;
  if (refM < m || (refM === m && refD < d)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function getIstMonthBounds(monthKey: string): {
  startDate: string;
  endDate: string;
  year: number;
  month: number;
  daysInMonth: number;
  firstWeekday: number; // 0 (Sun) - 6 (Sat)
} {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    throw new Error("Invalid month format. Expected YYYY-MM.");
  }
  const year = Number.parseInt(match[1]!, 10);
  const month = Number.parseInt(match[2]!, 10);
  if (month < 1 || month > 12) {
    throw new Error("Invalid month value.");
  }
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const mm = String(month).padStart(2, "0");

  return {
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${String(daysInMonth).padStart(2, "0")}`,
    year,
    month,
    daysInMonth,
    firstWeekday,
  };
}
