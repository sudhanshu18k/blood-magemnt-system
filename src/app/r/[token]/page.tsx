import { Suspense } from "react";
import { connection } from "next/server";
import {
  Activity,
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { resolvePublicReportShareToken } from "@/lib/services/report-service";
import { AppError } from "@/lib/utils/errors";
import { formatDisplayDate } from "@/lib/utils/date";

async function PublicReportLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await paramsPromise;

  let viewData: Awaited<
    ReturnType<typeof resolvePublicReportShareToken>
  >["view"] | null = null;
  let errorMessage: string | null = null;

  try {
    const resolved = await resolvePublicReportShareToken(token);
    viewData = resolved.view;
  } catch (err) {
    if (err instanceof AppError) {
      errorMessage = err.message;
    } else {
      errorMessage = "This verified report link is unavailable.";
    }
  }

  if (!viewData) {
    return (
      <GlassCard padding="lg" className="w-full max-w-lg space-y-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="text-xl font-semibold text-[#1F1F1F]">
          Report Link Unavailable
        </h1>
        <p className="text-sm text-[#6B7280]">
          {errorMessage ??
            "This secure link may have expired, been revoked, or been replaced by updated test results. Please contact your diagnostic clinic for a fresh link."}
        </p>
      </GlassCard>
    );
  }

  return (
    <GlassCard padding="lg" className="w-full max-w-xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/75 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            Verified Diagnostic Report
          </p>
          <h1 className="mt-1 text-xl font-bold text-[#1F1F1F]">
            {viewData.clinicName}
          </h1>
          {viewData.clinicAddress ? (
            <p className="mt-0.5 text-xs text-[#6B7280]">
              {viewData.clinicAddress}
            </p>
          ) : null}
          {viewData.clinicContact ? (
            <p className="font-mono text-xs text-[#6B7280]">
              Contact: {viewData.clinicContact}
            </p>
          ) : null}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-100/90 px-3 py-1 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="size-3.5" />
          Verified Report
        </span>
      </div>

      <dl className="grid gap-3 rounded-2xl border border-white/85 bg-white/65 p-4 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-[#6B7280]">Patient Name</dt>
          <dd className="mt-0.5 text-sm font-semibold text-[#1F1F1F]">
            {viewData.patientName}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B7280]">Order Reference</dt>
          <dd className="mt-0.5 font-mono text-sm font-semibold text-[#1F1F1F]">
            {viewData.orderNumber}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B7280]">Order Date</dt>
          <dd className="mt-0.5 text-[#1F1F1F]">
            {formatDisplayDate(viewData.orderDate)}
          </dd>
        </div>
        <div>
          <dt className="text-[#6B7280]">Verified Date</dt>
          <dd className="mt-0.5 text-[#1F1F1F]">
            {formatDisplayDate(viewData.verifiedDate)}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-[#6B7280]">Authorized By</dt>
          <dd className="mt-0.5 font-semibold text-[#1F1F1F]">
            {viewData.reviewerName}
            {viewData.reviewerQualification
              ? ` (${viewData.reviewerQualification})`
              : ""}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-3">
        <Button
          asChild
          className="brand-gradient-btn h-11 flex-1 rounded-xl border-0 font-semibold text-white"
        >
          <a href={`/api/r/${encodeURIComponent(token)}/pdf?disposition=attachment`}>
            <Download className="size-4" />
            Download Verified PDF
          </a>
        </Button>
        <Button
          asChild
          variant="outline"
          className="h-11 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
        >
          <a
            href={`/api/r/${encodeURIComponent(token)}/pdf?disposition=inline`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="size-4" />
            Preview in Browser
          </a>
        </Button>
      </div>

      <p className="text-center text-[11px] text-[#6B7280]">
        For your privacy, this secure link expires on{" "}
        {new Date(viewData.expiresAtIso).toLocaleString("en-IN")}.
      </p>
    </GlassCard>
  );
}

export default function PublicSharedReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
          <Activity className="size-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-[#1F1F1F]">
          LabSync
        </span>
      </div>
      <Suspense
        fallback={
          <GlassCard className="h-72 w-full max-w-xl animate-pulse" />
        }
      >
        <PublicReportLoader paramsPromise={params} />
      </Suspense>
    </div>
  );
}
