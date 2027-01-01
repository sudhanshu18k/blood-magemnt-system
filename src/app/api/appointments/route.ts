import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createAppointmentForClinic,
  listAppointmentsForClinic,
} from "@/lib/services/appointment-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { createAppointmentSchema } from "@/lib/validation/appointment";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);

    const appointments = await listAppointmentsForClinic(ctx.clinicId, {
      date: searchParams.get("date") ?? undefined,
      startDate: searchParams.get("startDate") ?? undefined,
      endDate: searchParams.get("endDate") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      visitType: searchParams.get("visitType") ?? undefined,
    });

    return NextResponse.json({ appointments });
  } catch (error) {
    return handleApiError(error, "GET /api/appointments");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = createAppointmentSchema.safeParse({
      patientId: body?.patientId,
      visitType: body?.visitType ?? "scheduled",
      scheduledDate: body?.scheduledDate,
      scheduledTime: body?.scheduledTime,
      notes: body?.notes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid appointment details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const appointment = await createAppointmentForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/appointments");
  }
}
