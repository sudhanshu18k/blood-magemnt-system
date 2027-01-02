const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  // Neutralize spreadsheet formula injection payloads (=, +, -, @, tab, CR)
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (
    text.includes(",") ||
    text.includes('"') ||
    text.includes("\n") ||
    text.includes("\r")
  ) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toSafeCsv<T extends object>(
  columns: readonly (keyof T & string)[],
  rows: readonly T[]
): string {
  const headerLine = columns.map((col) => escapeCsvCell(col)).join(",");
  const dataLines = rows.map((row) =>
    columns
      .map((col) => escapeCsvCell((row as Record<string, unknown>)[col]))
      .join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}

export const PATIENT_CSV_COLUMNS = [
  "id",
  "patientCode",
  "fullName",
  "hasMobile",
  "mobileNormalized",
  "dateOfBirth",
  "ageYears",
  "gender",
  "address",
  "referringDoctor",
  "allergies",
  "currentMedications",
  "medicalNotes",
  "totalOutstandingPaise",
  "lastVisitIso",
  "createdAtIso",
] as const;
