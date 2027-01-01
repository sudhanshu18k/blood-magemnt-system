import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { generateDraftReportForOrder } from "@/lib/services/report-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { generateDraftSchema } from "@/lib/validation/report";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = generateDraftSchema.safeParse({
      orderId: body?.orderId,
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Order ID is required."
      );
    }

    const report = await generateDraftReportForOrder({
      clinic: ctx.clinic,
      actorUserId: ctx.userId,
      orderId: parsed.data.orderId,
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/reports/draft");
  }
}
