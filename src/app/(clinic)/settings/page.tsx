import { Suspense } from "react";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { ClinicProfileForm } from "@/components/modules/settings/ClinicProfileForm";
import { SupportRequestForm } from "@/components/modules/settings/SupportRequestForm";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import { toClinicSettingsDTO } from "@/lib/services/clinic-service";

async function SettingsContent() {
  const ctx = await requireClinicContext();
  const clinicDto = toClinicSettingsDTO(ctx.clinic);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Clinic Settings"
        description="Update your diagnostic clinic name, address, contact number, logo, or reach LabSync support."
      />
      <ClinicProfileForm initialClinic={clinicDto} />
      <SupportRequestForm />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<GlassCard className="h-96 animate-pulse" />}>
      <SettingsContent />
    </Suspense>
  );
}
