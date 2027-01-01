import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createInvoiceForClinic,
  listInvoicesForClinic,
} from "@/lib/services/billing-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import {
  createInvoiceSchema,
  paymentMethodEnum,
} from "@/lib/validation/billing";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);
    const invoices = await listInvoicesForClinic(ctx.clinicId, {
      status: searchParams.get("status") ?? undefined,
      query: searchParams.get("q") ?? undefined,
      patientId: searchParams.get("patientId") ?? undefined,
    });
    return NextResponse.json({ invoices });
  } catch (error) {
    return handleApiError(error, "GET /api/billing/invoices");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = createInvoiceSchema.safeParse({
      patientId: body?.patientId,
      orderId: body?.orderId ?? null,
      invoiceDate: body?.invoiceDate,
      lineItems: body?.lineItems,
      discountPaise: body?.discountPaise ?? 0,
      notes: body?.notes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid invoice details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    let initialPayment: {
      amountPaise: number;
      method: "cash" | "upi";
      upiReference?: string;
      notes?: string;
    } | null = null;

    const rawPay = body?.initialPayment as Record<string, unknown> | undefined;
    if (
      rawPay &&
      typeof rawPay.amountPaise === "number" &&
      rawPay.amountPaise > 0
    ) {
      const methodParsed = paymentMethodEnum.safeParse(rawPay.method);
      if (!methodParsed.success) {
        throw new ValidationError("Select a valid payment method (Cash or UPI).");
      }
      if (!Number.isInteger(rawPay.amountPaise)) {
        throw new ValidationError("Payment amount must be integer paise.");
      }
      initialPayment = {
        amountPaise: rawPay.amountPaise,
        method: methodParsed.data,
        upiReference:
          typeof rawPay.upiReference === "string" ? rawPay.upiReference : "",
        notes: typeof rawPay.notes === "string" ? rawPay.notes : "",
      };
    }

    const result = await createInvoiceForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
      initialPayment,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/billing/invoices");
  }
}
