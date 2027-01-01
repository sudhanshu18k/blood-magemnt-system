import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  toClinicSettingsDTO,
  updateClinicProfileSettings,
} from "@/lib/services/clinic-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { clinicProfileInputSchema } from "@/lib/validation/clinic";

export async function GET() {
  try {
    const ctx = await requireClinicContext();
    return NextResponse.json({
      clinic: toClinicSettingsDTO(ctx.clinic),
    });
  } catch (error) {
    return handleApiError(error, "GET /api/settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = clinicProfileInputSchema.safeParse({
      name: body?.name,
      address: body?.address ?? "",
      contactNumber: body?.contactNumber ?? "",
    });
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid clinic settings.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const clinic = await updateClinicProfileSettings({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ clinic });
  } catch (error) {
    return handleApiError(error, "PATCH /api/settings");
  }
}
