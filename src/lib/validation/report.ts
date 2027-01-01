import { z } from "zod";

export const parameterResultInputSchema = z.object({
  parameterId: z.string().trim().min(1).max(64).optional(),
  parameterName: z
    .string()
    .trim()
    .min(1, "Parameter name is required.")
    .max(120, "Parameter name must be 120 characters or fewer."),
  resultValue: z
    .string()
    .trim()
    .min(1, "Result value is required.")
    .max(120, "Result value must be 120 characters or fewer."),
  unit: z.string().trim().max(40, "Unit must be 40 characters or fewer."),
  referenceRange: z
    .string()
    .trim()
    .max(120, "Reference range must be 120 characters or fewer."),
  comment: z
    .string()
    .trim()
    .max(300, "Comment must be 300 characters or fewer."),
});

export const saveTestResultsSchema = z.object({
  testItemId: z.string().trim().min(1, "Test item ID is required."),
  parameters: z
    .array(parameterResultInputSchema)
    .min(1, "Add at least one parameter result row.")
    .max(60, "Maximum 60 parameters per test."),
  testComment: z
    .string()
    .trim()
    .max(600, "Test comment must be 600 characters or fewer."),
});

export type SaveTestResultsValues = z.infer<typeof saveTestResultsSchema>;

export const verifyReportMetadataSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required."),
  reviewerName: z
    .string()
    .trim()
    .min(2, "Reviewer full name is required.")
    .max(120, "Reviewer name is too long."),
  reviewerQualification: z
    .string()
    .trim()
    .min(2, "Reviewer qualification is required (e.g., MD Pathology).")
    .max(120, "Qualification is too long."),
  reviewerRegistrationNo: z
    .string()
    .trim()
    .max(80, "Registration number is too long."),
  verifiedDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Verification date must be YYYY-MM-DD."),
  approvalNotes: z
    .string()
    .trim()
    .max(600, "Approval notes must be 600 characters or fewer."),
});

export type VerifyReportMetadataValues = z.infer<
  typeof verifyReportMetadataSchema
>;

export const generateDraftSchema = z.object({
  orderId: z.string().trim().min(1, "Order ID is required."),
});

export const shareReportSchema = z.object({
  reportId: z.string().trim().min(1, "Report ID is required."),
});
