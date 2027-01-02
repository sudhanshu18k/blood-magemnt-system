import { NextResponse, connection } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  generateClinicExportZip,
  getClinicExportOverview,
} from "@/lib/services/export-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET() {
  await connection();
  try {
    const ctx = await requireClinicContext();
    const overview = await getClinicExportOverview(ctx.clinicId);
    return NextResponse.json(overview);
  } catch (error) {
    return handleApiError(error, "GET /api/export");
  }
}

export async function POST() {
  await connection();
  try {
    const ctx = await requireClinicContext();
    const { zipBuffer, fileName, job, skippedStorageFiles } =
      await generateClinicExportZip({
        clinic: ctx.clinic,
        actorUserId: ctx.userId,
      });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName.replaceAll('"', "")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-Export-Job-Id": job.id,
        "X-Export-Filename": fileName,
        "X-Export-Skipped-Files": String(skippedStorageFiles.length),
      },
    });
  } catch (error) {
    return handleApiError(error, "POST /api/export");
  }
}
