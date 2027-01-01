"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Loader2,
  ReceiptIndianRupee,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { ResultEntryPanel } from "@/components/modules/orders/ResultEntryPanel";
import { DraftAndVerificationPanel } from "@/components/modules/reports/DraftAndVerificationPanel";
import { formatDisplayDate } from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import type { ReportDTO, SampleStatus, TestOrderDTO } from "@/types/domain";

const sampleStages: { value: SampleStatus; label: string }[] = [
  { value: "collected", label: "1. Collected" },
  { value: "processing", label: "2. Processing" },
  { value: "completed", label: "3. Completed" },
];

export function OrderWorkbenchClient({
  initialOrder,
  initialReports,
}: {
  initialOrder: TestOrderDTO;
  initialReports: ReportDTO[];
}) {
  const router = useRouter();
  const [order, setOrder] = React.useState(initialOrder);
  const [updatingKey, setUpdatingKey] = React.useState<string | null>(null);

  async function updateSampleStatus(params: {
    testItemId?: string;
    applyToAll?: boolean;
    sampleStatus: SampleStatus;
  }) {
    const key = params.applyToAll ? "ALL" : (params.testItemId ?? "");
    setUpdatingKey(key);
    try {
      const res = await fetch(`/api/orders/${order.id}/sample`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      const data = (await res.json()) as {
        order?: TestOrderDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.order) {
        toast.error(data.error?.message ?? "Could not update sample status.");
        return;
      }

      setOrder(data.order);
      toast.success("Sample status updated.");
      router.refresh();
    } catch {
      toast.error("Network error while updating sample status.");
    } finally {
      setUpdatingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1 text-sky-700 hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Test Orders
        </Link>
        <span>/</span>
        <span className="font-mono">{order.orderNumber}</span>
      </div>

      <PageHeader
        eyebrow={`Test Order · ${formatDisplayDate(order.orderDate)}`}
        title={order.orderNumber}
        description={`Patient: ${order.patientNameSnapshot} (${order.patientCodeSnapshot})`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-white/85 bg-white/80"
            >
              <Link href={`/patients/${order.patientId}`}>
                <User className="size-4 text-sky-700" />
                Patient Profile
              </Link>
            </Button>
            <Button
              asChild
              className="aqua-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
            >
              <Link
                href={`/billing?patientId=${order.patientId}&orderId=${order.id}&new=1`}
              >
                <ReceiptIndianRupee className="size-4" />
                Create Invoice
              </Link>
            </Button>
          </div>
        }
      />

      {/* Order Status Overview */}
      <div className="grid gap-4 sm:grid-cols-3">
        <GlassCard variant="subtle" padding="sm" className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            Overall Sample Status
          </p>
          <StatusPill status={order.overallSampleStatus} />
        </GlassCard>
        <GlassCard variant="subtle" padding="sm" className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Result Status</p>
          <StatusPill
            status={order.overallResultStatus}
            tone={order.overallResultStatus === "entered" ? "emerald" : "sky"}
          />
        </GlassCard>
        <GlassCard variant="subtle" padding="sm" className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            Verification Status
          </p>
          <StatusPill status={order.overallVerificationStatus} />
        </GlassCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Per-Test Sample Tracking */}
          <GlassCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-3">
              <div className="flex items-center gap-2.5">
                <FlaskConical className="size-5 text-sky-600" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Sample Tracking ({order.tests.length} Test
                    {order.tests.length > 1 ? "s" : ""})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Update each test independently through Collected → Processing
                    → Completed.
                  </p>
                </div>
              </div>

              {order.tests.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500">
                    Mark all:
                  </span>
                  {sampleStages.map((stage) => (
                    <Button
                      key={stage.value}
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={updatingKey !== null}
                      onClick={() =>
                        updateSampleStatus({
                          applyToAll: true,
                          sampleStatus: stage.value,
                        })
                      }
                      className="rounded-lg bg-white/80 text-[11px]"
                    >
                      {stage.label.split(". ")[1]}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              {order.tests.map((test) => {
                const isBusy =
                  updatingKey === test.testItemId || updatingKey === "ALL";
                return (
                  <div
                    key={test.testItemId}
                    className="space-y-3 rounded-2xl border border-white/85 bg-white/65 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {test.testName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Result: {test.resultStatus} · Verification:{" "}
                          {test.verificationStatus.replaceAll("_", " ")}
                        </p>
                      </div>
                      <StatusPill status={test.sampleStatus} />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {sampleStages.map((stage) => {
                        const isActive = test.sampleStatus === stage.value;
                        return (
                          <button
                            key={stage.value}
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              updateSampleStatus({
                                testItemId: test.testItemId,
                                sampleStatus: stage.value,
                              })
                            }
                            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                              isActive
                                ? "aqua-gradient-btn border-transparent text-white"
                                : "border-slate-200/80 bg-white/80 text-slate-700 hover:bg-sky-50"
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : isActive ? (
                              <CheckCircle2 className="size-3.5" />
                            ) : null}
                            {stage.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <ResultEntryPanel
            order={order}
            onOrderUpdated={(updated) => setOrder(updated)}
          />

          <DraftAndVerificationPanel
            order={order}
            reports={initialReports}
            onReportCreated={() => router.refresh()}
          />
        </div>

        {/* Order Metadata Sidebar */}
        <GlassCard className="h-fit space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Order Summary
          </h3>
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Patient</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                <Link
                  href={`/patients/${order.patientId}`}
                  className="text-sky-700 hover:underline"
                >
                  {order.patientNameSnapshot}
                </Link>{" "}
                <span className="font-mono text-slate-500">
                  ({order.patientCodeSnapshot})
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Mobile</dt>
              <dd className="mt-0.5 font-mono text-slate-800">
                {formatIndianMobile(order.patientMobileSnapshot)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Referring Doctor</dt>
              <dd className="mt-0.5 text-slate-800">
                {order.referringDoctor || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Order Date</dt>
              <dd className="mt-0.5 text-slate-800">
                {formatDisplayDate(order.orderDate)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Delivery Status</dt>
              <dd className="mt-0.5 capitalize text-slate-800">
                {order.deliveryStatus.replaceAll("_", " ")}
              </dd>
            </div>
            {order.notes ? (
              <div>
                <dt className="text-slate-500">Notes</dt>
                <dd className="mt-0.5 text-slate-700">{order.notes}</dd>
              </div>
            ) : null}
          </dl>
        </GlassCard>
      </div>
    </div>
  );
}
