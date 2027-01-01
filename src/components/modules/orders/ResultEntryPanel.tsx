"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ClipboardEdit,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/glass/ConfirmDialog";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import type { OrderTestItemDTO, TestOrderDTO } from "@/types/domain";

interface EditableParamRow {
  parameterId?: string;
  parameterName: string;
  resultValue: string;
  unit: string;
  referenceRange: string;
  comment: string;
}

function toInitialRows(test: OrderTestItemDTO): EditableParamRow[] {
  if (test.parameters.length > 0) {
    return test.parameters.map((p) => ({
      parameterId: p.parameterId,
      parameterName: p.parameterName,
      resultValue: p.resultValue,
      unit: p.unit,
      referenceRange: p.referenceRange,
      comment: p.comment ?? "",
    }));
  }
  return [
    {
      parameterName: "",
      resultValue: "",
      unit: "",
      referenceRange: "",
      comment: "",
    },
  ];
}

function SingleTestResultEditor({
  orderId,
  test,
  requiresReverificationConfirm,
  onSaved,
}: {
  orderId: string;
  test: OrderTestItemDTO;
  requiresReverificationConfirm: boolean;
  onSaved: (order: TestOrderDTO, invalidated: boolean) => void;
}) {
  const [rows, setRows] = React.useState<EditableParamRow[]>(() =>
    toInitialRows(test)
  );
  const [testComment, setTestComment] = React.useState(test.testComment ?? "");
  const [saving, setSaving] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  function updateRow(idx: number, field: keyof EditableParamRow, value: string) {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  }

  function addRow() {
    setRows((prev) => [
      ...prev,
      {
        parameterName: "",
        resultValue: "",
        unit: "",
        referenceRange: "",
        comment: "",
      },
    ]);
  }

  function removeRow(idx: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  async function executeSave() {
    const cleanedRows = rows.map((r) => ({
      ...(r.parameterId ? { parameterId: r.parameterId } : {}),
      parameterName: r.parameterName.trim(),
      resultValue: r.resultValue.trim(),
      unit: r.unit.trim(),
      referenceRange: r.referenceRange.trim(),
      comment: r.comment.trim(),
    }));

    const hasEmptyRequired = cleanedRows.some(
      (r) => !r.parameterName || !r.resultValue
    );
    if (hasEmptyRequired) {
      toast.error(
        "Each parameter row requires a Parameter Name and Result Value."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/results`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testItemId: test.testItemId,
          parameters: cleanedRows,
          testComment: testComment.trim(),
        }),
      });

      const data = (await res.json()) as {
        order?: TestOrderDTO;
        invalidatedPriorVerification?: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !data.order) {
        toast.error(data.error?.message ?? "Could not save test results.");
        return;
      }

      toast.success(
        data.invalidatedPriorVerification
          ? "Results updated. Prior verification invalidated — generate a new Draft PDF for renewed verification."
          : `Saved results for ${test.testName}.`
      );
      onSaved(data.order, Boolean(data.invalidatedPriorVerification));
    } catch {
      toast.error("Network error while saving test results.");
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  }

  function handleSaveClick(e: React.FormEvent) {
    e.preventDefault();
    if (requiresReverificationConfirm) {
      setConfirmOpen(true);
      return;
    }
    void executeSave();
  }

  return (
    <form
      onSubmit={handleSaveClick}
      className="space-y-4 rounded-2xl border border-white/85 bg-white/65 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#1F1F1F]">
            {test.testName}
          </h3>
          <p className="text-[11px] text-[#6B7280]">
            Enter raw laboratory measurements only. LabSync does not provide
            automated medical diagnoses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill
            status={test.resultStatus}
            tone={test.resultStatus === "entered" ? "emerald" : "lavender"}
          />
          <StatusPill status={test.verificationStatus} />
        </div>
      </div>

      <div className="space-y-2.5">
        {rows.map((row, idx) => (
          <div
            key={`${test.testItemId}-row-${idx}`}
            className="grid gap-2 rounded-xl border border-[#6B7280]/15 bg-white/85 p-3 sm:grid-cols-12"
          >
            <div className="space-y-1 sm:col-span-3">
              <Label className="text-[11px] text-[#6B7280]">Parameter</Label>
              <Input
                placeholder="e.g., Hemoglobin"
                value={row.parameterName}
                onChange={(e) => updateRow(idx, "parameterName", e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px] text-[#6B7280]">Result Value</Label>
              <Input
                placeholder="e.g., 13.8"
                value={row.resultValue}
                onChange={(e) => updateRow(idx, "resultValue", e.target.value)}
                className="h-9 rounded-lg font-mono text-xs font-semibold"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px] text-[#6B7280]">Unit</Label>
              <Input
                placeholder="e.g., g/dL"
                value={row.unit}
                onChange={(e) => updateRow(idx, "unit", e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px] text-[#6B7280]">
                Reference Range
              </Label>
              <Input
                placeholder="e.g., 13.0 - 17.0"
                value={row.referenceRange}
                onChange={(e) =>
                  updateRow(idx, "referenceRange", e.target.value)
                }
                className="h-9 rounded-lg text-xs"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-[11px] text-[#6B7280]">
                Comment (Opt.)
              </Label>
              <Input
                placeholder="Optional note"
                value={row.comment}
                onChange={(e) => updateRow(idx, "comment", e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
            <div className="flex items-end justify-end sm:col-span-1">
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                disabled={rows.length <= 1}
                aria-label="Remove parameter row"
                onClick={() => removeRow(idx)}
                className="text-rose-600 hover:bg-rose-50 disabled:opacity-30"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-[#6B7280]">
            Test Notes / Remarks (Optional)
          </Label>
          <Textarea
            rows={2}
            placeholder="Optional remarks for the reviewing pathologist"
            value={testComment}
            onChange={(e) => setTestComment(e.target.value)}
            className="rounded-xl bg-white/85 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addRow}
            className="rounded-xl border-[#D6336C]/25 bg-white/85 text-[#6B0F2D] hover:bg-[#F8D7DD]/40"
          >
            <Plus className="size-3.5" />
            Add Parameter
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={saving}
            className="brand-gradient-btn rounded-xl border-0 px-4 text-white"
          >
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="size-3.5" />
                Save Results
              </>
            )}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        destructive
        loading={saving}
        title="Invalidate prior report & verification?"
        description="This order already has a generated draft or verified report. Saving edited results will reset verification status to Re-verification Required, supersede prior reports, and revoke any active patient WhatsApp share links."
        confirmLabel="Save & Require Re-verification"
        onConfirm={executeSave}
      />
    </form>
  );
}

export function ResultEntryPanel({
  order,
  onOrderUpdated,
}: {
  order: TestOrderDTO;
  onOrderUpdated: (updated: TestOrderDTO) => void;
}) {
  const router = useRouter();
  const requiresReverificationConfirm =
    order.overallVerificationStatus === "pending_verification" ||
    order.overallVerificationStatus === "verified" ||
    order.overallVerificationStatus === "reverification_required" ||
    Boolean(order.latestDraftReportId) ||
    Boolean(order.activeVerifiedReportId);

  return (
    <GlassCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/75 pb-3">
        <div className="flex items-center gap-2.5">
          <ClipboardEdit className="size-5 text-[#D6336C]" />
          <div>
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              Manual Test Result Entry
            </h2>
            <p className="text-xs text-[#6B7280]">
              Enter parameter values for each blood test before generating a
              Draft PDF for external review.
            </p>
          </div>
        </div>
        <span className="font-mono text-[11px] text-[#6B7280]">
          Revision #{order.resultRevision}
        </span>
      </div>

      {order.overallVerificationStatus === "reverification_required" ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/85 px-3.5 py-2.5 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <span>
            <strong>Renewed Verification Required:</strong> Results were
            updated after an earlier report. Generate a new Draft PDF and obtain
            fresh external professional verification before sharing.
          </span>
        </div>
      ) : null}

      <div className="space-y-4">
        {order.tests.map((test) => (
          <SingleTestResultEditor
            key={`${test.testItemId}-${order.resultRevision}`}
            orderId={order.id}
            test={test}
            requiresReverificationConfirm={requiresReverificationConfirm}
            onSaved={(updated) => {
              onOrderUpdated(updated);
              router.refresh();
            }}
          />
        ))}
      </div>
    </GlassCard>
  );
}
