"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownUp,
  History,
  Package,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { InventoryItemDialog } from "@/components/modules/inventory/InventoryItemDialog";
import { StockAdjustDialog } from "@/components/modules/inventory/StockAdjustDialog";
import type { InventoryItemDTO, StockAdjustmentDTO } from "@/types/domain";

export function InventoryClient({
  initialItems,
  initialAdjustments,
  defaultLowStockOnly = false,
}: {
  initialItems: InventoryItemDTO[];
  initialAdjustments: StockAdjustmentDTO[];
  defaultLowStockOnly?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [adjustments, setAdjustments] = React.useState(initialAdjustments);
  const [search, setSearch] = React.useState("");
  const [lowStockOnly, setLowStockOnly] = React.useState(defaultLowStockOnly);
  const [itemDialogOpen, setItemDialogOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<InventoryItemDTO | null>(
    null
  );
  const [adjustingItem, setAdjustingItem] =
    React.useState<InventoryItemDTO | null>(null);

  const lowStockCount = React.useMemo(
    () => items.filter((i) => i.isLowStock).length,
    [items]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (lowStockOnly && !item.isLowStock) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, search, lowStockOnly]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinic Supplies"
        title="Basic Inventory"
        description="Track reagents, vacutainers, and consumables with minimum stock alerts and manual stock adjustments."
        actions={
          <Button
            onClick={() => {
              setEditingItem(null);
              setItemDialogOpen(true);
            }}
            className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
          >
            <Plus className="size-4" />
            Add Inventory Item
          </Button>
        }
      />

      {lowStockCount > 0 ? (
        <GlassCard
          variant="subtle"
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3 border-rose-200 bg-rose-50/80 text-xs text-rose-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-4 shrink-0 text-rose-600" />
            <span>
              <strong>Low-Stock Alert:</strong> {lowStockCount} item
              {lowStockCount > 1 ? "s are" : " is"} at or below minimum stock
              quantity.
            </span>
          </div>
          <Button
            type="button"
            size="xs"
            variant={lowStockOnly ? "default" : "outline"}
            onClick={() => setLowStockOnly((prev) => !prev)}
            className="rounded-lg"
          >
            {lowStockOnly ? "Showing Low Stock" : "Filter Low Stock"}
          </Button>
        </GlassCard>
      ) : null}

      <GlassCard
        padding="sm"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-1 items-center gap-2">
          <Search className="ml-2 size-4 shrink-0 text-[#6B7280]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by item name or category..."
            className="h-9 border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={!lowStockOnly ? "default" : "outline"}
            onClick={() => setLowStockOnly(false)}
            className="rounded-xl text-xs"
          >
            All ({items.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={lowStockOnly ? "destructive" : "outline"}
            onClick={() => setLowStockOnly(true)}
            className="rounded-xl text-xs"
          >
            Low Stock ({lowStockCount})
          </Button>
        </div>
      </GlassCard>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Package className="size-6" />}
          title={
            lowStockOnly
              ? "No low-stock items"
              : "No inventory items added yet"
          }
          description="Add reagents, vacutainer tubes, syringes, or gloves to monitor stock levels."
          action={
            !lowStockOnly ? (
              <Button
                onClick={() => {
                  setEditingItem(null);
                  setItemDialogOpen(true);
                }}
                className="brand-gradient-btn rounded-xl border-0 text-white"
              >
                <Plus className="size-4" />
                Add First Item
              </Button>
            ) : undefined
          }
        />
      ) : (
        <GlassCard padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-white/75 bg-white/45 hover:bg-white/45">
                  <TableHead className="pl-5">Item</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Minimum</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow
                    key={item.id}
                    className="border-white/65 hover:bg-white/55"
                  >
                    <TableCell className="pl-5">
                      <p className="font-semibold text-[#1F1F1F]">
                        {item.name}
                      </p>
                      {item.notes ? (
                        <p className="text-[11px] text-[#6B7280]">
                          {item.notes}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs text-[#6B7280]">
                      {item.category}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold tabular-nums text-[#1F1F1F]">
                      {item.availableQuantity} {item.unit}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-[#6B7280]">
                      {item.minimumStockQuantity} {item.unit}
                    </TableCell>
                    <TableCell>
                      <StatusPill
                        status={item.isLowStock ? "low_stock" : "active"}
                        label={item.isLowStock ? "Low Stock" : "In Stock"}
                        tone={item.isLowStock ? "rose" : "emerald"}
                      />
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => setAdjustingItem(item)}
                          className="brand-gradient-btn rounded-lg border-0 text-white"
                        >
                          <ArrowDownUp className="size-3" />
                          Adjust
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setEditingItem(item);
                            setItemDialogOpen(true);
                          }}
                          className="rounded-lg"
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </GlassCard>
      )}

      {adjustments.length > 0 ? (
        <GlassCard variant="subtle" className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1F1F]">
            <History className="size-4 text-[#D6336C]" />
            Recent Stock Adjustments
          </div>
          <div className="space-y-2">
            {adjustments.slice(0, 10).map((adj) => (
              <div
                key={adj.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/70 px-3.5 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#1F1F1F]">
                    {adj.itemNameSnapshot}
                  </span>{" "}
                  <span className="text-[#6B7280]">· {adj.reason}</span>
                </div>
                <div className="font-mono text-xs">
                  <span
                    className={
                      adj.delta >= 0
                        ? "font-semibold text-emerald-700"
                        : "font-semibold text-rose-700"
                    }
                  >
                    {adj.delta >= 0 ? `+${adj.delta}` : adj.delta}
                  </span>{" "}
                  <span className="text-[#6B7280]">
                    ({adj.previousQuantity} → {adj.newQuantity})
                  </span>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      ) : null}

      <InventoryItemDialog
        key={editingItem?.id ?? "new"}
        open={itemDialogOpen}
        onOpenChange={setItemDialogOpen}
        editingItem={editingItem}
        onSaved={(saved, isEdit) => {
          if (isEdit) {
            setItems((prev) =>
              prev.map((i) => (i.id === saved.id ? saved : i))
            );
          } else {
            setItems((prev) =>
              [saved, ...prev].sort((a, b) => a.name.localeCompare(b.name))
            );
          }
          router.refresh();
        }}
      />

      <StockAdjustDialog
        key={adjustingItem?.id ?? "none"}
        open={Boolean(adjustingItem)}
        onOpenChange={(open) => {
          if (!open) setAdjustingItem(null);
        }}
        item={adjustingItem}
        onAdjusted={({ item: updated, adjustment }) => {
          setItems((prev) =>
            prev.map((i) => (i.id === updated.id ? updated : i))
          );
          setAdjustments((prev) => [adjustment, ...prev]);
          router.refresh();
        }}
      />
    </div>
  );
}
