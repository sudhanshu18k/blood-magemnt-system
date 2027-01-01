import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { saveTestResultsForOrder } from "@/lib/services/order-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { saveTestResultsSchema } from "@/lib/validation/report";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { orderId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = saveTestResultsSchema.safeParse({
      testItemId: body?.testItemId,
      parameters: body?.parameters,
      testComment: body?.testComment ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid test result values.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const result = await saveTestResultsForOrder({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      orderId,
      input: parsed.data,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "PUT /api/orders/[orderId]/results");
  }
}
