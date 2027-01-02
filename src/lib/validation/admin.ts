import { z } from "zod";

export const clinicLifecycleActionSchema = z.enum([
  "activate",
  "suspend",
  "deactivate",
]);

export const subscriptionStatusSchema = z.enum([
  "not_configured",
  "trial",
  "active",
  "past_due",
]);

export const updateClinicLifecycleSchema = z.object({
  action: clinicLifecycleActionSchema.optional(),
  reason: z.string().trim().max(300).optional().default(""),
  subscriptionStatus: subscriptionStatusSchema.optional(),
}).refine(
  (val) => Boolean(val.action || val.subscriptionStatus),
  { message: "Provide a lifecycle action or subscription status update." }
);

export const updateSupportRequestSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved"]),
  adminNotes: z.string().trim().max(1000).optional().default(""),
});

export type UpdateClinicLifecycleInput = z.infer<
  typeof updateClinicLifecycleSchema
>;
export type UpdateSupportRequestInput = z.infer<
  typeof updateSupportRequestSchema
>;
