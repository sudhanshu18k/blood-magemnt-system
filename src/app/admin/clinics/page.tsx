import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { AdminClinicsClient } from "@/components/modules/admin/AdminClinicsClient";
import { requireSuperAdminOrRedirect } from "@/lib/auth/admin-guard";
import { listClinicsForAdmin } from "@/lib/services/admin-service";

async function AdminClinicsLoader() {
  await requireSuperAdminOrRedirect();
  const clinics = await listClinicsForAdmin();
  return <AdminClinicsClient initialClinics={clinics} />;
}

export default function AdminClinicsPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <AdminClinicsLoader />
    </Suspense>
  );
}
