import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { recordProfessionalVerificationAndUploadFinalPdf } from "@/lib/services/report-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { verifyReportMetadataSchema } from "@/lib/validation/report";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const formData = await request.formData();

    const finalPdf = formData.get("finalPdf");
    if (!(finalPdf instanceof File)) {
      throw new ValidationError(
        "Uploading the signed/approved Final PDF is required for professional verification."
      );
    }

    const maybeEvidence = formData.get("evidenceFile");
    const evidenceFile =
      maybeEvidence instanceof File && maybeEvidence.size > 0
        ? maybeEvidence
        : null;

    const parsed = verifyReportMetadataSchema.safeParse({
      orderId: formData.get("orderId"),
      reviewerName: formData.get("reviewerName"),
      reviewerQualification: formData.get("reviewerQualification"),
      reviewerRegistrationNo: formData.get("reviewerRegistrationNo") ?? "",
      verifiedDate: formData.get("verifiedDate"),
      approvalNotes: formData.get("approvalNotes") ?? "",
    });

    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid verification details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const report = await recordProfessionalVerificationAndUploadFinalPdf({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      input: parsed.data,
      finalPdfFile: finalPdf,
      evidenceFile,
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/reports/verify");
  }
}
