import { z } from "zod";
import type {
  OrderTestItem,
  ResultStatus,
  SampleStatus,
  VerificationStatus,
} from "@/types/domain";

export const sampleStatusEnum = z.enum(["collected", "processing", "completed"]);

export const createTestOrderSchema = z.object({
  patientId: z.string().trim().min(1, "Please select a patient."),
  appointmentId: z.string().trim().nullable().optional(),
  referringDoctor: z
    .string()
    .trim()
    .max(120, "Referring doctor name is too long."),
  orderDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid order date (YYYY-MM-DD)."),
  notes: z.string().trim().max(500, "Notes must be 500 characters or fewer."),
  tests: z
    .array(
      z.object({
        testName: z
          .string()
          .trim()
          .min(2, "Test name must be at least 2 characters.")
          .max(120, "Test name must be 120 characters or fewer."),
        initialSampleStatus: sampleStatusEnum.optional(),
      })
    )
    .min(1, "Add at least one blood test to create an order.")
    .max(30, "An order can include up to 30 tests at once."),
});

export type CreateTestOrderValues = z.infer<typeof createTestOrderSchema>;

export const updateSampleStatusSchema = z.object({
  testItemId: z.string().trim().min(1).optional(),
  applyToAll: z.boolean().optional(),
  sampleStatus: sampleStatusEnum,
}).refine(
  (data) => Boolean(data.applyToAll || data.testItemId),
  "Specify either a testItemId or applyToAll."
);

export type UpdateSampleStatusValues = z.infer<typeof updateSampleStatusSchema>;

export function computeOverallSampleStatus(
  tests: Pick<OrderTestItem, "sampleStatus">[]
): SampleStatus {
  if (tests.length === 0) {
    return "collected";
  }
  if (tests.every((t) => t.sampleStatus === "completed")) {
    return "completed";
  }
  if (
    tests.some(
      (t) => t.sampleStatus === "processing" || t.sampleStatus === "completed"
    )
  ) {
    return "processing";
  }
  return "collected";
}

export function computeOverallResultStatus(
  tests: Pick<OrderTestItem, "resultStatus">[]
): ResultStatus {
  if (tests.length === 0) {
    return "pending";
  }
  if (tests.every((t) => t.resultStatus === "entered")) {
    return "entered";
  }
  if (
    tests.some(
      (t) => t.resultStatus === "partial" || t.resultStatus === "entered"
    )
  ) {
    return "partial";
  }
  return "pending";
}

export function computeOverallVerificationStatus(
  tests: Pick<OrderTestItem, "verificationStatus">[]
): VerificationStatus {
  if (tests.length === 0) {
    return "not_started";
  }
  if (tests.some((t) => t.verificationStatus === "reverification_required")) {
    return "reverification_required";
  }
  if (tests.every((t) => t.verificationStatus === "verified")) {
    return "verified";
  }
  if (
    tests.some(
      (t) =>
        t.verificationStatus === "pending_verification" ||
        t.verificationStatus === "verified"
    )
  ) {
    return "pending_verification";
  }
  return "not_started";
}

export function formatPatientCode(seq: number): string {
  return `PAT-${String(seq).padStart(5, "0")}`;
}

export function formatOrderNumber(dateYmd: string, seq: number): string {
  const compactDate = dateYmd.replaceAll("-", "");
  return `ORD-${compactDate}-${String(seq).padStart(4, "0")}`;
}
