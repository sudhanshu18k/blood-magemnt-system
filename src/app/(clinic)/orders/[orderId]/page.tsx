import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { OrderWorkbenchClient } from "@/components/modules/orders/OrderWorkbenchClient";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { getTestOrderByIdForClinic } from "@/lib/services/order-service";
import { NotFoundError } from "@/lib/utils/errors";
import type { TestOrderDTO } from "@/types/domain";

async function OrderDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ orderId: string }>;
}) {
  const ctx = await requireClinicContext();
  const { orderId } = await paramsPromise;

  let order: TestOrderDTO | null = null;
  try {
    order = await getTestOrderByIdForClinic(ctx.clinicId, orderId);
  } catch (err) {
    if (!(err instanceof NotFoundError)) {
      throw err;
    }
  }

  if (!order) {
    notFound();
  }

  return <OrderWorkbenchClient key={order.updatedAtIso} initialOrder={order} />;
}

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-[32rem] animate-pulse" />}>
      <OrderDetailLoader paramsPromise={params} />
    </Suspense>
  );
}
