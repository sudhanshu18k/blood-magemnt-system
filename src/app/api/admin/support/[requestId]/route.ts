import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import { updateSupportRequestByAdmin } from "@/lib/services/admin-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { updateSupportRequestSchema } from "@/lib/validation/admin";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { requestId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = updateSupportRequestSchema.safeParse({
      status: body?.status,
      adminNotes: body?.adminNotes ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid support request update.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const supportRequest = await updateSupportRequestByAdmin({
      requestId,
      adminUserId: admin.userId,
      input: parsed.data,
    });

    return NextResponse.json({ supportRequest });
  } catch (error) {
    return handleApiError(error, "PATCH /api/admin/support/[requestId]");
  }
}
