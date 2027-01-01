import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { InventoryClient } from "@/components/modules/inventory/InventoryClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  listInventoryForClinic,
  listRecentStockAdjustments,
} from "@/lib/services/inventory-service";

async function InventoryLoader({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ lowStock?: string }>;
}) {
  const ctx = await requireClinicContext();
  const searchParams = await searchParamsPromise;

  const [items, adjustments] = await Promise.all([
    listInventoryForClinic(ctx.clinicId),
    listRecentStockAdjustments(ctx.clinicId),
  ]);

  return (
    <InventoryClient
      initialItems={items}
      initialAdjustments={adjustments}
      defaultLowStockOnly={searchParams.lowStock === "1"}
    />
  );
}

export default function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ lowStock?: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <InventoryLoader searchParamsPromise={searchParams} />
    </Suspense>
  );
}
