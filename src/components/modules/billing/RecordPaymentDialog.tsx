"use client";

import * as React from "react";
import { Loader2, Wallet } from "lucide-react";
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
import { formatInrFromPaise, rupeesToPaise } from "@/lib/utils/currency";
import { getTodayIstDateString } from "@/lib/utils/date";
import type { InvoiceDTO, PaymentDTO, PaymentMethod } from "@/types/domain";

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
      <DialogContent className="rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <Wallet className="size-5 text-emerald-600" />
            Record Payment
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Invoice <span className="font-mono font-semibold">{invoice.invoiceNumber}</span>{" "}
            · Balance due:{" "}
            <span className="font-mono font-semibold text-[#D6336C]">
              {formatInrFromPaise(invoice.balanceDuePaise)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pay-amount">Payment Amount (₹)</Label>
            <Input
              id="pay-amount"
              type="text"
              inputMode="decimal"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              className="h-10 rounded-xl bg-white font-mono text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMethod("cash")}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                method === "cash"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                  : "border-[#6B7280]/20 bg-white text-[#6B7280]"
              }`}
            >
              Cash
            </button>
            <button
              type="button"
              onClick={() => setMethod("upi")}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                method === "upi"
                  ? "border-[#6B0F2D] bg-[#F8D7DD]/65 text-[#6B0F2D]"
                  : "border-[#6B7280]/20 bg-white text-[#6B7280]"
              }`}
            >
              UPI
            </button>
          </div>

          {method === "upi" ? (
            <div className="space-y-1.5">
              <Label htmlFor="pay-upi-ref">UPI Reference / UTR (Optional)</Label>
              <Input
                id="pay-upi-ref"
                placeholder="e.g., 402918293841"
                value={upiReference}
                onChange={(e) => setUpiReference(e.target.value)}
                className="h-10 rounded-xl bg-white text-xs"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="pay-date">Payment Date</Label>
            <Input
              id="pay-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="h-10 rounded-xl bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Notes (Optional)</Label>
            <Textarea
              id="pay-notes"
              rows={2}
              placeholder="Optional payment note"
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
              className="h-10 rounded-xl border-0 bg-emerald-600 px-5 text-white hover:bg-emerald-700"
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
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
