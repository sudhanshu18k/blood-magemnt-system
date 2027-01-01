import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getAppointmentByIdForClinic } from "@/lib/services/appointment-service";
import { createTestOrderForClinic } from "@/lib/services/order-service";
import { getTodayIstDateString } from "@/lib/utils/date";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { createTestOrderSchema } from "@/lib/validation/order";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { appointmentId } = await context.params;
    const appt = await getAppointmentByIdForClinic(ctx.clinicId, appointmentId);

    const body = (await request.json()) as Record<string, unknown>;
    const parsed = createTestOrderSchema.safeParse({
      patientId: appt.patientId,
      appointmentId: appt.id,
      referringDoctor: body?.referringDoctor ?? "",
      orderDate: body?.orderDate ?? getTodayIstDateString(),
      notes: body?.notes ?? appt.notes ?? "",
      tests: body?.tests,
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid test order details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const order = await createTestOrderForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/appointments/[appointmentId]/convert");
  }
}
