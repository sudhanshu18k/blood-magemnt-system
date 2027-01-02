import { NextRequest, NextResponse, connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import { listSupportRequestsForAdmin } from "@/lib/services/admin-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(request: NextRequest) {
  await connection();
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const requests = await listSupportRequestsForAdmin(
      searchParams.get("status") ?? undefined
    );
    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error, "GET /api/admin/support");
  }
}
