"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, ImagePlus, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import {
  clinicProfileInputSchema,
  type ClinicProfileInput,
} from "@/lib/validation/clinic";

export function OnboardingForm() {
  const router = useRouter();
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = React.useState<string | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ClinicProfileInput>({
    resolver: zodResolver(clinicProfileInputSchema),
    defaultValues: {
      name: "",
      address: "",
      contactNumber: "",
    },
  });

  React.useEffect(() => {
    return () => {
      if (logoPreviewUrl) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  function handleLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setLogoFile(null);
      setLogoPreviewUrl(null);
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("Clinic logo must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Please select a PNG, JPEG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (logoPreviewUrl) {
      URL.revokeObjectURL(logoPreviewUrl);
    }

    setLogoFile(file);
    setLogoPreviewUrl(URL.createObjectURL(file));
  }

  async function onSubmit(values: ClinicProfileInput) {
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("name", values.name);
      formData.append("address", values.address);
      formData.append("contactNumber", values.contactNumber);
      if (logoFile) {
        formData.append("logo", logoFile);
      }

      const res = await fetch("/api/onboarding", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        clinic?: { status: string; name: string };
        error?: { message?: string };
      };

      if (!res.ok) {
        toast.error(data.error?.message ?? "Could not complete clinic setup.");
        return;
      }

      toast.success(`Welcome to LabSync, ${data.clinic?.name ?? values.name}!`);
      if (data.clinic?.status === "active") {
        router.push("/dashboard");
      } else {
        router.push("/clinic-status");
      }
      router.refresh();
    } catch {
      toast.error("Network error while creating your clinic. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <GlassCard padding="lg" className="w-full max-w-xl">
      <div className="mb-6 flex items-start gap-3.5">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6B0F2D] to-[#D6336C] text-white shadow-md shadow-[#6B0F2D]/20">
          <Building2 className="size-5" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-[#1F1F1F]">
            Set up your diagnostic clinic
          </h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Enter your clinic details once. You can update these and your logo
            anytime from Settings.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="clinic-name">Clinic Name</Label>
          <Input
            id="clinic-name"
            placeholder="e.g., Arogya Diagnostic & Blood Lab"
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
          <Label htmlFor="clinic-contact">Contact Number</Label>
          <Input
            id="clinic-contact"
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
          <Label htmlFor="clinic-address">Clinic Address</Label>
          <Textarea
            id="clinic-address"
            rows={3}
            placeholder="Shop 4, Ground Floor, MG Road, Pune 411001"
            className="rounded-xl border-white/80 bg-white/80"
            {...register("address")}
          />
          {errors.address ? (
            <p className="text-xs font-medium text-rose-600">
              {errors.address.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="clinic-logo">Clinic Logo (Optional)</Label>
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#D6336C]/35 bg-white/55 p-4 sm:flex-row sm:items-center">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/90 bg-[#F8D7DD]/65 text-[#6B0F2D]">
              {logoPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoPreviewUrl}
                  alt="Selected clinic logo preview"
                  className="size-full object-cover"
                />
              ) : (
                <ImagePlus className="size-6" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <Input
                id="clinic-logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                className="cursor-pointer rounded-xl border-white/80 bg-white/80 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#F8D7DD] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#6B0F2D]"
              />
              <p className="text-xs text-[#6B7280]">
                PNG, JPEG, or WebP up to 2 MB. Used on your workspace &amp;
                printed invoices.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-[#E8E6FA]/75 px-3.5 py-2.5 text-xs text-[#6B0F2D]">
          <ShieldCheck className="size-4 shrink-0 text-[#D6336C]" />
          <span>
            Your clinic gets an isolated workspace and private cloud storage.
          </span>
        </div>

        <Button
          type="submit"
          disabled={submitting}
          className="brand-gradient-btn h-11 w-full rounded-xl border-0 text-sm font-semibold text-white"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Creating your clinic...
            </>
          ) : (
            "Create Clinic & Continue"
          )}
        </Button>
      </form>
    </GlassCard>
  );
}
