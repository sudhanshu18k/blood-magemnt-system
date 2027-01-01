import { z } from "zod";
import type { InvoiceStatus } from "@/types/domain";

export const paymentMethodEnum = z.enum(["cash", "upi"]);

export const invoiceLineItemInputSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Item description is required.")
    .max(180, "Description must be 180 characters or fewer."),
  amountPaise: z
    .number()
    .int("Amount must be integer paise.")
    .nonnegative("Line item amount cannot be negative.")
    .max(100_000_000, "Amount exceeds safe limit."),
});

export const createInvoiceSchema = z
  .object({
    patientId: z.string().trim().min(1, "Please select a patient."),
    orderId: z.string().trim().nullable().optional(),
    invoiceDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Invoice date must be YYYY-MM-DD."),
    lineItems: z
      .array(invoiceLineItemInputSchema)
      .min(1, "Add at least one billable item.")
      .max(40, "Maximum 40 line items per invoice."),
    discountPaise: z
      .number()
      .int("Discount must be integer paise.")
      .nonnegative("Discount cannot be negative.")
      .max(100_000_000),
    notes: z.string().trim().max(500, "Notes must be 500 characters or fewer."),
  })
  .superRefine((data, ctx) => {
    const subtotal = data.lineItems.reduce((sum, l) => sum + l.amountPaise, 0);
    if (subtotal <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lineItems"],
        message: "Invoice subtotal must be greater than ₹0.00.",
      });
    }
    if (data.discountPaise > subtotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountPaise"],
        message: "Discount cannot exceed the invoice subtotal.",
      });
    }
  });

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

export const recordPaymentSchema = z.object({
  invoiceId: z.string().trim().min(1, "Invoice ID is required."),
  amountPaise: z
    .number()
    .int("Payment amount must be integer paise.")
    .positive("Payment amount must be greater than ₹0.00.")
    .max(100_000_000, "Payment amount exceeds safe limit."),
  method: paymentMethodEnum,
  upiReference: z
    .string()
    .trim()
    .max(120, "UPI reference must be 120 characters or fewer."),
  paymentDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Payment date must be YYYY-MM-DD."),
  notes: z.string().trim().max(300, "Notes must be 300 characters or fewer."),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export function computeInvoiceTotals(params: {
  lineItems: { amountPaise: number }[];
  discountPaise: number;
  paidAmountPaise: number;
}): {
  subtotalPaise: number;
  discountPaise: number;
  netAmountPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  status: InvoiceStatus;
} {
  const subtotalPaise = params.lineItems.reduce(
    (sum, item) => sum + item.amountPaise,
    0
  );
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise <= 0) {
    throw new Error("Invoice subtotal must be a positive integer in paise.");
  }
  if (
    !Number.isSafeInteger(params.discountPaise) ||
    params.discountPaise < 0 ||
    params.discountPaise > subtotalPaise
  ) {
    throw new Error("Invalid discount in paise.");
  }
  const netAmountPaise = subtotalPaise - params.discountPaise;
  if (
    !Number.isSafeInteger(params.paidAmountPaise) ||
    params.paidAmountPaise < 0 ||
    params.paidAmountPaise > netAmountPaise
  ) {
    throw new Error("Paid amount exceeds net invoice payable.");
  }
  const balanceDuePaise = netAmountPaise - params.paidAmountPaise;
  const status: InvoiceStatus =
    balanceDuePaise === 0
      ? "paid"
      : params.paidAmountPaise > 0
        ? "partial"
        : "unpaid";

  return {
    subtotalPaise,
    discountPaise: params.discountPaise,
    netAmountPaise,
    paidAmountPaise: params.paidAmountPaise,
    balanceDuePaise,
    status,
  };
}

export function formatInvoiceNumber(dateYmd: string, seq: number): string {
  return `INV-${dateYmd.replaceAll("-", "")}-${String(seq).padStart(4, "0")}`;
}

export function formatReceiptNumber(dateYmd: string, seq: number): string {
  return `RCPT-${dateYmd.replaceAll("-", "")}-${String(seq).padStart(4, "0")}`;
}
