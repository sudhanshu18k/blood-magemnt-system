import { z } from "zod";
import { normalizeIndianMobile } from "@/lib/utils/phone";

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(20, "Contact number is too long.")
  .refine(
    (val) =>
      val.length === 0 ||
      normalizeIndianMobile(val) !== null ||
      /^[0-9+\-\s]{7,20}$/.test(val),
    "Enter a valid clinic phone or mobile number."
  );

const optionalAddressSchema = z
  .string()
  .trim()
  .max(350, "Clinic address must be 350 characters or fewer.")
  .refine(
    (val) => val.length === 0 || val.length >= 5,
    "Clinic address must be at least 5 characters when provided."
  );

export const clinicProfileInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Clinic name must be at least 2 characters.")
    .max(120, "Clinic name must be 120 characters or fewer."),
  address: optionalAddressSchema,
  contactNumber: optionalPhoneSchema,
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
