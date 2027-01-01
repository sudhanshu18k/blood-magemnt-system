import { NextRequest, NextResponse } from "next/server";
import { getPublicSharedReportPdfBytes } from "@/lib/services/report-service";
import { handleApiError } from "@/lib/utils/errors";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const { searchParams } = new URL(request.url);
    const disposition =
      searchParams.get("disposition") === "attachment" ? "attachment" : "inline";

    const { bytes, fileName } = await getPublicSharedReportPdfBytes(token);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${fileName.replaceAll('"', "")}"`,
        "Cache-Control": "no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error, "GET /api/r/[token]/pdf");
  }
}
