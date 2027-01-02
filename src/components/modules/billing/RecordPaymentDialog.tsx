"use client";

import * as React from "react";
import { Loader2, Wallet, X } from "lucide-react";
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
import { formatInrFromPaise, rupeesToPaise } from "@/lib/utils/currency";
import { getTodayIstDateString } from "@/lib/utils/date";
import type { InvoiceDTO, PaymentDTO, PaymentMethod } from "@/types/domain";

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoice,
  onRecorded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: InvoiceDTO | null;
  onRecorded: (result: { invoice: InvoiceDTO; payment: PaymentDTO }) => void;
}) {
  const [amountRupees, setAmountRupees] = React.useState(
    invoice ? (invoice.balanceDuePaise / 100).toFixed(2) : ""
  );
  const [method, setMethod] = React.useState<PaymentMethod>("cash");
  const [upiReference, setUpiReference] = React.useState("");
  const [paymentDate, setPaymentDate] = React.useState(getTodayIstDateString);
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setMethod("cash");
      setUpiReference("");
      setNotes("");
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;

    let amountPaise = 0;
    try {
      amountPaise = rupeesToPaise(amountRupees);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid amount.");
      return;
    }

    if (amountPaise <= 0) {
      toast.error("Payment amount must be greater than ₹0.00.");
      return;
    }
    if (amountPaise > invoice.balanceDuePaise) {
      toast.error(
        `Amount cannot exceed remaining balance (${formatInrFromPaise(invoice.balanceDuePaise)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/billing/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice.id,
          amountPaise,
          method,
          upiReference: method === "upi" ? upiReference.trim() : "",
          paymentDate,
          notes: notes.trim(),
        }),
      });

      const data = (await res.json()) as {
        invoice?: InvoiceDTO;
        payment?: PaymentDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.invoice || !data.payment) {
        toast.error(data.error?.message ?? "Could not record payment.");
        return;
      }

      toast.success(
        `Receipt ${data.payment.receiptNumber} recorded (${formatInrFromPaise(data.payment.amountPaise)}).`
      );
      handleOpenChange(false);
      onRecorded({ invoice: data.invoice, payment: data.payment });
    } catch {
      toast.error("Network error while recording payment.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!invoice) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto rounded-3xl border border-white/85 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:max-w-md sm:p-7"
      >
        <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100/85 text-emerald-700">
              <Wallet className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#1F1F1F]">
                Record Payment
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B7280]">
                Invoice{" "}
                <span className="font-mono font-semibold text-[#6B0F2D]">
                  {invoice.invoiceNumber}
                </span>{" "}
                · Balance due:{" "}
                <span className="font-mono font-semibold text-[#D6336C]">
                  {formatInrFromPaise(invoice.balanceDuePaise)}
                </span>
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

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <div className="space-y-1.5">
            <Label
              htmlFor="pay-amount"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Payment Amount (₹)
            </Label>
            <Input
              id="pay-amount"
              type="text"
              inputMode="decimal"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className={`${fieldInputClass} font-mono font-semibold`}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#1F1F1F]">
              Payment Method
            </Label>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA] p-1">
              <button
                type="button"
                onClick={() => setMethod("cash")}
                className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  method === "cash"
                    ? "bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-200"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                Cash
              </button>
              <button
                type="button"
                onClick={() => setMethod("upi")}
                className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  method === "upi"
                    ? "bg-white text-[#6B0F2D] shadow-sm ring-1 ring-[#F8D7DD]"
                    : "text-[#6B7280] hover:text-[#1F1F1F]"
                }`}
              >
                UPI
              </button>
            </div>
          </div>

          {method === "upi" ? (
            <div className="space-y-1.5">
              <Label
                htmlFor="pay-upi-ref"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                UPI Reference / UTR (Optional)
              </Label>
              <Input
                id="pay-upi-ref"
                placeholder="e.g., 402918293841"
                value={upiReference}
                onChange={(e) => setUpiReference(e.target.value)}
                className={fieldInputClass}
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label
              htmlFor="pay-date"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Payment Date
            </Label>
            <Input
              id="pay-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={fieldInputClass}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="pay-notes"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Notes (Optional)
            </Label>
            <Textarea
              id="pay-notes"
              rows={2}
              placeholder="Optional payment note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm"
            />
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
              className="h-10 rounded-full border-0 bg-emerald-600 px-6 text-sm font-semibold text-white shadow-md hover:bg-emerald-700"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Recording...
                </>
              ) : (
                "Record Payment"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
