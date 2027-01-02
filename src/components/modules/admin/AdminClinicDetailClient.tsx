"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  PauseCircle,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/glass/ConfirmDialog";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import type {
  AdminClinicDetailDTO,
  AdminClinicSummaryDTO,
  SubscriptionStatus,
} from "@/types/domain";

export function AdminClinicDetailClient({
  initialDetail,
}: {
  initialDetail: AdminClinicDetailDTO;
}) {
  const router = useRouter();
  const [clinic, setClinic] = React.useState(initialDetail);
  const [reason, setReason] = React.useState(initialDetail.statusReason ?? "");
  const [subscriptionStatus, setSubscriptionStatus] =
    React.useState<SubscriptionStatus>(initialDetail.subscriptionStatus);
  const [pendingAction, setPendingAction] = React.useState<
    "activate" | "suspend" | "deactivate" | null
  >(null);
  const [submitting, setSubmitting] = React.useState(false);

  async function applyLifecycleUpdate(params: {
    action?: "activate" | "suspend" | "deactivate";
    nextSubscription?: SubscriptionStatus;
  }) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/clinics/${clinic.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: params.action,
          reason: reason.trim(),
          subscriptionStatus: params.nextSubscription,
        }),
      });

      const data = (await res.json()) as {
        clinic?: AdminClinicSummaryDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.clinic) {
        toast.error(data.error?.message ?? "Could not update clinic.");
        return;
      }

      setClinic((prev) => ({
        ...prev,
        ...data.clinic!,
      }));
      toast.success(
        params.action
          ? `Clinic status updated to ${data.clinic.status}.`
          : `Subscription status saved (${data.clinic.subscriptionStatus.replaceAll("_", " ")}).`
      );
      router.refresh();
    } catch {
      toast.error("Network error while updating clinic status.");
    } finally {
      setSubmitting(false);
      setPendingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/admin/clinics"
          className="inline-flex items-center gap-1 text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Registered Clinics
        </Link>
        <span>/</span>
        <span className="font-mono">{clinic.id}</span>
      </div>

      <PageHeader
        eyebrow="Clinic Governance"
        title={clinic.name}
        description={`Owner: ${clinic.ownerName || "Owner"} (${clinic.ownerEmail || clinic.ownerClerkUserId})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={clinic.status} />
            <StatusPill status={clinic.subscriptionStatus} />
          </div>
        }
      />

      {/* Non-PHI Operational Volume Counters */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Patients</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F]">
            {clinic.counts.patients}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Appointments</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F]">
            {clinic.counts.appointments}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Test Orders</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F]">
            {clinic.counts.testOrders}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Invoices</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F]">
            {clinic.counts.invoices}
          </p>
        </GlassCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Lifecycle & Subscription Controls */}
        <div className="space-y-6 lg:col-span-2">
          <GlassCard className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/75 pb-3">
              <ShieldAlert className="size-5 text-[#D6336C]" />
              <div>
                <h2 className="text-base font-semibold text-[#1F1F1F]">
                  Account Lifecycle Controls
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Changes apply immediately on the clinic owner&apos;s next
                  request. Zero patient medical data is exposed here.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-status-reason" className="text-xs">
                Status Note / Reason (Shown on Clinic Status Gate if suspended
                or deactivated)
              </Label>
              <Textarea
                id="admin-status-reason"
                rows={2}
                placeholder="Optional administrative note or reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="rounded-xl bg-white/85 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                disabled={submitting || clinic.status === "active"}
                onClick={() => applyLifecycleUpdate({ action: "activate" })}
                className="h-10 rounded-xl border-0 bg-emerald-600 px-4 text-white hover:bg-emerald-700"
              >
                {submitting && pendingAction === null ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4" />
                )}
                Activate Clinic
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting || clinic.status === "suspended"}
                onClick={() => setPendingAction("suspend")}
                className="h-10 rounded-xl border-amber-300 bg-amber-50/80 text-amber-900 hover:bg-amber-100"
              >
                <PauseCircle className="size-4" />
                Suspend Clinic
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={submitting || clinic.status === "deactivated"}
                onClick={() => setPendingAction("deactivate")}
                className="h-10 rounded-xl"
              >
                <Ban className="size-4" />
                Deactivate Clinic
              </Button>
            </div>
          </GlassCard>

          <GlassCard className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/75 pb-3">
              <CreditCard className="size-5 text-[#6B0F2D]" />
              <div>
                <h2 className="text-base font-semibold text-[#1F1F1F]">
                  Subscription Status (MVP Placeholder)
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Automated subscription billing is postponed in MVP; track
                  clinic billing readiness here.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-52 flex-1 space-y-1.5">
                <Label htmlFor="admin-sub-status" className="text-xs">
                  Subscription State
                </Label>
                <select
                  id="admin-sub-status"
                  value={subscriptionStatus}
                  onChange={(e) =>
                    setSubscriptionStatus(e.target.value as SubscriptionStatus)
                  }
                  className="h-10 w-full rounded-xl border border-[#6B7280]/20 bg-white/85 px-3 text-xs font-medium text-[#1F1F1F]"
                >
                  <option value="not_configured">Not Configured (MVP)</option>
                  <option value="trial">Trial</option>
                  <option value="active">Active</option>
                  <option value="past_due">Past Due</option>
                </select>
              </div>
              <Button
                type="button"
                disabled={
                  submitting ||
                  subscriptionStatus === clinic.subscriptionStatus
                }
                onClick={() =>
                  applyLifecycleUpdate({
                    nextSubscription: subscriptionStatus,
                  })
                }
                className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
              >
                Save Subscription Status
              </Button>
            </div>
          </GlassCard>

          {/* Support Requests from this Clinic */}
          <GlassCard className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Clinic Support Tickets ({clinic.supportRequests.length})
              </h2>
              <Link
                href="/admin/support"
                className="text-xs font-semibold text-[#6B0F2D] hover:underline"
              >
                Manage All Tickets
              </Link>
            </div>
            {clinic.supportRequests.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No support requests submitted by this clinic.
              </p>
            ) : (
              <div className="space-y-2">
                {clinic.supportRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-white/80 bg-white/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1F1F1F]">
                        {req.subject}
                      </span>
                      <StatusPill status={req.status} />
                    </div>
                    <p className="mt-1 text-[#6B7280]">{req.message}</p>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>

        {/* Account Summary & Audit Trail */}
        <div className="space-y-6">
          <GlassCard className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/75 pb-2.5">
              <Building2 className="size-4 text-[#D6336C]" />
              <h3 className="text-sm font-semibold text-[#1F1F1F]">
                Account Metadata
              </h3>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="text-[#6B7280]">Clinic ID</dt>
                <dd className="font-mono font-semibold text-[#1F1F1F]">
                  {clinic.id}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Owner Clerk User ID</dt>
                <dd className="font-mono text-[#1F1F1F]">
                  {clinic.ownerClerkUserId}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Contact Phone</dt>
                <dd className="font-mono text-[#1F1F1F]">
                  {clinic.contactNumber || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Address</dt>
                <dd className="text-[#1F1F1F]">{clinic.address || "—"}</dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Registered On</dt>
                <dd className="text-[#1F1F1F]">
                  {new Date(clinic.createdAtIso).toLocaleString("en-IN")}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7280]">Last Status Update</dt>
                <dd className="text-[#1F1F1F]">
                  {new Date(clinic.statusUpdatedAtIso).toLocaleString("en-IN")}
                </dd>
              </div>
            </dl>
          </GlassCard>

          <GlassCard variant="subtle" className="space-y-3">
            <h3 className="text-sm font-semibold text-[#1F1F1F]">
              Clinic Activity Feed ({clinic.recentActivity.length})
            </h3>
            {clinic.recentActivity.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No platform activity logged yet.
              </p>
            ) : (
              <div className="space-y-2">
                {clinic.recentActivity.slice(0, 10).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-[11px]"
                  >
                    <p className="font-mono font-semibold text-[#6B0F2D]">
                      {log.action}
                    </p>
                    <p className="text-[#6B7280]">
                      {new Date(log.createdAtIso).toLocaleString("en-IN")} · by{" "}
                      {log.actorType.replaceAll("_", " ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        destructive
        loading={submitting}
        title={
          pendingAction === "deactivate"
            ? `Deactivate ${clinic.name}?`
            : `Suspend ${clinic.name}?`
        }
        description={
          pendingAction === "deactivate"
            ? "Deactivating this clinic immediately blocks the clinic owner from accessing operations and disables patient report share links until reactivated."
            : "Suspending this clinic immediately pauses access to daily clinic operations until reactivated by a Super Admin."
        }
        confirmLabel={
          pendingAction === "deactivate"
            ? "Deactivate Clinic"
            : "Suspend Clinic"
        }
        onConfirm={async () => {
          if (pendingAction) {
            await applyLifecycleUpdate({ action: pendingAction });
          }
        }}
      />
    </div>
  );
}
