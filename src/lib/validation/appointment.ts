import { z } from "zod";

export const appointmentVisitTypeEnum = z.enum(["scheduled", "walk_in"]);
export const appointmentStatusEnum = z.enum([
  "scheduled",
  "completed",
  "cancelled",
  "no_show",
]);

export const createAppointmentSchema = z.object({
  patientId: z.string().trim().min(1, "Please select a patient."),
  visitType: appointmentVisitTypeEnum,
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date (YYYY-MM-DD)."),
  scheduledTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Select a valid time (HH:mm)."),
  notes: z.string().trim().max(500, "Notes must be 500 characters or fewer."),
});

export type CreateAppointmentValues = z.infer<typeof createAppointmentSchema>;

export const updateAppointmentSchema = z.object({
  status: appointmentStatusEnum.optional(),
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format.")
    .optional(),
  scheduledTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Invalid time format.")
    .optional(),
  notes: z
    .string()
    .trim()
    .max(500, "Notes must be 500 characters or fewer.")
    .optional(),
});

export type UpdateAppointmentValues = z.infer<typeof updateAppointmentSchema>;
