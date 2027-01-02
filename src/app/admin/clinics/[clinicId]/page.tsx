import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GlassCard } from "@/components/glass/GlassCard";
import { AdminClinicDetailClient } from "@/components/modules/admin/AdminClinicDetailClient";
import { requireSuperAdminOrRedirect } from "@/lib/auth/admin-guard";
import { getClinicDetailsForAdmin } from "@/lib/services/admin-service";
import { NotFoundError } from "@/lib/utils/errors";

async function AdminClinicDetailLoader({
  paramsPromise,
}: {
  paramsPromise: Promise<{ clinicId: string }>;
}) {
  await requireSuperAdminOrRedirect();
  const { clinicId } = await paramsPromise;

  let detail;
  try {
    detail = await getClinicDetailsForAdmin(clinicId);
  } catch (err) {
    if (err instanceof NotFoundError) {
      notFound();
    }
    throw err;
  }

  return <AdminClinicDetailClient initialDetail={detail} />;
}

export default function AdminClinicDetailPage({
  params,
}: {
  params: Promise<{ clinicId: string }>;
}) {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <AdminClinicDetailLoader paramsPromise={params} />
    </Suspense>
  );
}
