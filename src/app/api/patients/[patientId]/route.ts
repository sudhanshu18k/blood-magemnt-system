import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  getPatientProfileBundle,
  updatePatientProfileForClinic,
} from "@/lib/services/patient-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { patientClinicalUpdateSchema } from "@/lib/validation/patient";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ patientId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { patientId } = await context.params;

    const bundle = await getPatientProfileBundle(ctx.clinicId, patientId);
    return NextResponse.json(bundle);
  } catch (error) {
    return handleApiError(error, "GET /api/patients/[patientId]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ patientId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { patientId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = patientClinicalUpdateSchema.safeParse({
      fullName: body?.fullName,
      hasMobile: body?.hasMobile ?? true,
      mobile: body?.mobile ?? "",
      dateOfBirth: body?.dateOfBirth ?? "",
      ageYears: body?.ageYears ?? "",
      gender: body?.gender ?? "",
      address: body?.address ?? "",
      referringDoctor: body?.referringDoctor ?? "",
      allergies: body?.allergies ?? "",
      currentMedications: body?.currentMedications ?? "",
      medicalNotes: body?.medicalNotes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid patient profile details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const patient = await updatePatientProfileForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      patientId,
      input: parsed.data,
    });

    return NextResponse.json({ patient });
  } catch (error) {
    return handleApiError(error, "PATCH /api/patients/[patientId]");
  }
}
