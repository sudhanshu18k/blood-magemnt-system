import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getReportPdfBytesForClinic } from "@/lib/services/report-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ reportId: string }> }
) {
  try {
    const ctx = await requireClinicContext();
    const { reportId } = await context.params;
    const { searchParams } = new URL(request.url);
    const disposition =
      searchParams.get("disposition") === "inline" ? "inline" : "attachment";

    const { bytes, fileName } = await getReportPdfBytesForClinic({
      clinicId: ctx.clinicId,
      reportId,
    });

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${fileName.replaceAll('"', "")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error, "GET /api/reports/[reportId]/download");
  }
}
