import { Suspense } from "react";
import Link from "next/link";
import { Archive, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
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

      <GlassCard className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
            <Archive className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F1F1F]">
              Complete Clinic Data Export
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Download all patients, appointments, orders, results, invoices,
              payments, inventory, and original PDFs in one ZIP archive.
            </p>
          </div>
        </div>
        <Button
          asChild
          className="brand-gradient-btn h-10 shrink-0 rounded-xl border-0 px-5 text-white"
        >
          <Link href="/settings/export">
            Export All Data
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </GlassCard>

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
