import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { updateOrderSampleStatusForClinic } from "@/lib/services/order-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { updateSampleStatusSchema } from "@/lib/validation/order";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { orderId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = updateSampleStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid sample status update.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const order = await updateOrderSampleStatusForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      orderId,
      input: parsed.data,
    });

    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, "PATCH /api/orders/[orderId]/sample");
  }
}
