"use client";

import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Stethoscope, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  patientClinicalUpdateSchema,
  type PatientClinicalUpdateValues,
} from "@/lib/validation/patient";
import type { PatientDTO } from "@/types/domain";

interface EditPatientProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient: PatientDTO;
  onUpdated: (patient: PatientDTO) => void;
}

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

export function EditPatientProfileDialog({
  open,
  onOpenChange,
  patient,
  onUpdated,
}: EditPatientProfileDialogProps) {
  const [saving, setSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PatientClinicalUpdateValues>({
    resolver: zodResolver(patientClinicalUpdateSchema),
    defaultValues: {
      fullName: patient.fullName,
      hasMobile: patient.hasMobile,
      mobile: patient.mobileNormalized ?? patient.mobileRaw ?? "",
      dateOfBirth: patient.dateOfBirth ?? "",
      ageYears: patient.ageYears !== null ? String(patient.ageYears) : "",
      gender: patient.gender ?? "",
      address: patient.address ?? "",
      referringDoctor: patient.referringDoctor ?? "",
      allergies: patient.allergies ?? "",
      currentMedications: patient.currentMedications ?? "",
      medicalNotes: patient.medicalNotes ?? "",
    },
  });

  const hasMobile = useWatch({ control, name: "hasMobile" });

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset();
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: PatientClinicalUpdateValues) {
    setSaving(true);
    try {
      const res = await fetch(`/api/patients/${patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        patient?: PatientDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.patient) {
        toast.error(data.error?.message ?? "Failed to update patient profile.");
        return;
      }

      toast.success("Patient profile & clinical notes saved.");
      onUpdated(data.patient);
      onOpenChange(false);
    } catch {
      toast.error("Network error while updating patient profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto rounded-3xl border border-white/85 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:max-w-2xl sm:p-7"
      >
        <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <Stethoscope className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#1F1F1F]">
                Edit Patient Profile
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B7280]">
                Update contact details, demographics, allergies, current
                medications, and clinical notes for {patient.patientCode}.
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleClose(false)}
            aria-label="Close modal"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#6B0F2D]/10 bg-[#F8D7DD]/45 text-[#1F1F1F] transition hover:bg-[#F8D7DD]/80"
          >
            <X className="size-4" />
          </button>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-2 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="ep-name"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Full Name
              </Label>
              <Input
                id="ep-name"
                className={fieldInputClass}
                {...register("fullName")}
              />
              {errors.fullName ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.fullName.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="ep-mobile"
                  className="text-xs font-semibold text-[#1F1F1F]"
                >
                  Mobile Number
                </Label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
                  <input
                    type="checkbox"
                    checked={!hasMobile}
                    onChange={(e) => {
                      setValue("hasMobile", !e.target.checked, {
                        shouldValidate: true,
                      });
                      if (e.target.checked) {
                        setValue("mobile", "");
                      }
                    }}
                    className="size-3.5 rounded accent-[#D6336C]"
                  />
                  No mobile
                </label>
              </div>
              <Input
                id="ep-mobile"
                disabled={!hasMobile}
                placeholder={hasMobile ? "9876543210" : "No mobile number"}
                className={`${fieldInputClass} disabled:opacity-60`}
                {...register("mobile")}
              />
              {errors.mobile ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.mobile.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="ep-dob"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Date of Birth
              </Label>
              <Input
                id="ep-dob"
                type="date"
                className={fieldInputClass}
                {...register("dateOfBirth")}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="ep-age"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Age (Years)
              </Label>
              <Input
                id="ep-age"
                type="number"
                min={0}
                max={130}
                className={fieldInputClass}
                {...register("ageYears")}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="ep-gender"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Gender
              </Label>
              <select
                id="ep-gender"
                className="h-11 w-full rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] outline-none focus:border-[#D6336C]/45 focus:ring-2 focus:ring-[#D6336C]/25"
                {...register("gender")}
              >
                <option value="">Not specified</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="ep-doctor"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Referring Doctor
              </Label>
              <Input
                id="ep-doctor"
                placeholder="Optional"
                className={fieldInputClass}
                {...register("referringDoctor")}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="ep-address"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Address
              </Label>
              <Input
                id="ep-address"
                placeholder="Optional residential address"
                className={fieldInputClass}
                {...register("address")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="ep-allergies"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Allergies
              </Label>
              <Textarea
                id="ep-allergies"
                rows={3}
                placeholder="Known drug, latex, or adhesive allergies"
                className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
                {...register("allergies")}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="ep-meds"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Current Medications
              </Label>
              <Textarea
                id="ep-meds"
                rows={3}
                placeholder="Anticoagulants, metformin, thyroid meds, etc."
                className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
                {...register("currentMedications")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="ep-notes"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Relevant Medical Notes
            </Label>
            <Textarea
              id="ep-notes"
              rows={3}
              placeholder="Fasting status notes, fainting history, etc."
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
              {...register("medicalNotes")}
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#6B0F2D]/10 pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              className="h-10 rounded-full border-[#6B0F2D]/15 bg-[#F8D7DD]/35 px-5 text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8D7DD]/65"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="brand-gradient-btn h-10 rounded-full border-0 px-6 text-sm font-semibold text-white shadow-md"
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
