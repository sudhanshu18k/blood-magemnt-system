import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { createClinicSupportRequest } from "@/lib/services/clinic-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { supportRequestInputSchema } from "@/lib/validation/clinic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext({ allowInactiveClinic: true });
    const body = await request.json();

    const parsed = supportRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid support request.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const created = await createClinicSupportRequest({
      clinic: ctx.clinic,
      actorUserId: ctx.userId,
      input: parsed.data,
    });

    return NextResponse.json({ supportRequest: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/settings/support");
  }
}
