"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  MessageCircle,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { WhatsAppShareDialog } from "@/components/modules/reports/WhatsAppShareDialog";
import type { ReportDTO } from "@/types/domain";

export function ReportsDirectoryClient({
  initialReports,
}: {
  initialReports: (ReportDTO & { patientMobile: string | null })[];
}) {
  const [search, setSearch] = React.useState("");
  const [shareTarget, setShareTarget] = React.useState<
    (ReportDTO & { patientMobile: string | null }) | null
  >(null);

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

  function renderReportRow(
    rep: ReportDTO & { patientMobile: string | null },
    isVerified: boolean
  ) {
    return (
      <GlassCard
        key={rep.id}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="space-y-1">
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
          <p className="text-sm font-medium text-[#1F1F1F]">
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
            <p className="text-xs text-[#6B7280]">
              Authorized by {rep.verification.reviewerName} (
              {rep.verification.reviewerQualification}) on{" "}
              {rep.verification.verifiedDate}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="xs" variant="outline" className="rounded-lg">
            <a
              href={`/api/reports/${rep.id}/download?disposition=inline`}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink className="size-3" />
              Preview
            </a>
          </Button>
          <Button asChild size="xs" variant="outline" className="rounded-lg">
            <a href={`/api/reports/${rep.id}/download`}>
              <Download className="size-3" />
              Download
            </a>
          </Button>
          {isVerified ? (
            <Button
              type="button"
              size="xs"
              onClick={() => setShareTarget(rep)}
              className="rounded-lg border-0 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <MessageCircle className="size-3" />
              WhatsApp Share
            </Button>
          ) : (
            <Button
              asChild
              size="xs"
              className="brand-gradient-btn rounded-lg border-0 text-white"
            >
              <Link href={`/orders/${rep.orderId}`}>Upload Verification</Link>
            </Button>
          )}
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Laboratory Reports"
        title="PDF Reports"
        description="Manage Draft PDFs awaiting external professional verification separately from signed Verified Reports ready for patient delivery."
      />

      <GlassCard padding="sm" className="flex items-center gap-3">
        <Search className="ml-2 size-4 shrink-0 text-[#6B7280]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by order number, patient name, or PDF filename..."
          className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
      </GlassCard>

      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList className="rounded-2xl border border-white/80 bg-white/65 p-1.5 backdrop-blur-xl">
          <TabsTrigger value="pending" className="rounded-xl">
            Pending Verification ({drafts.length})
          </TabsTrigger>
          <TabsTrigger value="verified" className="rounded-xl">
            Verified Reports ({verified.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-3">
          {drafts.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-6" />}
              title="No drafts pending verification"
              description="Enter results inside a Test Order and generate a Draft PDF for external pathologist review."
            />
          ) : (
            drafts.map((d) => renderReportRow(d, false))
          )}
        </TabsContent>

        <TabsContent value="verified" className="space-y-3">
          {verified.length === 0 ? (
            <EmptyState
              icon={<FileCheck2 className="size-6" />}
              title="No verified reports yet"
              description="Upload a signed Final PDF with reviewer details inside a Test Order to unlock patient sharing."
            />
          ) : (
            verified.map((v) => renderReportRow(v, true))
          )}
        </TabsContent>
      </Tabs>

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
