"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, UserPlus, X } from "lucide-react";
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
import { formatIndianMobile, normalizeIndianMobile } from "@/lib/utils/phone";
import {
  patientFormSchema,
  type PatientFormValues,
} from "@/lib/validation/patient";
import type { PatientDTO } from "@/types/domain";

interface QuickPatientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (patient: PatientDTO) => void;
  onSelectExisting?: (patient: PatientDTO) => void;
}

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

export function QuickPatientDialog({
  open,
  onOpenChange,
  onCreated,
  onSelectExisting,
}: QuickPatientDialogProps) {
  const [matchState, setMatchState] = React.useState<{
    mobile: string;
    matches: PatientDTO[];
  } | null>(null);
  const [manualMatches, setManualMatches] = React.useState<PatientDTO[] | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      fullName: "",
      hasMobile: true,
      mobile: "",
      dateOfBirth: "",
      ageYears: "",
      gender: "",
      address: "",
      referringDoctor: "",
      allergies: "",
      medicalNotes: "",
      allowDuplicateMobile: false,
    },
  });

  const hasMobile = useWatch({ control, name: "hasMobile" });
  const mobileInput = useWatch({ control, name: "mobile" });
  const allowDuplicateMobile = useWatch({
    control,
    name: "allowDuplicateMobile",
  });
  const normalizedMobile = hasMobile ? normalizeIndianMobile(mobileInput) : null;

  const matchedPatients = React.useMemo(() => {
    if (!open || !hasMobile || !normalizedMobile) {
      return [];
    }
    if (manualMatches && manualMatches.length > 0) {
      return manualMatches;
    }
    if (matchState?.mobile === normalizedMobile) {
      return matchState.matches;
    }
    return [];
  }, [open, hasMobile, normalizedMobile, manualMatches, matchState]);

  React.useEffect(() => {
    if (!open || !hasMobile || !normalizedMobile) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/patients?mobile=${encodeURIComponent(normalizedMobile)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { patients?: PatientDTO[] };
        setMatchState({
          mobile: normalizedMobile,
          matches: data.patients ?? [],
        });
      } catch {
        // Ignore abort errors
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, hasMobile, normalizedMobile]);

  function handleClose(nextOpen: boolean) {
    if (!nextOpen) {
      reset();
      setMatchState(null);
      setManualMatches(null);
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values: PatientFormValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        patient?: PatientDTO;
        error?: {
          code?: string;
          message?: string;
          details?: { existingPatient?: PatientDTO };
        };
      };

      if (
        res.status === 409 &&
        data.error?.code === "DUPLICATE_PATIENT_MOBILE" &&
        data.error.details?.existingPatient
      ) {
        setManualMatches([data.error.details.existingPatient]);
        toast.warning(data.error.message ?? "Existing patient matched.");
        return;
      }

      if (!res.ok || !data.patient) {
        toast.error(data.error?.message ?? "Could not register patient.");
        return;
      }

      toast.success(
        `Added ${data.patient.fullName} (${data.patient.patientCode}).`
      );
      const created = data.patient;
      handleClose(false);
      onCreated?.(created);
    } catch {
      toast.error("Network error while registering patient.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto rounded-3xl border border-white/85 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl sm:max-w-xl sm:p-7"
      >
        <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#F8D7DD] text-[#6B0F2D]">
              <UserPlus className="size-5" />
            </div>
            <div className="space-y-1 text-left">
              <DialogTitle className="text-xl font-semibold tracking-tight text-[#1F1F1F]">
                Add New Patient
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6B7280]">
                Enter patient details below. Only Full Name and Mobile Number
                are required.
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
          <div className="space-y-1.5">
            <Label
              htmlFor="qp-name"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Full Name
            </Label>
            <Input
              id="qp-name"
              placeholder="Patient name (e.g., Ramesh Kulkarni)"
              className={fieldInputClass}
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="qp-mobile"
                  className="text-xs font-semibold text-[#1F1F1F]"
                >
                  Mobile Number
                </Label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
                  <input
                    type="checkbox"
                    checked={!hasMobile}
                    onChange={(e) => {
                      const noMobile = e.target.checked;
                      setValue("hasMobile", !noMobile, {
                        shouldValidate: true,
                      });
                      if (noMobile) {
                        setValue("mobile", "");
                        setValue("allowDuplicateMobile", false);
                        setManualMatches(null);
                      }
                    }}
                    className="size-3.5 rounded accent-[#D6336C]"
                  />
                  No mobile
                </label>
              </div>
              <Input
                id="qp-mobile"
                type="tel"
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

            <div className="space-y-1.5">
              <Label
                htmlFor="qp-doctor"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Referring Doctor
              </Label>
              <Input
                id="qp-doctor"
                placeholder="Dr. S. Deshmukh (optional)"
                className={fieldInputClass}
                {...register("referringDoctor")}
              />
              {errors.referringDoctor ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.referringDoctor.message}
                </p>
              ) : null}
            </div>
          </div>

          {matchedPatients.length > 0 ? (
            <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/85 p-3.5 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="font-semibold">
                    Existing patient found with this mobile number
                  </p>
                  {matchedPatients.map((match) => (
                    <div
                      key={match.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/85 px-3 py-2"
                    >
                      <div className="truncate">
                        <span className="font-semibold text-[#1F1F1F]">
                          {match.fullName}
                        </span>{" "}
                        <span className="font-mono text-[11px] text-[#6B7280]">
                          ({match.patientCode} ·{" "}
                          {formatIndianMobile(match.mobileNormalized)})
                        </span>
                      </div>
                      {onSelectExisting ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            handleClose(false);
                            onSelectExisting(match);
                          }}
                          className="rounded-lg border-[#D6336C]/25 text-[#6B0F2D]"
                        >
                          Use Existing
                        </Button>
                      ) : (
                        <Link
                          href={`/patients/${match.id}`}
                          onClick={() => handleClose(false)}
                          className="font-semibold text-[#6B0F2D] underline"
                        >
                          Open Profile
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pl-6 font-medium text-amber-900">
                <input
                  type="checkbox"
                  checked={Boolean(allowDuplicateMobile)}
                  onChange={(e) =>
                    setValue("allowDuplicateMobile", e.target.checked)
                  }
                  className="size-3.5 rounded accent-amber-600"
                />
                Register anyway (shared family mobile number)
              </label>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="qp-dob"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Date of Birth
              </Label>
              <Input
                id="qp-dob"
                type="date"
                className={fieldInputClass}
                {...register("dateOfBirth")}
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="qp-age"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Age (Years)
              </Label>
              <Input
                id="qp-age"
                type="number"
                min={0}
                max={130}
                placeholder="e.g. 42"
                className={fieldInputClass}
                {...register("ageYears")}
              />
            </div>
            <div className="space-y-1.5">
              <Label
                htmlFor="qp-gender"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Gender
              </Label>
              <select
                id="qp-gender"
                className="h-11 w-full rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] outline-none focus:border-[#D6336C]/45 focus:ring-2 focus:ring-[#D6336C]/25"
                {...register("gender")}
              >
                <option value="">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="qp-address"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Address
            </Label>
            <Input
              id="qp-address"
              placeholder="Full residential address (optional)"
              className={fieldInputClass}
              {...register("address")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="qp-notes"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Medical Notes
            </Label>
            <Textarea
              id="qp-notes"
              rows={3}
              placeholder="Pre-existing conditions or clinical notes..."
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
              {...register("medicalNotes")}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="qp-allergies"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Allergies
            </Label>
            <Input
              id="qp-allergies"
              placeholder="Known allergies (optional)"
              className={fieldInputClass}
              {...register("allergies")}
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
              disabled={submitting}
              className="brand-gradient-btn h-10 rounded-full border-0 px-6 text-sm font-semibold text-white shadow-md"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving Patient...
                </>
              ) : (
                "Save Patient"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
