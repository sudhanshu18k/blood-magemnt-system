import { NextRequest, NextResponse, connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import { listPlatformActivityForAdmin } from "@/lib/services/admin-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(request: NextRequest) {
  await connection();
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? "80");
    const activity = await listPlatformActivityForAdmin(
      Number.isFinite(limitParam) ? limitParam : 80
    );
    return NextResponse.json({ activity });
  } catch (error) {
    return handleApiError(error, "GET /api/admin/activity");
  }
}
