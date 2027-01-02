"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  MessageCircle,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import { WhatsAppShareDialog } from "@/components/modules/reports/WhatsAppShareDialog";
import type { ReportDTO } from "@/types/domain";

type ReportTab = "pending" | "verified";
type EnrichedReport = ReportDTO & { patientMobile: string | null };

export function ReportsDirectoryClient({
  initialReports,
}: {
  initialReports: EnrichedReport[];
}) {
  const [search, setSearch] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<ReportTab>("pending");
  const [shareTarget, setShareTarget] = React.useState<EnrichedReport | null>(
    null
  );

  const totalDrafts = React.useMemo(
    () =>
      initialReports.filter(
        (r) => r.kind === "draft" && r.status === "draft_pending_verification"
      ).length,
    [initialReports]
  );

  const totalVerified = React.useMemo(
    () =>
      initialReports.filter(
        (r) => r.kind === "verified" && r.status === "verified"
      ).length,
    [initialReports]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialReports;
    return initialReports.filter(
      (r) =>
        r.orderNumberSnapshot.toLowerCase().includes(q) ||
        r.patientNameSnapshot.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q)
    );
  }, [initialReports, search]);

  const drafts = filtered.filter(
    (r) => r.kind === "draft" && r.status === "draft_pending_verification"
  );
  const verified = filtered.filter(
    (r) => r.kind === "verified" && r.status === "verified"
  );

  const visibleList = activeTab === "pending" ? drafts : verified;

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
            PDF Reports
          </h1>
          <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
            {totalDrafts} Pending · {totalVerified} Verified
          </p>
        </div>

        <div className="inline-flex items-center self-start rounded-full border border-white/85 bg-white/75 p-1 shadow-xs backdrop-blur-md sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "pending"
                ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                : "text-[#6B7280] hover:text-[#1F1F1F]"
            }`}
          >
            <FileText
              className={`size-3.5 ${
                activeTab === "pending" ? "text-[#D6336C]" : "text-[#6B7280]"
              }`}
            />
            Pending ({drafts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("verified")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === "verified"
                ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                : "text-[#6B7280] hover:text-[#1F1F1F]"
            }`}
          >
            <FileCheck2
              className={`size-3.5 ${
                activeTab === "verified"
                  ? "text-emerald-600"
                  : "text-[#6B7280]"
              }`}
            />
            Verified ({verified.length})
          </button>
        </div>
      </div>

      {/* Compact Search Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-[#6B7280]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, patient name, or PDF filename..."
            className="h-10 rounded-full border border-white/85 bg-white/80 pl-10 pr-4 text-sm text-[#1F1F1F] shadow-xs backdrop-blur-md placeholder:text-[#6B7280]/80 focus-visible:border-[#D6336C]/40 focus-visible:ring-[#D6336C]/25"
          />
        </div>
        <p className="text-xs font-medium text-[#6B7280]">
          {visibleList.length} {visibleList.length === 1 ? "report" : "reports"}
        </p>
      </div>

      {/* Reports List */}
      {visibleList.length === 0 ? (
        <EmptyState
          icon={
            activeTab === "verified" ? (
              <FileCheck2 className="size-6" />
            ) : (
              <FileText className="size-6" />
            )
          }
          title={
            activeTab === "verified"
              ? "No verified reports yet"
              : "No drafts pending verification"
          }
          description={
            activeTab === "verified"
              ? "Upload a signed Final PDF with reviewer details inside a Test Order to unlock patient sharing."
              : "Enter results inside a Test Order and generate a Draft PDF for external pathologist review."
          }
          action={
            search ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSearch("")}
                className="h-10 rounded-full border-[#6B0F2D]/15 bg-white/85 px-5 text-xs font-semibold text-[#6B0F2D]"
              >
                Clear Search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleList.map((rep) => {
            const isVerified = activeTab === "verified";
            return (
              <GlassCard
                key={rep.id}
                padding="sm"
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center sm:px-5 sm:py-4"
              >
                <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                      isVerified
                        ? "bg-emerald-100/85 text-emerald-700"
                        : "bg-amber-100/85 text-amber-700"
                    }`}
                  >
                    {isVerified ? (
                      <FileCheck2 className="size-5" />
                    ) : (
                      <FileText className="size-5" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orders/${rep.orderId}`}
                        className="font-mono text-sm font-bold text-[#6B0F2D] hover:underline"
                      >
                        {rep.orderNumberSnapshot}
                      </Link>
                      <StatusPill
                        status={rep.status}
                        label={isVerified ? "Verified" : "Pending Verification"}
                        tone={isVerified ? "emerald" : "amber"}
                      />
                    </div>
                    <p className="truncate text-sm font-medium text-[#1F1F1F]">
                      <Link
                        href={`/patients/${rep.patientId}`}
                        className="hover:text-[#6B0F2D]"
                      >
                        {rep.patientNameSnapshot}
                      </Link>{" "}
                      <span className="font-mono text-xs text-[#6B7280]">
                        · {rep.fileName}
                      </span>
                    </p>
                    {rep.verification ? (
                      <p className="truncate text-xs text-[#6B7280]">
                        Authorized by {rep.verification.reviewerName} (
                        {rep.verification.reviewerQualification}) on{" "}
                        {rep.verification.verifiedDate}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    asChild
                    size="xs"
                    variant="outline"
                    className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
                  >
                    <a
                      href={`/api/reports/${rep.id}/download?disposition=inline`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="size-3.5" />
                      Preview
                    </a>
                  </Button>
                  <Button
                    asChild
                    size="xs"
                    variant="outline"
                    className="h-8 rounded-full border-[#6B0F2D]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/40"
                  >
                    <a href={`/api/reports/${rep.id}/download`}>
                      <Download className="size-3.5" />
                      Download
                    </a>
                  </Button>
                  {isVerified ? (
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => setShareTarget(rep)}
                      className="h-8 rounded-full border-0 bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="size-3.5" />
                      WhatsApp Share
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size="xs"
                      className="brand-gradient-btn h-8 rounded-full border-0 px-3.5 text-xs font-semibold text-white shadow-sm"
                    >
                      <Link href={`/orders/${rep.orderId}`}>
                        Upload Verification
                        <ArrowRight className="size-3.5" />
                      </Link>
                    </Button>
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <WhatsAppShareDialog
        open={Boolean(shareTarget)}
        onOpenChange={(open) => {
          if (!open) setShareTarget(null);
        }}
        report={shareTarget}
        patientMobile={shareTarget?.patientMobile ?? null}
      />
    </div>
  );
}
