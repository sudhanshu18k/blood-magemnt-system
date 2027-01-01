import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  getAppointmentByIdForClinic,
  updateAppointmentForClinic,
} from "@/lib/services/appointment-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { updateAppointmentSchema } from "@/lib/validation/appointment";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { appointmentId } = await context.params;
    const appointment = await getAppointmentByIdForClinic(
      ctx.clinicId,
      appointmentId
    );
    return NextResponse.json({ appointment });
  } catch (error) {
    return handleApiError(error, "GET /api/appointments/[appointmentId]");
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { appointmentId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = updateAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid appointment update.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const appointment = await updateAppointmentForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      appointmentId,
      input: parsed.data,
    });

    return NextResponse.json({ appointment });
  } catch (error) {
    return handleApiError(error, "PATCH /api/appointments/[appointmentId]");
  }
}
