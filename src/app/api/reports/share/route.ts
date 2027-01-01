import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  createVerifiedReportShareLink,
  listActiveShareTokensForReport,
  revokeReportShareToken,
} from "@/lib/services/report-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { shareReportSchema } from "@/lib/validation/report";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const { searchParams } = new URL(request.url);
    const reportId = searchParams.get("reportId");
    if (!reportId) {
      throw new ValidationError("reportId query parameter is required.");
    }

    const activeTokens = await listActiveShareTokensForReport(
      ctx.clinicId,
      reportId
    );
    return NextResponse.json({ activeTokens });
  } catch (error) {
    return handleApiError(error, "GET /api/reports/share");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;

    const parsed = shareReportSchema.safeParse({
      reportId: body?.reportId,
    });
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Report ID is required."
      );
    }

    const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL?.trim();
    const appOrigin = configuredOrigin || new URL(request.url).origin;

    const share = await createVerifiedReportShareLink({
      clinic: ctx.clinic,
      actorUserId: ctx.userId,
      reportId: parsed.data.reportId,
      appOrigin,
    });

    return NextResponse.json({ share }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/reports/share");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const body = (await request.json()) as Record<string, unknown>;
    const tokenHash =
      typeof body?.tokenHash === "string" ? body.tokenHash.trim() : "";

    if (!tokenHash) {
      throw new ValidationError("tokenHash is required to revoke a share link.");
    }

    await revokeReportShareToken({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      tokenHash,
    });

    return NextResponse.json({ revoked: true });
  } catch (error) {
    return handleApiError(error, "DELETE /api/reports/share");
  }
}
