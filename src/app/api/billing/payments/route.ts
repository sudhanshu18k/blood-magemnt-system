import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { recordPaymentForInvoice } from "@/lib/services/billing-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { recordPaymentSchema } from "@/lib/validation/billing";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = recordPaymentSchema.safeParse({
      invoiceId: body?.invoiceId,
      amountPaise: body?.amountPaise,
      method: body?.method,
      upiReference: body?.upiReference ?? "",
      paymentDate: body?.paymentDate,
      notes: body?.notes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid payment details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const result = await recordPaymentForInvoice({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/billing/payments");
  }
}
