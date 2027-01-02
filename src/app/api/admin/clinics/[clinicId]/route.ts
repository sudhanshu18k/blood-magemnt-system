import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import {
  getClinicDetailsForAdmin,
  updateClinicLifecycleByAdmin,
} from "@/lib/services/admin-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { updateClinicLifecycleSchema } from "@/lib/validation/admin";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ clinicId: string }> }
) {
  try {
    await requireSuperAdmin();
    const { clinicId } = await context.params;
    const clinic = await getClinicDetailsForAdmin(clinicId);
    return NextResponse.json({ clinic });
  } catch (error) {
    return handleApiError(error, "GET /api/admin/clinics/[clinicId]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ clinicId: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { clinicId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = updateClinicLifecycleSchema.safeParse({
      action: body?.action,
      reason: body?.reason ?? "",
      subscriptionStatus: body?.subscriptionStatus,
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid lifecycle update.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const clinic = await updateClinicLifecycleByAdmin({
      clinicId,
      adminUserId: admin.userId,
      input: parsed.data,
    });

    return NextResponse.json({ clinic });
  } catch (error) {
    return handleApiError(error, "PATCH /api/admin/clinics/[clinicId]");
  }
}
