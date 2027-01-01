"use client";

import * as React from "react";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

export function QuickPatientDialog({
  open,
  onOpenChange,
  onCreated,
  onSelectExisting,
}: QuickPatientDialogProps) {
  const [showOptional, setShowOptional] = React.useState(false);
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
      setShowOptional(false);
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
        `Registered ${data.patient.fullName} (${data.patient.patientCode}).`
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
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <UserPlus className="size-5 text-[#D6336C]" />
            Register Patient
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Quick registration needs just name and mobile number (or mark no
            mobile number).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="qp-name">Patient Full Name</Label>
            <Input
              id="qp-name"
              placeholder="e.g., Ramesh Kulkarni"
              className="h-10 rounded-xl border-[#6B7280]/20 bg-white/85"
              {...register("fullName")}
            />
            {errors.fullName ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="qp-mobile">Mobile Number</Label>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#6B7280]">
                <input
                  type="checkbox"
                  checked={!hasMobile}
                  onChange={(e) => {
                    const noMobile = e.target.checked;
                    setValue("hasMobile", !noMobile, { shouldValidate: true });
                    if (noMobile) {
                      setValue("mobile", "");
                      setValue("allowDuplicateMobile", false);
                      setManualMatches(null);
                    }
                  }}
                  className="size-3.5 rounded accent-[#D6336C]"
                />
                Patient has no mobile number
              </label>
            </div>

            <Input
              id="qp-mobile"
              type="tel"
              disabled={!hasMobile}
              placeholder={
                hasMobile ? "10-digit mobile e.g. 9876543210" : "No mobile number"
              }
              className="h-10 rounded-xl border-[#6B7280]/20 bg-white/85 disabled:opacity-60"
              {...register("mobile")}
            />
            {errors.mobile ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.mobile.message}
              </p>
            ) : null}

            {matchedPatients.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/85 p-3 text-xs text-amber-950">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Existing patient found with this mobile number
                    </p>
                    {matchedPatients.map((match) => (
                      <div
                        key={match.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5"
                      >
                        <div>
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
          </div>

          <button
            type="button"
            onClick={() => setShowOptional((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-[#E8E6FA] bg-[#E8E6FA]/55 px-3.5 py-2 text-xs font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/45"
          >
            <span>Optional Details (Age / DOB, Gender, Address, Doctor)</span>
            {showOptional ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </button>

          {showOptional ? (
            <div className="space-y-3 rounded-xl border border-[#6B7280]/15 bg-white/65 p-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qp-dob" className="text-xs">
                    Date of Birth
                  </Label>
                  <Input
                    id="qp-dob"
                    type="date"
                    className="h-9 rounded-lg bg-white text-xs"
                    {...register("dateOfBirth")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qp-age" className="text-xs">
                    Or Age (Years)
                  </Label>
                  <Input
                    id="qp-age"
                    type="number"
                    min={0}
                    max={130}
                    placeholder="e.g. 42"
                    className="h-9 rounded-lg bg-white text-xs"
                    {...register("ageYears")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qp-gender" className="text-xs">
                    Gender
                  </Label>
                  <select
                    id="qp-gender"
                    className="h-9 w-full rounded-lg border border-[#6B7280]/20 bg-white px-2.5 text-xs text-[#1F1F1F]"
                    {...register("gender")}
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not_to_say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qp-doctor" className="text-xs">
                  Referring Doctor
                </Label>
                <Input
                  id="qp-doctor"
                  placeholder="e.g., Dr. S. Deshmukh"
                  className="h-9 rounded-lg bg-white text-xs"
                  {...register("referringDoctor")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qp-address" className="text-xs">
                  Address
                </Label>
                <Textarea
                  id="qp-address"
                  rows={2}
                  placeholder="Residential address"
                  className="rounded-lg bg-white text-xs"
                  {...register("address")}
                />
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Patient"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
