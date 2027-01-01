import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createInventoryItemForClinic,
  listInventoryForClinic,
} from "@/lib/services/inventory-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { createInventoryItemSchema } from "@/lib/validation/inventory";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);
    const items = await listInventoryForClinic(ctx.clinicId, {
      lowStockOnly: searchParams.get("lowStock") === "1",
      query: searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "GET /api/inventory");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = createInventoryItemSchema.safeParse({
      name: body?.name,
      category: body?.category,
      unit: body?.unit,
      availableQuantity: Number(body?.availableQuantity),
      minimumStockQuantity: Number(body?.minimumStockQuantity),
      notes: body?.notes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid inventory item details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const item = await createInventoryItemForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/inventory");
  }
}
