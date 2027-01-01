import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  getInvoiceBundle,
  voidUnpaidInvoiceForClinic,
} from "@/lib/services/billing-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { invoiceId } = await context.params;
    const bundle = await getInvoiceBundle(ctx.clinicId, invoiceId);
    return NextResponse.json(bundle);
  } catch (error) {
    return handleApiError(error, "GET /api/billing/invoices/[invoiceId]");
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { invoiceId } = await context.params;
    const invoice = await voidUnpaidInvoiceForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      invoiceId,
    });
    return NextResponse.json({ invoice });
  } catch (error) {
    return handleApiError(error, "DELETE /api/billing/invoices/[invoiceId]");
  }
}
