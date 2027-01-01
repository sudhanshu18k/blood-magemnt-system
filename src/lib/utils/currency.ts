/**
 * Converts a rupee input (number or numeric string with max 2 decimals) into integer paise.
 * Throws if invalid or negative.
 */
export function rupeesToPaise(input: string | number): number {
  const normalized =
    typeof input === "number" ? input.toString() : input.trim().replaceAll(",", "");

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Invalid rupee amount. Use up to 2 decimal places.");
  }

  const [wholePart, decimalPart = ""] = normalized.split(".");
  const rupees = Number.parseInt(wholePart, 10);
  const paise = Number.parseInt(decimalPart.padEnd(2, "0"), 10);
  const total = rupees * 100 + paise;

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error("Amount exceeds safe integer range.");
  }

  return total;
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInrFromPaise(paise: number): string {
  if (!Number.isInteger(paise)) {
    throw new Error("Monetary values must be stored and formatted as integer paise.");
  }
  return inrFormatter.format(paise / 100);
}
