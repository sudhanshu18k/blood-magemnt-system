"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ImagePlus, Loader2, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import { StatusPill } from "@/components/glass/StatusPill";
import {
  clinicProfileInputSchema,
  type ClinicProfileInput,
} from "@/lib/validation/clinic";
import type { ClinicSettingsDTO } from "@/types/domain";

export function ClinicProfileForm({
  initialClinic,
}: {
  initialClinic: ClinicSettingsDTO;
}) {
  const router = useRouter();
  const [clinic, setClinic] = React.useState(initialClinic);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ClinicProfileInput>({
    resolver: zodResolver(clinicProfileInputSchema),
    defaultValues: {
      name: initialClinic.name,
      address: initialClinic.address ?? "",
      contactNumber: initialClinic.contactNumber ?? "",
    },
  });

  async function onSaveProfile(values: ClinicProfileInput) {
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        clinic?: ClinicSettingsDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.clinic) {
        toast.error(data.error?.message ?? "Could not save clinic settings.");
        return;
      }

      setClinic(data.clinic);
      toast.success("Clinic profile updated.");
      router.refresh();
    } catch {
      toast.error("Network error while updating clinic settings.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function onUploadLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("logo", file);

      const res = await fetch("/api/settings/logo", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        clinic?: ClinicSettingsDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.clinic) {
        toast.error(data.error?.message ?? "Could not upload clinic logo.");
        return;
      }

      setClinic(data.clinic);
      toast.success("Clinic logo updated.");
      router.refresh();
    } catch {
      toast.error("Network error while uploading clinic logo.");
    } finally {
      setUploadingLogo(false);
      event.target.value = "";
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <GlassCard className="lg:col-span-2">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <Building2 className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Clinic Profile
              </h2>
              <p className="text-xs text-[#6B7280]">
                Displayed on patient records, invoices, and report headers
              </p>
            </div>
          </div>
          <StatusPill status={clinic.status} />
        </div>

        <form onSubmit={handleSubmit(onSaveProfile)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="settings-name">Clinic Name</Label>
            <Input
              id="settings-name"
              className="h-11 rounded-xl border-white/80 bg-white/80"
              {...register("name")}
            />
            {errors.name ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="settings-contact">Contact Number (Optional)</Label>
            <Input
              id="settings-contact"
              type="tel"
              placeholder="e.g., 9876543210"
              className="h-11 rounded-xl border-white/80 bg-white/80"
              {...register("contactNumber")}
            />
            {errors.contactNumber ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.contactNumber.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="settings-address">Clinic Address (Optional)</Label>
            <Textarea
              id="settings-address"
              rows={3}
              placeholder="Add your clinic address for report headers and invoices"
              className="rounded-xl border-white/80 bg-white/80"
              {...register("address")}
            />
            {errors.address ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.address.message}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-[#6B7280]">
              Clinic ID:{" "}
              <span className="font-mono font-medium text-[#1F1F1F]">
                {clinic.id}
              </span>
            </p>
            <Button
              type="submit"
              disabled={savingProfile || !isDirty}
              className="brand-gradient-btn h-10 rounded-xl border-0 px-5 text-white"
            >
              {savingProfile ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </form>
      </GlassCard>

      <GlassCard className="flex flex-col justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#1F1F1F]">
            Clinic Logo
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            Stored securely in private cloud storage. PNG, JPEG, or WebP (max 2
            MB).
          </p>

          <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-white/85 bg-white/60 p-6">
            <div className="flex size-24 items-center justify-center overflow-hidden rounded-2xl border border-[#F8D7DD] bg-gradient-to-br from-[#F8D7DD]/70 to-[#E8E6FA]/80 text-[#6B0F2D] shadow-sm">
              {clinic.hasLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/settings/logo?v=${encodeURIComponent(clinic.logoVersion ?? "1")}`}
                  alt={`${clinic.name} logo`}
                  className="size-full object-cover"
                />
              ) : (
                <ImagePlus className="size-8" />
              )}
            </div>
            <p className="mt-3 text-xs font-medium text-[#6B7280]">
              {clinic.hasLogo ? "Logo uploaded" : "No logo uploaded yet"}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <Label
            htmlFor="logo-upload"
            className="brand-gradient-btn flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-white transition-opacity"
          >
            {uploadingLogo ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="size-4" />
                {clinic.hasLogo ? "Replace Logo" : "Upload Logo"}
              </>
            )}
          </Label>
          <input
            id="logo-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={uploadingLogo}
            onChange={onUploadLogo}
            className="sr-only"
          />
        </div>
      </GlassCard>
    </div>
  );
}
