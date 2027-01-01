import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createPatientForClinic,
  listPatientsForClinic,
} from "@/lib/services/patient-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { patientFormSchema } from "@/lib/validation/patient";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q") ?? undefined;
    const mobile = searchParams.get("mobile") ?? undefined;

    const patients = await listPatientsForClinic(ctx.clinicId, {
      query,
      mobile,
    });

    return NextResponse.json({ patients });
  } catch (error) {
    return handleApiError(error, "GET /api/patients");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = patientFormSchema.safeParse({
      fullName: body?.fullName,
      hasMobile: body?.hasMobile ?? true,
      mobile: body?.mobile ?? "",
      dateOfBirth: body?.dateOfBirth ?? "",
      ageYears: body?.ageYears ?? "",
      gender: body?.gender ?? "",
      address: body?.address ?? "",
      referringDoctor: body?.referringDoctor ?? "",
      allowDuplicateMobile: Boolean(body?.allowDuplicateMobile),
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid patient registration details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const patient = await createPatientForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ patient }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/patients");
  }
}
