import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { OrdersListClient } from "@/components/modules/orders/OrdersListClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { listTestOrdersForClinic } from "@/lib/services/order-service";

async function OrdersListLoader() {
  const ctx = await requireClinicContext();
  const orders = await listTestOrdersForClinic(ctx.clinicId);
  return <OrdersListClient initialOrders={orders} />;
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <OrdersListLoader />
    </Suspense>
  );
}
