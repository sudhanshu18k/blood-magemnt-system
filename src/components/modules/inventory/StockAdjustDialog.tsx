"use client";

import * as React from "react";
import { ArrowDownUp, Loader2 } from "lucide-react";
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
import type { InventoryItemDTO, StockAdjustmentDTO } from "@/types/domain";

export function StockAdjustDialog({
  open,
  onOpenChange,
  item,
  onAdjusted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItemDTO | null;
  onAdjusted: (result: {
    item: InventoryItemDTO;
    adjustment: StockAdjustmentDTO;
  }) => void;
}) {
  const [direction, setDirection] = React.useState<"add" | "deduct">("deduct");
  const [quantity, setQuantity] = React.useState("1");
  const [reason, setReason] = React.useState("Daily lab usage");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!item) return;

    const absQty = Number(quantity);
    if (!Number.isFinite(absQty) || absQty <= 0) {
      toast.error("Enter a positive adjustment quantity.");
      return;
    }
    if (!reason.trim() || reason.trim().length < 2) {
      toast.error("Please enter a brief reason for this adjustment.");
      return;
    }

    const delta = direction === "add" ? absQty : -absQty;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/inventory/${item.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delta, reason: reason.trim() }),
      });

      const data = (await res.json()) as {
        item?: InventoryItemDTO;
        adjustment?: StockAdjustmentDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.item || !data.adjustment) {
        toast.error(data.error?.message ?? "Could not adjust stock.");
        return;
      }

      toast.success(
        `${data.item.name} stock updated to ${data.item.availableQuantity} ${data.item.unit}.`
      );
      onOpenChange(false);
      onAdjusted({ item: data.item, adjustment: data.adjustment });
    } catch {
      toast.error("Network error while adjusting stock.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <ArrowDownUp className="size-5 text-[#D6336C]" />
            Adjust Stock — {item.name}
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Current available:{" "}
            <strong className="font-mono text-[#1F1F1F]">
              {item.availableQuantity} {item.unit}
            </strong>{" "}
            (Min: {item.minimumStockQuantity})
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setDirection("add");
                setReason("Restocked supply");
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                direction === "add"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                  : "border-[#6B7280]/20 bg-white text-[#6B7280]"
              }`}
            >
              + Add Stock
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection("deduct");
                setReason("Daily lab usage");
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                direction === "deduct"
                  ? "border-rose-500 bg-rose-50 text-rose-900"
                  : "border-[#6B7280]/20 bg-white text-[#6B7280]"
              }`}
            >
              - Deduct Stock
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-qty">Quantity ({item.unit})</Label>
            <Input
              id="adj-qty"
              type="number"
              step="any"
              min="0.001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="h-10 rounded-xl bg-white font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-reason">Reason</Label>
            <Input
              id="adj-reason"
              placeholder="e.g., Daily usage, New box opened, Damaged"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 rounded-xl bg-white text-xs"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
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
                  Updating...
                </>
              ) : (
                "Apply Adjustment"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
