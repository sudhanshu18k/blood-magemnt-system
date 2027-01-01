/**
 * Normalizes an Indian mobile number input into its canonical 10-digit representation
 * (digits only, stripping +91, 91, or leading 0 prefixes when applicable).
 * Returns null if the input does not represent a valid 10-digit Indian mobile number (6-9 start).
 */
export function normalizeIndianMobile(input: string | null | undefined): string | null {
  if (!input) {
    return null;
  }

  const digits = input.replace(/\D/g, "");
  let candidate = digits;

  if (candidate.length === 12 && candidate.startsWith("91")) {
    candidate = candidate.slice(2);
  } else if (candidate.length === 11 && candidate.startsWith("0")) {
    candidate = candidate.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(candidate)) {
    return null;
  }

  return candidate;
}

export function formatIndianMobile(normalized10: string | null | undefined): string {
  if (!normalized10) {
    return "No mobile";
  }
  const clean = normalizeIndianMobile(normalized10);
  if (!clean) {
    return normalized10;
  }
  return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
}
