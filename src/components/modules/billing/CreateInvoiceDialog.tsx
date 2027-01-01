"use client";

import * as React from "react";
import { Loader2, Plus, ReceiptIndianRupee, Trash2 } from "lucide-react";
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
import { PatientSearchSelect } from "@/components/modules/patients/PatientSearchSelect";
import { formatInrFromPaise, rupeesToPaise } from "@/lib/utils/currency";
import { getTodayIstDateString } from "@/lib/utils/date";
import type {
  InvoiceDTO,
  PatientDTO,
  PaymentMethod,
  TestOrderDTO,
} from "@/types/domain";

interface EditableLine {
  description: string;
  amountRupees: string;
}

export function CreateInvoiceDialog({
  open,
  onOpenChange,
  defaultPatient = null,
  linkedOrder = null,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPatient?: PatientDTO | null;
  linkedOrder?: TestOrderDTO | null;
  onCreated: (invoice: InvoiceDTO) => void;
}) {
  const [selectedPatient, setSelectedPatient] =
    React.useState<PatientDTO | null>(defaultPatient);
  const [invoiceDate, setInvoiceDate] = React.useState(getTodayIstDateString);
  const [lines, setLines] = React.useState<EditableLine[]>(() =>
    linkedOrder && linkedOrder.tests.length > 0
      ? linkedOrder.tests.map((t) => ({
          description: t.testName,
          amountRupees: "",
        }))
      : [{ description: "Blood Testing Charges", amountRupees: "" }]
  );
  const [discountRupees, setDiscountRupees] = React.useState("0");
  const [notes, setNotes] = React.useState("");
  const [recordInitialPayment, setRecordInitialPayment] = React.useState(false);
  const [payAmountRupees, setPayAmountRupees] = React.useState("");
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>("cash");
  const [upiReference, setUpiReference] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const { subtotalPaise, discountPaise, netPaise, parseError } =
    React.useMemo(() => {
      try {
        let sub = 0;
        for (const line of lines) {
          const raw = line.amountRupees.trim();
          sub += raw ? rupeesToPaise(raw) : 0;
        }
        const disc = discountRupees.trim()
          ? rupeesToPaise(discountRupees.trim())
          : 0;
        return {
          subtotalPaise: sub,
          discountPaise: disc,
          netPaise: Math.max(0, sub - disc),
          parseError: null as string | null,
        };
      } catch (err) {
        return {
          subtotalPaise: 0,
          discountPaise: 0,
          netPaise: 0,
          parseError:
            err instanceof Error ? err.message : "Enter valid ₹ amounts.",
        };
      }
    }, [lines, discountRupees]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setSelectedPatient(defaultPatient);
      setInvoiceDate(getTodayIstDateString());
      setLines(
        linkedOrder && linkedOrder.tests.length > 0
          ? linkedOrder.tests.map((t) => ({
              description: t.testName,
              amountRupees: "",
            }))
          : [{ description: "Blood Testing Charges", amountRupees: "" }]
      );
      setDiscountRupees("0");
      setNotes("");
      setRecordInitialPayment(false);
      setPayAmountRupees("");
      setPayMethod("cash");
      setUpiReference("");
    }
    onOpenChange(nextOpen);
  }

  function updateLine(idx: number, field: keyof EditableLine, val: string) {
    setLines((prev) =>
      prev.map((l, i) => (i === idx ? { ...l, [field]: val } : l))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatient) {
      toast.error("Please select a patient.");
      return;
    }
    if (parseError) {
      toast.error(parseError);
      return;
    }

    let lineItems: { description: string; amountPaise: number }[];
    try {
      lineItems = lines.map((l) => ({
        description: l.description.trim(),
        amountPaise: l.amountRupees.trim()
          ? rupeesToPaise(l.amountRupees.trim())
          : 0,
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid line amount.");
      return;
    }

    if (lineItems.some((l) => !l.description)) {
      toast.error("Every line item requires a description.");
      return;
    }
    if (subtotalPaise <= 0) {
      toast.error("Invoice total must be greater than ₹0.00.");
      return;
    }
    if (discountPaise > subtotalPaise) {
      toast.error("Discount cannot exceed subtotal.");
      return;
    }

    let initialPayment: {
      amountPaise: number;
      method: PaymentMethod;
      upiReference?: string;
    } | null = null;

    if (recordInitialPayment) {
      const rawPay = payAmountRupees.trim();
      let payPaise = 0;
      try {
        payPaise = rawPay ? rupeesToPaise(rawPay) : netPaise;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Invalid payment amount."
        );
        return;
      }
      if (payPaise <= 0 || payPaise > netPaise) {
        toast.error(
          "Initial payment must be greater than ₹0 and at most the net payable amount."
        );
        return;
      }
      initialPayment = {
        amountPaise: payPaise,
        method: payMethod,
        upiReference: payMethod === "upi" ? upiReference.trim() : "",
      };
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          orderId: linkedOrder?.id ?? null,
          invoiceDate,
          lineItems,
          discountPaise,
          notes,
          initialPayment,
        }),
      });

      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.invoice) {
        toast.error(data.error?.message ?? "Could not create invoice.");
        return;
      }

      toast.success(`Invoice ${data.invoice.invoiceNumber} created.`);
      handleOpenChange(false);
      onCreated(data.invoice);
    } catch {
      toast.error("Network error while creating invoice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <ReceiptIndianRupee className="size-5 text-[#D6336C]" />
            Create Manual Invoice
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Enter custom line items or a single total in ₹. All amounts are
            stored safely as exact integer paise.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Patient</Label>
            <PatientSearchSelect
              selectedPatient={selectedPatient}
              onSelect={setSelectedPatient}
              disabled={Boolean(linkedOrder)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inv-date">Invoice Date</Label>
              <Input
                id="inv-date"
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="h-10 rounded-xl bg-white"
              />
            </div>
            {linkedOrder ? (
              <div className="space-y-1.5">
                <Label>Linked Order</Label>
                <div className="flex h-10 items-center rounded-xl border border-[#F8D7DD] bg-[#F8D7DD]/45 px-3 font-mono text-xs font-semibold text-[#6B0F2D]">
                  {linkedOrder.orderNumber}
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Billable Items</Label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { description: "", amountRupees: "" },
                  ])
                }
                className="rounded-lg"
              >
                <Plus className="size-3.5" />
                Add Item
              </Button>
            </div>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Test or service description"
                    value={line.description}
                    onChange={(e) =>
                      updateLine(idx, "description", e.target.value)
                    }
                    className="h-9 flex-1 rounded-xl bg-white text-xs"
                  />
                  <div className="relative w-32">
                    <span className="pointer-events-none absolute top-2 left-2.5 text-xs text-[#6B7280]">
                      ₹
                    </span>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={line.amountRupees}
                      onChange={(e) =>
                        updateLine(idx, "amountRupees", e.target.value)
                      }
                      className="h-9 rounded-xl bg-white pl-6 text-right font-mono text-xs"
                    />
                  </div>
                  {lines.length > 1 ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-rose-600"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-[#6B7280]/15 bg-[#E8E6FA]/35 p-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inv-discount" className="text-xs">
                Discount (₹)
              </Label>
              <Input
                id="inv-discount"
                type="text"
                inputMode="decimal"
                value={discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
                className="h-9 rounded-lg bg-white font-mono text-xs"
              />
            </div>

            <div className="space-y-1 text-right text-xs">
              <p className="text-[#6B7280]">
                Subtotal:{" "}
                <span className="font-mono font-semibold text-[#1F1F1F]">
                  {formatInrFromPaise(subtotalPaise)}
                </span>
              </p>
              <p className="text-[#6B7280]">
                Discount:{" "}
                <span className="font-mono text-[#6B7280]">
                  - {formatInrFromPaise(discountPaise)}
                </span>
              </p>
              <p className="text-sm font-bold text-[#6B0F2D]">
                Net Payable:{" "}
                <span className="font-mono">
                  {formatInrFromPaise(netPaise)}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-emerald-200/80 bg-emerald-50/55 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-emerald-950">
              <input
                type="checkbox"
                checked={recordInitialPayment}
                onChange={(e) => {
                  setRecordInitialPayment(e.target.checked);
                  if (e.target.checked && !payAmountRupees && netPaise > 0) {
                    setPayAmountRupees((netPaise / 100).toFixed(2));
                  }
                }}
                className="size-3.5 accent-emerald-600"
              />
              Record payment right now (full or partial)
            </label>

            {recordInitialPayment ? (
              <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Amount (₹)</Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder={(netPaise / 100).toFixed(2)}
                    value={payAmountRupees}
                    onChange={(e) => setPayAmountRupees(e.target.value)}
                    className="h-9 rounded-lg bg-white font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Method</Label>
                  <select
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="h-9 w-full rounded-lg border border-[#6B7280]/20 bg-white px-2 text-xs text-[#1F1F1F]"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                  </select>
                </div>
                {payMethod === "upi" ? (
                  <div className="space-y-1">
                    <Label className="text-[11px]">UPI Ref (Opt.)</Label>
                    <Input
                      placeholder="UTR / Ref #"
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                      className="h-9 rounded-lg bg-white text-xs"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-notes" className="text-xs">
              Notes (Optional)
            </Label>
            <Textarea
              id="inv-notes"
              rows={2}
              placeholder="Optional billing remarks"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl bg-white text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Invoice"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
