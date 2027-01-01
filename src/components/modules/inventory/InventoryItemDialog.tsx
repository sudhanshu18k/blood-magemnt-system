"use client";

import * as React from "react";
import { Loader2, PackagePlus } from "lucide-react";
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
import type { InventoryItemDTO } from "@/types/domain";

export function InventoryItemDialog({
  open,
  onOpenChange,
  editingItem = null,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem?: InventoryItemDTO | null;
  onSaved: (item: InventoryItemDTO, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(editingItem);
  const [name, setName] = React.useState(editingItem?.name ?? "");
  const [category, setCategory] = React.useState(
    editingItem?.category ?? "Reagents"
  );
  const [unit, setUnit] = React.useState(editingItem?.unit ?? "pcs");
  const [availableQuantity, setAvailableQuantity] = React.useState(
    editingItem ? String(editingItem.availableQuantity) : "0"
  );
  const [minimumStockQuantity, setMinimumStockQuantity] = React.useState(
    editingItem ? String(editingItem.minimumStockQuantity) : "5"
  );
  const [notes, setNotes] = React.useState(editingItem?.notes ?? "");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const minQty = Number(minimumStockQuantity);
    const availQty = Number(availableQuantity);

    if (!name.trim() || name.trim().length < 2) {
      toast.error("Item name must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(minQty) || minQty < 0) {
      toast.error("Minimum stock quantity must be 0 or greater.");
      return;
    }
    if (!isEdit && (!Number.isFinite(availQty) || availQty < 0)) {
      toast.error("Available quantity must be 0 or greater.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        isEdit ? `/api/inventory/${editingItem!.id}` : "/api/inventory",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEdit
              ? {
                  name: name.trim(),
                  category: category.trim(),
                  unit: unit.trim(),
                  minimumStockQuantity: minQty,
                  notes: notes.trim(),
                }
              : {
                  name: name.trim(),
                  category: category.trim(),
                  unit: unit.trim(),
                  availableQuantity: availQty,
                  minimumStockQuantity: minQty,
                  notes: notes.trim(),
                }
          ),
        }
      );

      const data = (await res.json()) as {
        item?: InventoryItemDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.item) {
        toast.error(data.error?.message ?? "Could not save inventory item.");
        return;
      }

      toast.success(
        isEdit ? `Updated ${data.item.name}.` : `Added ${data.item.name}.`
      );
      onOpenChange(false);
      onSaved(data.item, isEdit);
    } catch {
      toast.error("Network error while saving inventory item.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <PackagePlus className="size-5 text-[#D6336C]" />
            {isEdit ? "Edit Inventory Item" : "Add Inventory Item"}
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            {isEdit
              ? "Update item details and low-stock alert threshold. Use Adjust Stock for quantity changes."
              : "Track blood collection consumables and reagents with low-stock alerts."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="inv-item-name">Item Name</Label>
            <Input
              id="inv-item-name"
              placeholder="e.g., EDTA Vacutainer Tubes (2 mL)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 rounded-xl bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="inv-item-cat">Category</Label>
              <Input
                id="inv-item-cat"
                placeholder="e.g., Reagents, Tubes"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 rounded-xl bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-item-unit">Unit</Label>
              <Input
                id="inv-item-unit"
                placeholder="e.g., pcs, box, mL"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="h-10 rounded-xl bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!isEdit ? (
              <div className="space-y-1.5">
                <Label htmlFor="inv-item-qty">Opening Quantity</Label>
                <Input
                  id="inv-item-qty"
                  type="number"
                  step="any"
                  min="0"
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(e.target.value)}
                  className="h-10 rounded-xl bg-white font-mono"
                />
              </div>
            ) : null}
            <div className={`space-y-1.5 ${isEdit ? "col-span-2" : ""}`}>
              <Label htmlFor="inv-item-min">Minimum Stock Threshold</Label>
              <Input
                id="inv-item-min"
                type="number"
                step="any"
                min="0"
                value={minimumStockQuantity}
                onChange={(e) => setMinimumStockQuantity(e.target.value)}
                className="h-10 rounded-xl bg-white font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-item-notes">Notes (Optional)</Label>
            <Textarea
              id="inv-item-notes"
              rows={2}
              placeholder="Storage shelf or pack size notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-xl bg-white text-xs"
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
                  Saving...
                </>
              ) : isEdit ? (
                "Save Changes"
              ) : (
                "Add Item"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
