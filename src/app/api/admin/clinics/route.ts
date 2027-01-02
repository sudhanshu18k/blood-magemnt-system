import { NextRequest, NextResponse, connection } from "next/server";
import { requireSuperAdmin } from "@/lib/auth/admin-guard";
import { listClinicsForAdmin } from "@/lib/services/admin-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(request: NextRequest) {
  await connection();
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const clinics = await listClinicsForAdmin({
      status: searchParams.get("status") ?? undefined,
      search: searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ clinics });
  } catch (error) {
    return handleApiError(error, "GET /api/admin/clinics");
  }
}
