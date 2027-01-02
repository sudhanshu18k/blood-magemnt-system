import { z } from "zod";
import { normalizeIndianMobile } from "@/lib/utils/phone";

export const patientGenderEnum = z.enum([
  "male",
  "female",
  "other",
  "prefer_not_to_say",
]);

const optionalDobSchema = z
  .string()
  .trim()
  .refine(
    (val) => val.length === 0 || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Date of birth must be YYYY-MM-DD."
  );

const optionalAgeSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (val.length === 0) return true;
    if (!/^\d{1,3}$/.test(val)) return false;
    const n = Number.parseInt(val, 10);
    return n >= 0 && n <= 130;
  }, "Age must be a whole number between 0 and 130.");

export const patientFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Patient name must be at least 2 characters.")
      .max(120, "Patient name must be 120 characters or fewer."),
    hasMobile: z.boolean(),
    mobile: z.string().trim().max(20, "Mobile number is too long."),
    dateOfBirth: optionalDobSchema,
    ageYears: optionalAgeSchema,
    gender: z.union([patientGenderEnum, z.literal("")]),
    address: z.string().trim().max(350, "Address is too long."),
    referringDoctor: z
      .string()
      .trim()
      .max(120, "Referring doctor name is too long."),
    allergies: z
      .string()
      .trim()
      .max(1000, "Allergies note is too long.")
      .optional(),
    medicalNotes: z
      .string()
      .trim()
      .max(2000, "Medical notes are too long.")
      .optional(),
    allowDuplicateMobile: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.hasMobile) {
      const normalized = normalizeIndianMobile(data.mobile);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mobile"],
          message:
            "Enter a valid 10-digit Indian mobile number, or check 'No mobile number'.",
        });
      }
    }
  });

export type PatientFormValues = z.infer<typeof patientFormSchema>;

export const patientClinicalUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Patient name must be at least 2 characters.")
    .max(120, "Patient name must be 120 characters or fewer."),
  hasMobile: z.boolean(),
  mobile: z.string().trim().max(20),
  dateOfBirth: optionalDobSchema,
  ageYears: optionalAgeSchema,
  gender: z.union([patientGenderEnum, z.literal("")]),
  address: z.string().trim().max(350),
  referringDoctor: z.string().trim().max(120),
  allergies: z.string().trim().max(1000, "Allergies note is too long."),
  currentMedications: z
    .string()
    .trim()
    .max(1000, "Current medications note is too long."),
  medicalNotes: z.string().trim().max(2000, "Medical notes are too long."),
}).superRefine((data, ctx) => {
  if (data.hasMobile && !normalizeIndianMobile(data.mobile)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["mobile"],
      message:
        "Enter a valid 10-digit Indian mobile number, or uncheck mobile number.",
    });
  }
});

export type PatientClinicalUpdateValues = z.infer<
  typeof patientClinicalUpdateSchema
>;
