import { NextResponse, connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import { getAdminPlatformOverview } from "@/lib/services/admin-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET() {
  await connection();
  try {
    await requireSuperAdmin();
    const overview = await getAdminPlatformOverview();
    return NextResponse.json(overview);
  } catch (error) {
    return handleApiError(error, "GET /api/admin/overview");
  }
}
