"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileArchive,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import type { ClinicExportCountsDTO, ClinicExportJobDTO } from "@/types/domain";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DataExportClient({
  clinicName,
  initialCounts,
  initialExports,
  embedded = false,
}: {
  clinicName: string;
  initialCounts: ClinicExportCountsDTO;
  initialExports: ClinicExportJobDTO[];
  embedded?: boolean;
}) {
  const router = useRouter();
  const [exporting, setExporting] = React.useState(false);
  const [downloadStatus, setDownloadStatus] = React.useState<{
    state: "idle" | "generating" | "ready" | "error";
    message?: string;
    fileName?: string;
    sizeBytes?: number;
    skippedFilesCount?: number;
  }>({ state: "idle" });

  async function handleExportAll() {
    setExporting(true);
    setDownloadStatus({
      state: "generating",
      message: "Validating ownership and packaging JSON, CSV, and PDFs...",
    });

    try {
      const res = await fetch("/api/export", {
        method: "POST",
      });

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        const msg =
          errPayload?.error?.message ?? "Could not generate clinic export.";
        setDownloadStatus({ state: "error", message: msg });
        toast.error(msg);
        return;
      }

      const blob = await res.blob();
      const fileName =
        res.headers.get("X-Export-Filename") ||
        `labsync-export-${new Date().toISOString().slice(0, 10)}.zip`;
      const skippedCount = Number(
        res.headers.get("X-Export-Skipped-Files") ?? "0"
      );

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);

      setDownloadStatus({
        state: "ready",
        fileName,
        sizeBytes: blob.size,
        skippedFilesCount: Number.isFinite(skippedCount) ? skippedCount : 0,
        message: `Downloaded ${fileName} (${formatBytes(blob.size)})`,
      });
      toast.success("Complete clinic ZIP archive downloaded.");
      router.refresh();
    } catch {
      const msg = "Network error while generating clinic export.";
      setDownloadStatus({ state: "error", message: msg });
      toast.error(msg);
    } finally {
      setExporting(false);
    }
  }

  const countTiles = [
    { label: "Patients", value: initialCounts.patients },
    { label: "Appointments", value: initialCounts.appointments },
    { label: "Test Orders", value: initialCounts.testOrders },
    { label: "Test Results (Params)", value: initialCounts.testResults },
    { label: "Draft Reports", value: initialCounts.draftReports },
    { label: "Verified Reports", value: initialCounts.verifiedReports },
    { label: "Invoices", value: initialCounts.invoices },
    { label: "Payments", value: initialCounts.payments },
    { label: "Inventory Items", value: initialCounts.inventoryItems },
  ];

  const exportButton = (
    <Button
      type="button"
      disabled={exporting}
      onClick={handleExportAll}
      className="brand-gradient-btn h-11 rounded-full border-0 px-6 text-white shadow-md"
    >
      {exporting ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Generating ZIP...
        </>
      ) : (
        <>
          <Download className="size-4" />
          Export All Data (ZIP)
        </>
      )}
    </Button>
  );

  return (
    <div className="space-y-6">
      {embedded ? (
        <GlassCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <Archive className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Export All Clinic Data
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                Download a complete ZIP backup of {clinicName}, including JSON
                &amp; CSV records plus original Draft and Verified PDF reports.
              </p>
            </div>
          </div>
          <div className="shrink-0">{exportButton}</div>
        </GlassCard>
      ) : (
        <>
          <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1 text-[#6B0F2D] hover:underline"
            >
              <ArrowLeft className="size-3.5" />
              Back to Clinic Settings
            </Link>
          </div>

          <PageHeader
            eyebrow="Data Portability & Ownership"
            title="Export All Clinic Data"
            description={`Download a complete ZIP backup of ${clinicName}, including JSON & CSV records plus original Draft and Verified PDF reports.`}
            actions={exportButton}
          />
        </>
      )}

      {downloadStatus.state !== "idle" ? (
        <GlassCard
          variant="subtle"
          padding="sm"
          className={
            downloadStatus.state === "error"
              ? "border-rose-200 bg-rose-50/85 text-rose-900"
              : downloadStatus.state === "ready"
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                : "border-[#F8D7DD] bg-[#F8D7DD]/45 text-[#6B0F2D]"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {downloadStatus.state === "generating" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : downloadStatus.state === "ready" ? (
                <CheckCircle2 className="size-4 text-emerald-600" />
              ) : (
                <Archive className="size-4 text-rose-600" />
              )}
              <span className="font-semibold">{downloadStatus.message}</span>
            </div>
            {downloadStatus.state === "ready" &&
            downloadStatus.skippedFilesCount &&
            downloadStatus.skippedFilesCount > 0 ? (
              <span className="text-[11px] text-amber-800">
                Note: {downloadStatus.skippedFilesCount} cloud storage attachment(s) were unavailable and listed in README-manifest.json.
              </span>
            ) : null}
          </div>
        </GlassCard>
      ) : null}

      {/* Archive Contents Breakdown */}
      <GlassCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/75 pb-3">
          <div className="flex items-center gap-2.5">
            <FileArchive className="size-5 text-[#D6336C]" />
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Included in Your ZIP Archive
              </h2>
              <p className="text-xs text-[#6B7280]">
                Scoped strictly to your clinic account. Structured records come
                in both JSON and CSV; reports stay in original PDF format.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8E6FA]/80 px-3 py-1 text-xs font-semibold text-[#6B0F2D]">
            <ShieldCheck className="size-3.5 text-[#D6336C]" />
            Owner-Authorized Only
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {countTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-xl border border-white/85 bg-white/65 px-3.5 py-2.5"
            >
              <p className="text-[11px] font-medium text-[#6B7280]">
                {tile.label}
              </p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-[#1F1F1F]">
                {tile.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-xl border border-white/80 bg-white/60 p-3">
            <FileSpreadsheet className="mt-0.5 size-4 shrink-0 text-[#6B0F2D]" />
            <div>
              <p className="font-semibold text-[#1F1F1F]">
                Structured Records (JSON + CSV)
              </p>
              <p className="mt-0.5 text-[#6B7280]">
                Clinic settings, patients, appointments, orders, parameter test
                results, report metadata, invoices, payments, inventory, and
                stock adjustments.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-white/80 bg-white/60 p-3">
            <FileCheck2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold text-[#1F1F1F]">
                Original Clinical PDFs
              </p>
              <p className="mt-0.5 text-[#6B7280]">
                Preserves every Draft PDF, signed Verified Final PDF, supporting
                approval evidence, and clinic logo inside organized folders.
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Export History */}
      <GlassCard className="space-y-4">
        <h2 className="text-base font-semibold text-[#1F1F1F]">
          Recent Export Downloads
        </h2>
        {initialExports.length === 0 ? (
          <EmptyState
            icon={<Archive className="size-5" />}
            title="No exports generated yet"
            description="Click Export All Data (ZIP) above to download a full portable archive of your clinic."
          />
        ) : (
          <div className="space-y-2.5">
            {initialExports.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/70 px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-mono font-semibold text-[#1F1F1F]">
                    {job.fileName}
                  </p>
                  <p className="mt-0.5 text-[#6B7280]">
                    {new Date(job.createdAtIso).toLocaleString("en-IN")} ·{" "}
                    {formatBytes(job.zipSizeBytes)} · {job.counts.patients}{" "}
                    patients · {job.counts.testOrders} orders ·{" "}
                    {job.counts.invoices} invoices
                  </p>
                </div>
                <StatusPill status="completed" label="Ready" tone="emerald" />
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
