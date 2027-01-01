import { z } from "zod";
import { normalizeIndianMobile } from "@/lib/utils/phone";

const phoneSchema = z
  .string()
  .trim()
  .min(10, "Enter a valid 10-digit Indian contact number.")
  .max(20, "Contact number is too long.")
  .refine(
    (val) => normalizeIndianMobile(val) !== null || /^[0-9+\-\s]{7,20}$/.test(val),
    "Enter a valid clinic phone or mobile number."
  );

export const clinicProfileInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Clinic name must be at least 2 characters.")
    .max(120, "Clinic name must be 120 characters or fewer."),
  address: z
    .string()
    .trim()
    .min(5, "Clinic address must be at least 5 characters.")
    .max(350, "Clinic address must be 350 characters or fewer."),
  contactNumber: phoneSchema,
});

export type ClinicProfileInput = z.infer<typeof clinicProfileInputSchema>;

export const supportRequestInputSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(4, "Subject must be at least 4 characters.")
    .max(140, "Subject must be 140 characters or fewer."),
  category: z.enum([
    "technical",
    "billing",
    "verification_help",
    "account",
    "other",
  ]),
  message: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing your request.")
    .max(2000, "Message must be 2000 characters or fewer."),
});

export type SupportRequestInput = z.infer<typeof supportRequestInputSchema>;
