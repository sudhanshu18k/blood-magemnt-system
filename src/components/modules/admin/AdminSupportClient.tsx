"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LifeBuoy, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import type { SupportRequestDTO } from "@/types/domain";

export function AdminSupportClient({
  initialRequests,
}: {
  initialRequests: SupportRequestDTO[];
}) {
  const router = useRouter();
  const [requests, setRequests] = React.useState(initialRequests);
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [editingReq, setEditingReq] = React.useState<SupportRequestDTO | null>(
    null
  );
  const [nextStatus, setNextStatus] = React.useState<
    "open" | "in_progress" | "resolved"
  >("in_progress");
  const [adminNotes, setAdminNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(() => {
    if (statusFilter === "all") return requests;
    return requests.filter((r) => r.status === statusFilter);
  }, [requests, statusFilter]);

  function openTriage(req: SupportRequestDTO) {
    setEditingReq(req);
    setNextStatus(req.status);
    setAdminNotes(req.adminNotes ?? "");
  }

  async function handleSaveTriage(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReq) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/support/${editingReq.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          adminNotes: adminNotes.trim(),
        }),
      });

      const data = (await res.json()) as {
        supportRequest?: SupportRequestDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.supportRequest) {
        toast.error(data.error?.message ?? "Could not update support ticket.");
        return;
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === data.supportRequest!.id ? data.supportRequest! : r
        )
      );
      toast.success("Support ticket updated.");
      setEditingReq(null);
      router.refresh();
    } catch {
      toast.error("Network error while updating support ticket.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Support Desk"
        title="Clinic Support Requests"
        description="Review and resolve technical, billing, activation, and verification support inquiries from clinic owners."
      />

      <GlassCard padding="sm" className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: `All (${requests.length})` },
          {
            key: "open",
            label: `Open (${requests.filter((r) => r.status === "open").length})`,
          },
          {
            key: "in_progress",
            label: `In Progress (${requests.filter((r) => r.status === "in_progress").length})`,
          },
          {
            key: "resolved",
            label: `Resolved (${requests.filter((r) => r.status === "resolved").length})`,
          },
        ].map((tab) => (
          <Button
            key={tab.key}
            type="button"
            size="sm"
            variant={statusFilter === tab.key ? "default" : "outline"}
            onClick={() => setStatusFilter(tab.key)}
            className={
              statusFilter === tab.key
                ? "brand-gradient-btn rounded-xl border-0 text-white"
                : "rounded-xl bg-white/80 text-[#1F1F1F]"
            }
          >
            {tab.label}
          </Button>
        ))}
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="size-6" />}
          title="No support tickets in this view"
          description="Support inquiries submitted by clinic owners appear here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <GlassCard key={req.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-[#1F1F1F]">
                      {req.subject}
                    </h2>
                    <StatusPill status={req.status} />
                    <span className="rounded-full bg-[#E8E6FA] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#6B0F2D]">
                      {req.category.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Clinic:{" "}
                    <Link
                      href={`/admin/clinics/${req.clinicId}`}
                      className="font-semibold text-[#6B0F2D] hover:underline"
                    >
                      {req.clinicNameSnapshot}
                    </Link>{" "}
                    · Submitted{" "}
                    {new Date(req.createdAtIso).toLocaleString("en-IN")}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openTriage(req)}
                  className="brand-gradient-btn rounded-xl border-0 text-white"
                >
                  Update Ticket
                </Button>
              </div>

              <p className="rounded-xl border border-white/80 bg-white/65 p-3 text-sm text-[#1F1F1F]">
                {req.message}
              </p>

              {req.adminNotes ? (
                <div className="rounded-xl border border-[#F8D7DD] bg-[#F8D7DD]/35 px-3 py-2 text-xs text-[#6B0F2D]">
                  <strong>Admin Notes:</strong> {req.adminNotes}
                </div>
              ) : null}
            </GlassCard>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(editingReq)}
        onOpenChange={(open) => {
          if (!open) setEditingReq(null);
        }}
      >
        <DialogContent className="rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-[#1F1F1F]">
              Update Support Request
            </DialogTitle>
            <DialogDescription className="text-[#6B7280]">
              {editingReq?.clinicNameSnapshot} — {editingReq?.subject}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveTriage} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ticket-status">Ticket Status</Label>
              <select
                id="ticket-status"
                value={nextStatus}
                onChange={(e) =>
                  setNextStatus(
                    e.target.value as "open" | "in_progress" | "resolved"
                  )
                }
                className="h-10 w-full rounded-xl border border-[#6B7280]/20 bg-white px-3 text-sm text-[#1F1F1F]"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ticket-notes">Administrator Resolution Notes</Label>
              <Textarea
                id="ticket-notes"
                rows={3}
                placeholder="Internal notes or resolution summary..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="rounded-xl bg-white text-xs"
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingReq(null)}
                className="rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="brand-gradient-btn rounded-xl border-0 text-white"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Update"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
