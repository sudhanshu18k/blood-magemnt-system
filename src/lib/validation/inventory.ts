import { z } from "zod";

export const createInventoryItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Item name must be at least 2 characters.")
    .max(120, "Item name must be 120 characters or fewer."),
  category: z
    .string()
    .trim()
    .min(1, "Category is required.")
    .max(60, "Category must be 60 characters or fewer."),
  unit: z
    .string()
    .trim()
    .min(1, "Unit is required (e.g., pcs, box, mL).")
    .max(30, "Unit must be 30 characters or fewer."),
  availableQuantity: z
    .number()
    .finite()
    .nonnegative("Available quantity cannot be negative.")
    .max(1_000_000),
  minimumStockQuantity: z
    .number()
    .finite()
    .nonnegative("Minimum stock quantity cannot be negative.")
    .max(1_000_000),
  notes: z.string().trim().max(400, "Notes must be 400 characters or fewer."),
});

export type CreateInventoryItemInput = z.infer<typeof createInventoryItemSchema>;

export const updateInventoryItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Item name must be at least 2 characters.")
    .max(120, "Item name must be 120 characters or fewer."),
  category: z
    .string()
    .trim()
    .min(1, "Category is required.")
    .max(60, "Category must be 60 characters or fewer."),
  unit: z
    .string()
    .trim()
    .min(1, "Unit is required.")
    .max(30, "Unit must be 30 characters or fewer."),
  minimumStockQuantity: z
    .number()
    .finite()
    .nonnegative("Minimum stock quantity cannot be negative.")
    .max(1_000_000),
  notes: z.string().trim().max(400, "Notes must be 400 characters or fewer."),
});

export type UpdateInventoryItemInput = z.infer<typeof updateInventoryItemSchema>;

export const adjustStockSchema = z.object({
  delta: z
    .number()
    .finite()
    .refine((val) => val !== 0, "Stock adjustment cannot be zero."),
  reason: z
    .string()
    .trim()
    .min(2, "Provide a brief reason for this stock adjustment.")
    .max(250, "Reason must be 250 characters or fewer."),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;

export function computeStockAfterAdjustment(
  currentQuantity: number,
  delta: number,
  minimumStockQuantity: number
): { newQuantity: number; isLowStock: boolean } {
  // Round to 3 decimal places to avoid IEEE-754 drift on fractional reagent units
  const rawNext = Math.round((currentQuantity + delta) * 1000) / 1000;
  if (rawNext < 0) {
    throw new Error("Stock cannot fall below zero.");
  }
  return {
    newQuantity: rawNext,
    isLowStock: rawNext <= minimumStockQuantity,
  };
}
