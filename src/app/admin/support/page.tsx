import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { AdminSupportClient } from "@/components/modules/admin/AdminSupportClient";
import { requireSuperAdminOrRedirect } from "@/lib/auth/admin-guard";
import { listSupportRequestsForAdmin } from "@/lib/services/admin-service";

async function AdminSupportLoader() {
  await requireSuperAdminOrRedirect();
  const requests = await listSupportRequestsForAdmin();
  return <AdminSupportClient initialRequests={requests} />;
}

export default function AdminSupportPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <AdminSupportLoader />
    </Suspense>
  );
}
