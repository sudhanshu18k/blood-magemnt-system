import { NextResponse, connection } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getClinicNotifications } from "@/lib/services/notification-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET() {
  await connection();
  try {
    const ctx = await requireClinicContext();
    const notifications = await getClinicNotifications(ctx.clinicId);
    return NextResponse.json({ notifications });
  } catch (error) {
    return handleApiError(error, "GET /api/notifications");
  }
}

