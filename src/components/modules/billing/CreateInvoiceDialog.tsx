"use client";

import * as React from "react";
import {
  FlaskConical,
  Loader2,
  Plus,
  ReceiptIndianRupee,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PatientSearchSelect } from "@/components/modules/patients/PatientSearchSelect";
import { formatInrFromPaise, rupeesToPaise } from "@/lib/utils/currency";
import { formatDisplayDate, getTodayIstDateString } from "@/lib/utils/date";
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

type InvoiceMode = "order" | "manual";

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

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
  const [mode, setMode] = React.useState<InvoiceMode>(
    linkedOrder ? "order" : "manual"
  );
  const [selectedPatient, setSelectedPatient] =
    React.useState<PatientDTO | null>(defaultPatient);
  const [patientOrders, setPatientOrders] = React.useState<TestOrderDTO[]>([]);
  const [selectedOrder, setSelectedOrder] = React.useState<TestOrderDTO | null>(
    linkedOrder
  );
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

  React.useEffect(() => {
    if (!open || mode !== "order" || !selectedPatient || linkedOrder) {
      return;
    }

    const controller = new AbortController();
    fetch(`/api/orders?patientId=${encodeURIComponent(selectedPatient.id)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { orders?: TestOrderDTO[] } | null) => {
        if (data?.orders) {
          setPatientOrders(data.orders);
        }
      })
      .catch(() => {
        // Ignore abort
      });

    return () => controller.abort();
  }, [open, mode, selectedPatient, linkedOrder]);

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
      setMode(linkedOrder ? "order" : "manual");
      setSelectedPatient(defaultPatient);
      setSelectedOrder(linkedOrder);
      setPatientOrders([]);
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

  function handleSelectPatient(patient: PatientDTO | null) {
    setSelectedPatient(patient);
    setSelectedOrder(null);
    setPatientOrders([]);
  }

  function handleSelectOrder(orderId: string) {
    const found = patientOrders.find((o) => o.id === orderId) ?? null;
    setSelectedOrder(found);
    if (found && found.tests.length > 0) {
      setLines(
        found.tests.map((t) => ({
          description: t.testName,
          amountRupees: "",
        }))
      );
    }
  }

  function handleSwitchMode(nextMode: InvoiceMode) {
    if (linkedOrder) return;
    setMode(nextMode);
    if (nextMode === "manual") {
      setSelectedOrder(null);
      setLines((prev) =>
        prev.length > 0
          ? prev
          : [{ description: "Blood Testing Charges", amountRupees: "" }]
      );
    }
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

    const effectiveOrderId =
      mode === "order" ? (selectedOrder?.id ?? linkedOrder?.id ?? null) : null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: selectedPatient.id,
          orderId: effectiveOrderId,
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
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] overflow-y-auto rounded-3xl border border-white/85 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:max-w-xl sm:p-7"
      >
        <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <ReceiptIndianRupee className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#1F1F1F]">
                Manual Billing
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B7280]">
                Generate a custom bill or pre-fill items from a test order.
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            aria-label="Close modal"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#6B0F2D]/10 bg-[#F8D7DD]/45 text-[#1F1F1F] transition hover:bg-[#F8D7DD]/80"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-5">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA] p-1">
            <button
              type="button"
              disabled={Boolean(linkedOrder)}
              onClick={() => handleSwitchMode("order")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                mode === "order"
                  ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                  : "text-[#6B7280] hover:text-[#1F1F1F]"
              }`}
            >
              <FlaskConical
                className={`size-3.5 ${
                  mode === "order" ? "text-[#D6336C]" : "text-[#6B7280]"
                }`}
              />
              From Test Order
            </button>
            <button
              type="button"
              disabled={Boolean(linkedOrder)}
              onClick={() => handleSwitchMode("manual")}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                mode === "manual"
                  ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                  : "text-[#6B7280] hover:text-[#1F1F1F]"
              }`}
            >
              <Plus
                className={`size-3.5 ${
                  mode === "manual" ? "text-[#D6336C]" : "text-[#6B7280]"
                }`}
              />
              Manual
            </button>
          </div>

          {/* Patient & Order / Date */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                Patient
              </Label>
              <PatientSearchSelect
                selectedPatient={selectedPatient}
                onSelect={handleSelectPatient}
                disabled={Boolean(linkedOrder)}
              />
            </div>

            {mode === "order" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="inv-order"
                    className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase"
                  >
                    Test Order
                  </Label>
                  {linkedOrder ? (
                    <div className="flex h-11 items-center rounded-xl border border-[#F8D7DD] bg-[#F8D7DD]/45 px-3.5 font-mono text-xs font-semibold text-[#6B0F2D]">
                      {linkedOrder.orderNumber}
                    </div>
                  ) : (
                    <select
                      id="inv-order"
                      disabled={!selectedPatient || patientOrders.length === 0}
                      value={selectedOrder?.id ?? ""}
                      onChange={(e) => handleSelectOrder(e.target.value)}
                      className="h-11 w-full rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3 text-xs font-medium text-[#1F1F1F] outline-none disabled:opacity-60"
                    >
                      <option value="">
                        {!selectedPatient
                          ? "Select patient first..."
                          : patientOrders.length === 0
                            ? "No orders found for patient"
                            : "Select an order..."}
                      </option>
                      {patientOrders.map((ord) => (
                        <option key={ord.id} value={ord.id}>
                          {ord.orderNumber} ({ord.tests.length} tests ·{" "}
                          {formatDisplayDate(ord.orderDate)})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="inv-date"
                    className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase"
                  >
                    Invoice Date
                  </Label>
                  <Input
                    id="inv-date"
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className={fieldInputClass}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label
                  htmlFor="inv-date"
                  className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase"
                >
                  Invoice Date
                </Label>
                <Input
                  id="inv-date"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className={fieldInputClass}
                />
              </div>
            )}
          </div>

          {/* Line Items */}
          <div className="space-y-2.5">
            <Label className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
              Line Items
            </Label>

            <div className="space-y-2">
              {lines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Test or service description"
                    value={line.description}
                    onChange={(e) =>
                      updateLine(idx, "description", e.target.value)
                    }
                    className="h-11 flex-1 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm"
                  />
                  <div className="relative w-32 shrink-0">
                    <span className="pointer-events-none absolute top-3 left-3 text-xs text-[#6B7280]">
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
                      className="h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 pl-6 text-right font-mono text-sm font-semibold"
                    />
                  </div>
                  {lines.length > 1 ? (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Remove item"
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="size-8 shrink-0 rounded-full text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  { description: "", amountRupees: "" },
                ])
              }
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#F8D7DD] bg-[#F8D7DD]/35 text-xs font-semibold text-[#6B0F2D] transition hover:bg-[#F8D7DD]/65"
            >
              <Plus className="size-3.5" />
              Add Another Service
            </button>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label
              htmlFor="inv-notes"
              className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase"
            >
              Notes (Optional)
            </Label>
            <Textarea
              id="inv-notes"
              rows={2}
              placeholder="Any internal notes for this invoice..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Summary Box + Prominent Final Amount Banner */}
          <div className="space-y-4 rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA]/80 p-4">
            <div className="space-y-1.5">
              <Label
                htmlFor="inv-discount"
                className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase"
              >
                Discount (₹)
              </Label>
              <Input
                id="inv-discount"
                type="text"
                inputMode="decimal"
                value={discountRupees}
                onChange={(e) => setDiscountRupees(e.target.value)}
                className="h-10 rounded-xl border border-[#6B0F2D]/15 bg-white font-mono text-sm"
              />
            </div>

            <div className="space-y-1.5 border-t border-[#6B0F2D]/10 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">
                  Subtotal ({lines.length}{" "}
                  {lines.length === 1 ? "item" : "items"})
                </span>
                <span className="font-mono font-semibold text-[#1F1F1F]">
                  {formatInrFromPaise(subtotalPaise)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280]">Discount</span>
                <span className="font-mono text-[#6B7280]">
                  - {formatInrFromPaise(discountPaise)}
                </span>
              </div>
            </div>

            <div className="brand-gradient-btn flex items-center justify-between rounded-2xl px-4 py-3.5 text-white shadow-md">
              <span className="text-sm font-semibold">Final Amount</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {formatInrFromPaise(netPaise)}
              </span>
            </div>
          </div>

          {/* Record Payment Received Today (Optional) */}
          <div className="space-y-3 rounded-2xl border border-[#6B0F2D]/10 bg-white/80 p-4">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F]">
                <Wallet className="size-4 text-emerald-600" />
                Record Payment Received Today (Optional)
              </span>
              <input
                type="checkbox"
                checked={recordInitialPayment}
                onChange={(e) => {
                  setRecordInitialPayment(e.target.checked);
                  if (e.target.checked && !payAmountRupees && netPaise > 0) {
                    setPayAmountRupees((netPaise / 100).toFixed(2));
                  }
                }}
                className="size-4 rounded accent-[#D6336C]"
              />
            </label>

            {recordInitialPayment ? (
              <div className="grid gap-3 border-t border-[#6B0F2D]/10 pt-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Amount Paid Today (₹)
                  </Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder={(netPaise / 100).toFixed(2)}
                    value={payAmountRupees}
                    onChange={(e) => setPayAmountRupees(e.target.value)}
                    className="h-10 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 font-mono text-sm font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                    Payment Method
                  </Label>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#6B0F2D]/10 bg-[#FDF8FA] p-1">
                    {(["cash", "upi"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPayMethod(m)}
                        className={`rounded-lg py-1.5 text-xs font-semibold uppercase transition ${
                          payMethod === m
                            ? "bg-white text-[#6B0F2D] shadow-xs ring-1 ring-[#F8D7DD]"
                            : "text-[#6B7280] hover:text-[#1F1F1F]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {payMethod === "upi" ? (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
                      UPI Ref / UTR Number (Optional)
                    </Label>
                    <Input
                      placeholder="e.g., UPI Ref Id / UTR"
                      value={upiReference}
                      onChange={(e) => setUpiReference(e.target.value)}
                      className="h-10 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 text-xs"
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#6B0F2D]/10 pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              className="h-10 rounded-full border-[#6B0F2D]/15 bg-[#F8D7DD]/35 px-5 text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/65"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="brand-gradient-btn h-10 rounded-full border-0 px-6 text-sm font-semibold text-white shadow-md"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Generating...
                </>
              ) : (
                "Generate Invoice"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
