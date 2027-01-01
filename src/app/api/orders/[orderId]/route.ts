import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getTestOrderByIdForClinic } from "@/lib/services/order-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { orderId } = await context.params;
    const order = await getTestOrderByIdForClinic(ctx.clinicId, orderId);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, "GET /api/orders/[orderId]");
  }
}
