import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { updateInventoryItemForClinic } from "@/lib/services/inventory-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { updateInventoryItemSchema } from "@/lib/validation/inventory";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { itemId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = updateInventoryItemSchema.safeParse({
      name: body?.name,
      category: body?.category,
      unit: body?.unit,
      minimumStockQuantity: Number(body?.minimumStockQuantity),
      notes: body?.notes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid inventory update details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const item = await updateInventoryItemForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      itemId,
      input: parsed.data,
    });

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "PATCH /api/inventory/[itemId]");
  }
}
