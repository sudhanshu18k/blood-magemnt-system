"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FileWarning,
  History,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { WhatsAppShareDialog } from "@/components/modules/reports/WhatsAppShareDialog";
import { getTodayIstDateString } from "@/lib/utils/date";
import {
  verifyReportMetadataSchema,
  type VerifyReportMetadataValues,
} from "@/lib/validation/report";
import type { ReportDTO, TestOrderDTO } from "@/types/domain";

function VerificationUploadDialog({
  open,
  onOpenChange,
  order,
  onVerified,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: TestOrderDTO;
  onVerified: (report: ReportDTO) => void;
}) {
  const [finalPdfFile, setFinalPdfFile] = React.useState<File | null>(null);
  const [evidenceFile, setEvidenceFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VerifyReportMetadataValues>({
    resolver: zodResolver(verifyReportMetadataSchema),
    defaultValues: {
      orderId: order.id,
      reviewerName: "",
      reviewerQualification: "",
      reviewerRegistrationNo: "",
      verifiedDate: getTodayIstDateString(),
      approvalNotes: "",
    },
  });

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      reset({
        orderId: order.id,
        reviewerName: "",
        reviewerQualification: "",
        reviewerRegistrationNo: "",
        verifiedDate: getTodayIstDateString(),
        approvalNotes: "",
      });
      setFinalPdfFile(null);
      setEvidenceFile(null);
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: VerifyReportMetadataValues) {
    if (!finalPdfFile) {
      toast.error(
        "Please attach the signed/approved Final PDF from the reviewing professional."
      );
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("orderId", values.orderId);
      formData.append("reviewerName", values.reviewerName);
      formData.append("reviewerQualification", values.reviewerQualification);
      formData.append(
        "reviewerRegistrationNo",
        values.reviewerRegistrationNo
      );
      formData.append("verifiedDate", values.verifiedDate);
      formData.append("approvalNotes", values.approvalNotes);
      formData.append("finalPdf", finalPdfFile);
      if (evidenceFile) {
        formData.append("evidenceFile", evidenceFile);
      }

      const res = await fetch("/api/reports/verify", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        report?: ReportDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.report) {
        toast.error(
          data.error?.message ?? "Could not record professional verification."
        );
        return;
      }

      toast.success(
        `Verified report uploaded and authorized by ${values.reviewerName}.`
      );
      handleDialogOpenChange(false);
      onVerified(data.report);
    } catch {
      toast.error("Network error while uploading verified report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <ShieldCheck className="size-5 text-emerald-600" />
            Record External Professional Verification
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Reports cannot be marked verified without uploading the
            pathologist&apos;s signed/approved Final PDF and reviewer details.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ver-name">Reviewer Full Name</Label>
              <Input
                id="ver-name"
                placeholder="e.g., Dr. Ananya Joshi"
                className="h-10 rounded-xl bg-white"
                {...register("reviewerName")}
              />
              {errors.reviewerName ? (
                <p className="text-xs text-rose-600">
                  {errors.reviewerName.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ver-qual">Qualification</Label>
              <Input
                id="ver-qual"
                placeholder="e.g., MD (Pathology)"
                className="h-10 rounded-xl bg-white"
                {...register("reviewerQualification")}
              />
              {errors.reviewerQualification ? (
                <p className="text-xs text-rose-600">
                  {errors.reviewerQualification.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ver-reg">Registration No. (Optional)</Label>
              <Input
                id="ver-reg"
                placeholder="e.g., MMC-2019-4410"
                className="h-10 rounded-xl bg-white"
                {...register("reviewerRegistrationNo")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ver-date">Verification Date</Label>
              <Input
                id="ver-date"
                type="date"
                className="h-10 rounded-xl bg-white"
                {...register("verifiedDate")}
              />
              {errors.verifiedDate ? (
                <p className="text-xs text-rose-600">
                  {errors.verifiedDate.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ver-pdf">
              Signed / Approved Final PDF (Required)
            </Label>
            <Input
              id="ver-pdf"
              type="file"
              accept="application/pdf"
              onChange={(e) => setFinalPdfFile(e.target.files?.[0] ?? null)}
              className="cursor-pointer rounded-xl bg-white text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-emerald-800"
            />
            <p className="text-[11px] text-[#6B7280]">
              PDF up to 15 MB. Stored separately from Draft PDFs in private
              cloud storage.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ver-evidence">
              Supporting Approval Evidence (Optional — PDF/PNG/JPEG)
            </Label>
            <Input
              id="ver-evidence"
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
              className="cursor-pointer rounded-xl bg-white text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#E8E6FA] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#6B0F2D]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ver-notes">Approval Notes / Reference</Label>
            <Textarea
              id="ver-notes"
              rows={2}
              placeholder="e.g., Approved via WhatsApp on 01 Jan after reviewing CBC & HbA1c values"
              className="rounded-xl bg-white text-xs"
              {...register("approvalNotes")}
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl border-0 bg-emerald-600 px-5 text-white hover:bg-emerald-700"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="size-4" />
                  Upload &amp; Mark Verified
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DraftAndVerificationPanel({
  order,
  reports,
  onReportCreated,
}: {
  order: TestOrderDTO;
  reports: ReportDTO[];
  onReportCreated: () => void;
}) {
  const router = useRouter();
  const [generatingDraft, setGeneratingDraft] = React.useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = React.useState(false);
  const [shareDialogReport, setShareDialogReport] =
    React.useState<ReportDTO | null>(null);

  const activeDraft = reports.find(
    (r) => r.kind === "draft" && r.status === "draft_pending_verification"
  );
  const activeVerified = reports.find(
    (r) => r.kind === "verified" && r.status === "verified"
  );

  async function handleGenerateDraft() {
    setGeneratingDraft(true);
    try {
      const res = await fetch("/api/reports/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order.id }),
      });

      const data = (await res.json()) as {
        report?: ReportDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.report) {
        toast.error(data.error?.message ?? "Could not generate Draft PDF.");
        return;
      }

      toast.success(
        `Draft PDF v${data.report.version} generated (Pending Verification).`
      );
      onReportCreated();
      router.refresh();
    } catch {
      toast.error("Network error while generating Draft PDF.");
    } finally {
      setGeneratingDraft(false);
    }
  }

  return (
    <div className="space-y-6">
      <GlassCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-3">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="size-5 text-[#D6336C]" />
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Reports &amp; External Professional Verification
              </h2>
              <p className="text-xs text-[#6B7280]">
                Generate a watermarked Draft PDF for your external doctor, then
                upload the signed Final PDF once reviewed.
              </p>
            </div>
          </div>
          <StatusPill status={order.overallVerificationStatus} />
        </div>

        {/* Step 1: Draft PDF */}
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-wider text-amber-900 uppercase">
                Step 1 · Draft PDF (For External Review Only)
              </p>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Watermarked &ldquo;DRAFT — PENDING VERIFICATION&rdquo;. Cannot
                be shared with patients as a verified report.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={generatingDraft || order.overallResultStatus === "pending"}
              onClick={handleGenerateDraft}
              className="brand-gradient-btn h-9 rounded-full border-0 px-4 text-white"
            >
              {generatingDraft ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <FileText className="size-3.5" />
                  {activeDraft ? "Regenerate Draft PDF" : "Generate Draft PDF"}
                </>
              )}
            </Button>
          </div>

          {order.overallResultStatus === "pending" ? (
            <p className="text-xs text-amber-800">
              Enter and save test results in the Result Entry step before
              generating a Draft PDF.
            </p>
          ) : null}

          {activeDraft ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/90 bg-white/85 px-3.5 py-2.5">
              <div>
                <p className="font-mono text-xs font-semibold text-[#1F1F1F]">
                  {activeDraft.fileName}
                </p>
                <p className="text-[11px] text-[#6B7280]">
                  Draft v{activeDraft.version} ·{" "}
                  {(activeDraft.fileSizeBytes / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  asChild
                  size="xs"
                  variant="outline"
                  className="rounded-lg"
                >
                  <a
                    href={`/api/reports/${activeDraft.id}/download?disposition=inline`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="size-3" />
                    Preview Draft
                  </a>
                </Button>
                <Button
                  asChild
                  size="xs"
                  variant="outline"
                  className="rounded-lg border-amber-200 bg-amber-50 text-amber-900"
                >
                  <a href={`/api/reports/${activeDraft.id}/download`}>
                    <Download className="size-3" />
                    Download Draft PDF
                  </a>
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Step 2 & 3: External Verification Upload & Verified Delivery */}
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold tracking-wider text-emerald-900 uppercase">
                Step 2 · External Professional Verification &amp; Final Report
              </p>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Upload the signed Final PDF returned by your qualified
                pathologist/doctor to unlock patient delivery &amp; WhatsApp
                sharing.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={order.overallResultStatus === "pending"}
              onClick={() => setVerifyDialogOpen(true)}
              className="h-9 rounded-full border-0 bg-emerald-600 px-4 text-white hover:bg-emerald-700"
            >
              <Upload className="size-3.5" />
              {activeVerified
                ? "Upload Updated Verified PDF"
                : "Upload Signed Final PDF"}
            </Button>
          </div>

          {activeVerified ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 bg-white/90 p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    <span className="font-mono text-xs font-bold text-[#1F1F1F]">
                      {activeVerified.fileName}
                    </span>
                  </div>
                  {activeVerified.verification ? (
                    <p className="text-xs text-[#1F1F1F]">
                      Verified by{" "}
                      <strong>
                        {activeVerified.verification.reviewerName}
                      </strong>{" "}
                      ({activeVerified.verification.reviewerQualification}) on{" "}
                      {activeVerified.verification.verifiedDate}
                      {activeVerified.verification.reviewerRegistrationNo
                        ? ` · Reg: ${activeVerified.verification.reviewerRegistrationNo}`
                        : ""}
                    </p>
                  ) : null}
                  {activeVerified.verification?.approvalNotes ? (
                    <p className="text-[11px] text-[#6B7280]">
                      Note: {activeVerified.verification.approvalNotes}
                    </p>
                  ) : null}
                </div>
                <StatusPill status="verified" />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  asChild
                  size="xs"
                  variant="outline"
                  className="rounded-lg"
                >
                  <a
                    href={`/api/reports/${activeVerified.id}/download?disposition=inline`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="size-3" />
                    Preview Final PDF
                  </a>
                </Button>
                <Button
                  asChild
                  size="xs"
                  variant="outline"
                  className="rounded-lg"
                >
                  <a href={`/api/reports/${activeVerified.id}/download`}>
                    <Download className="size-3" />
                    Download Final PDF
                  </a>
                </Button>
                <Button
                  type="button"
                  size="xs"
                  onClick={() => setShareDialogReport(activeVerified)}
                  className="rounded-lg border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="size-3" />
                  Share via WhatsApp
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#6B7280]">
              <FileWarning className="size-4 text-amber-600" />
              <span>
                No verified final report uploaded yet. Patient sharing remains
                locked until verification is recorded.
              </span>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Report & Verification History */}
      {reports.length > 0 ? (
        <GlassCard variant="subtle" className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1F1F]">
            <History className="size-4 text-[#D6336C]" />
            Report &amp; Verification Audit History ({reports.length})
          </div>
          <div className="space-y-2">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/70 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-mono font-semibold text-[#1F1F1F]">
                    v{rep.version} · {rep.fileName}
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    Created {new Date(rep.createdAtIso).toLocaleString("en-IN")}
                    {rep.verification
                      ? ` · Verified by ${rep.verification.reviewerName} (${rep.verification.reviewerQualification})`
                      : ""}
                    {rep.supersededReason ? ` · ${rep.supersededReason}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill
                    status={rep.status}
                    label={
                      rep.status === "draft_pending_verification"
                        ? "Draft"
                        : rep.status === "verified"
                          ? "Verified"
                          : "Superseded"
                    }
                    tone={
                      rep.status === "verified"
                        ? "emerald"
                        : rep.status === "draft_pending_verification"
                          ? "amber"
                          : "slate"
                    }
                  />
                  <Button
                    asChild
                    size="xs"
                    variant="ghost"
                    className="rounded-lg text-[#6B0F2D]"
                  >
                    <a
                      href={`/api/reports/${rep.id}/download?disposition=inline`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open
                    </a>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      ) : null}

      <VerificationUploadDialog
        open={verifyDialogOpen}
        onOpenChange={setVerifyDialogOpen}
        order={order}
        onVerified={() => {
          onReportCreated();
          router.refresh();
        }}
      />

      <WhatsAppShareDialog
        open={Boolean(shareDialogReport)}
        onOpenChange={(open) => {
          if (!open) setShareDialogReport(null);
        }}
        report={shareDialogReport}
        patientMobile={order.patientMobileSnapshot}
      />
    </div>
  );
}
