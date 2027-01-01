import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { adjustInventoryStockForClinic } from "@/lib/services/inventory-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { adjustStockSchema } from "@/lib/validation/inventory";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { itemId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = adjustStockSchema.safeParse({
      delta: Number(body?.delta),
      reason: body?.reason,
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid stock adjustment.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const result = await adjustInventoryStockForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      itemId,
      input: parsed.data,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "POST /api/inventory/[itemId]/adjust");
  }
}
