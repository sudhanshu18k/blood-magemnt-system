import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createTestOrderForClinic,
  listTestOrdersForClinic,
} from "@/lib/services/order-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { createTestOrderSchema } from "@/lib/validation/order";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);

    const orders = await listTestOrdersForClinic(ctx.clinicId, {
      patientId: searchParams.get("patientId") ?? undefined,
      query: searchParams.get("q") ?? undefined,
      sampleStatus: searchParams.get("sampleStatus") ?? undefined,
      verificationStatus: searchParams.get("verificationStatus") ?? undefined,
    });

    return NextResponse.json({ orders });
  } catch (error) {
    return handleApiError(error, "GET /api/orders");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = createTestOrderSchema.safeParse({
      patientId: body?.patientId,
      appointmentId: body?.appointmentId ?? null,
      referringDoctor: body?.referringDoctor ?? "",
      orderDate: body?.orderDate,
      notes: body?.notes ?? "",
      tests: body?.tests,
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid test order details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const order = await createTestOrderForClinic({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/orders");
  }
}
