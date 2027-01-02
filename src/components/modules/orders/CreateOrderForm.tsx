"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  ClipboardList,
  FlaskConical,
  Loader2,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import { PatientSearchSelect } from "@/components/modules/patients/PatientSearchSelect";
import {
  formatDisplayDate,
  formatDisplayTime,
  getTodayIstDateString,
} from "@/lib/utils/date";
import {
  createTestOrderSchema,
  type CreateTestOrderValues,
} from "@/lib/validation/order";
import type {
  AppointmentDTO,
  PatientDTO,
  SampleStatus,
  TestOrderDTO,
} from "@/types/domain";

const defaultCommonTests = [
  "Complete Blood Count (CBC)",
  "Blood Glucose (Fasting)",
  "Blood Glucose (PP)",
  "HbA1c",
  "Lipid Profile",
  "Liver Function Test (LFT)",
  "Kidney Function Test (KFT)",
  "Thyroid Profile (TSH)",
];

const SAMPLE_STAGE_OPTIONS: { value: SampleStatus; label: string }[] = [
  { value: "collected", label: "Collected" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
];

const fieldInputClass =
  "h-11 rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25";

export function CreateOrderForm({
  initialPatient = null,
  linkedAppointment = null,
  recentTestNames = [],
}: {
  initialPatient?: PatientDTO | null;
  linkedAppointment?: AppointmentDTO | null;
  recentTestNames?: string[];
}) {
  const router = useRouter();
  const [selectedPatient, setSelectedPatient] =
    React.useState<PatientDTO | null>(initialPatient);
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CreateTestOrderValues>({
    resolver: zodResolver(createTestOrderSchema),
    defaultValues: {
      patientId: initialPatient?.id ?? "",
      appointmentId: linkedAppointment?.id ?? null,
      referringDoctor: initialPatient?.referringDoctor ?? "",
      orderDate: linkedAppointment?.scheduledDate ?? getTodayIstDateString(),
      notes: linkedAppointment?.notes ?? "",
      tests: [{ testName: "", initialSampleStatus: "collected" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "tests",
  });

  const watchedTests = useWatch({ control, name: "tests" });

  const namedTestsCount = React.useMemo(
    () =>
      (watchedTests ?? []).filter((t) => (t?.testName ?? "").trim().length > 0)
        .length,
    [watchedTests]
  );

  const suggestions = React.useMemo(() => {
    const merged = new Set([...recentTestNames, ...defaultCommonTests]);
    return Array.from(merged).slice(0, 12);
  }, [recentTestNames]);

  function handlePatientSelect(patient: PatientDTO | null) {
    setSelectedPatient(patient);
    setValue("patientId", patient?.id ?? "", { shouldValidate: true });
    if (patient?.referringDoctor) {
      setValue("referringDoctor", patient.referringDoctor);
    }
  }

  function handleToggleQuickTest(testName: string) {
    const current = watchedTests ?? [];
    const existingIndex = current.findIndex(
      (t) => t?.testName?.trim().toLowerCase() === testName.toLowerCase()
    );

    if (existingIndex >= 0) {
      if (fields.length > 1) {
        remove(existingIndex);
      } else {
        setValue(`tests.${existingIndex}.testName`, "", {
          shouldValidate: true,
        });
      }
      return;
    }

    const emptyIndex = current.findIndex(
      (t) => (t?.testName ?? "").trim() === ""
    );
    if (emptyIndex >= 0) {
      setValue(`tests.${emptyIndex}.testName`, testName, {
        shouldValidate: true,
      });
    } else {
      append({ testName, initialSampleStatus: "collected" });
    }
  }

  async function onSubmit(values: CreateTestOrderValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        order?: TestOrderDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.order) {
        toast.error(data.error?.message ?? "Could not create test order.");
        return;
      }

      toast.success(`Created order ${data.order.orderNumber}.`);
      router.push(`/orders/${data.order.id}`);
      router.refresh();
    } catch {
      toast.error("Network error while creating test order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 font-semibold text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Test Orders
        </Link>
      </div>

      {/* Clean Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-3xl">
          Create Test Order
        </h1>
        <p className="text-xs font-semibold tracking-wider text-[#D6336C] uppercase">
          {namedTestsCount}{" "}
          {namedTestsCount === 1 ? "Test Selected" : "Tests Selected"}
        </p>
      </div>

      {linkedAppointment ? (
        <GlassCard
          variant="subtle"
          padding="sm"
          className="flex items-center gap-3 border-[#F8D7DD] bg-[#F8D7DD]/45 text-xs text-[#6B0F2D]"
        >
          <CalendarCheck2 className="size-4 shrink-0 text-[#D6336C]" />
          <span>
            Converting appointment on{" "}
            <strong>
              {formatDisplayDate(linkedAppointment.scheduledDate)} at{" "}
              {formatDisplayTime(linkedAppointment.scheduledTime)}
            </strong>{" "}
            into a patient visit and test order.
          </span>
        </GlassCard>
      ) : null}

      <form
        id="create-test-order-form"
        onSubmit={handleSubmit(onSubmit)}
        className="grid gap-6 lg:grid-cols-12 lg:items-start"
      >
        {/* Left Column: Patient & Visit Details */}
        <GlassCard className="space-y-5 lg:col-span-5">
          <div className="flex items-center gap-2.5 border-b border-white/75 pb-3.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F8D7DD] text-[#6B0F2D]">
              <UserRound className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                Patient &amp; Order Details
              </h2>
              <p className="text-xs text-[#6B7280]">
                Select patient and optional visit details
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#1F1F1F]">
              Patient
            </Label>
            <PatientSearchSelect
              selectedPatient={selectedPatient}
              onSelect={handlePatientSelect}
              disabled={Boolean(linkedAppointment)}
            />
            {errors.patientId ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.patientId.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="order-date"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Order Date
              </Label>
              <Input
                id="order-date"
                type="date"
                className={fieldInputClass}
                {...register("orderDate")}
              />
              {errors.orderDate ? (
                <p className="text-xs font-medium text-rose-600">
                  {errors.orderDate.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="order-doctor"
                className="text-xs font-semibold text-[#1F1F1F]"
              >
                Referring Doctor
              </Label>
              <Input
                id="order-doctor"
                placeholder="Dr. Patil (optional)"
                className={fieldInputClass}
                {...register("referringDoctor")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="order-notes"
              className="text-xs font-semibold text-[#1F1F1F]"
            >
              Order Notes (Optional)
            </Label>
            <Textarea
              id="order-notes"
              rows={3}
              placeholder="Fasting sample, urgent request, etc."
              className="rounded-xl border border-[#6B0F2D]/15 bg-[#FDF8FA]/80 px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
              {...register("notes")}
            />
          </div>
        </GlassCard>

        {/* Right Column: Blood Tests Builder */}
        <GlassCard className="space-y-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/75 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8E6FA] text-[#6B0F2D]">
                <ClipboardList className="size-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#1F1F1F]">
                  Tests Included in Order
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Tap panels below to toggle or enter any custom test
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                append({ testName: "", initialSampleStatus: "collected" })
              }
              className="h-9 rounded-full border-[#6B0F2D]/15 bg-[#F8D7DD]/35 px-4 text-xs font-semibold text-[#6B0F2D] hover:bg-[#F8D7DD]/65"
            >
              <Plus className="size-3.5" />
              Add Custom Test
            </Button>
          </div>

          <div className="space-y-2 rounded-2xl border border-[#6B0F2D]/10 bg-[#FDF8FA]/65 p-3">
            <p className="text-[11px] font-semibold tracking-wider text-[#6B7280] uppercase">
              Quick Add Panels
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((name) => {
                const isAdded = (watchedTests ?? []).some(
                  (t) => t?.testName?.trim().toLowerCase() === name.toLowerCase()
                );
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleToggleQuickTest(name)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      isAdded
                        ? "bg-[#6B0F2D] text-white shadow-xs"
                        : "border border-[#F8D7DD] bg-white/90 text-[#6B0F2D] hover:bg-[#F8D7DD]/70"
                    }`}
                  >
                    {isAdded ? (
                      <Check className="size-3" />
                    ) : (
                      <Plus className="size-3" />
                    )}
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            {fields.map((field, index) => {
              const currentSampleStatus =
                watchedTests?.[index]?.initialSampleStatus ?? "collected";

              return (
                <div
                  key={field.id}
                  className="rounded-2xl border border-white/85 bg-[#FDF8FA]/75 p-2.5 sm:px-3.5"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#F8D7DD]/80 text-xs font-bold text-[#6B0F2D]">
                        {index + 1}
                      </span>

                      <Input
                        id={`test-name-${index}`}
                        aria-label={`Test ${index + 1} name`}
                        placeholder="e.g., Complete Blood Count (CBC)"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-[#6B0F2D]/15 bg-white px-3 text-sm text-[#1F1F1F] placeholder:text-[#6B7280]/75 focus-visible:border-[#D6336C]/45 focus-visible:ring-[#D6336C]/25"
                        {...register(`tests.${index}.testName`)}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-9 sm:shrink-0 sm:pl-0">
                      <div className="inline-flex rounded-full border border-[#6B0F2D]/10 bg-white/90 p-0.5">
                        {SAMPLE_STAGE_OPTIONS.map((opt) => {
                          const active = currentSampleStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() =>
                                setValue(
                                  `tests.${index}.initialSampleStatus`,
                                  opt.value,
                                  { shouldDirty: true }
                                )
                              }
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                active
                                  ? "bg-[#6B0F2D] text-white shadow-xs"
                                  : "text-[#6B7280] hover:text-[#1F1F1F]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      {fields.length > 1 ? (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Remove test"
                          onClick={() => remove(index)}
                          className="size-8 shrink-0 rounded-full text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {errors.tests?.[index]?.testName ? (
                    <p className="mt-1.5 pl-9 text-xs font-medium text-rose-600">
                      {errors.tests[index]?.testName?.message}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>

          {errors.tests?.root ? (
            <p className="text-xs font-medium text-rose-600">
              {errors.tests.root.message}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 border-t border-[#6B0F2D]/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#6B7280]">
              {namedTestsCount}{" "}
              {namedTestsCount === 1 ? "test" : "tests"} ready
              {selectedPatient ? ` for ${selectedPatient.fullName}` : ""}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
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
                    Creating Order...
                  </>
                ) : (
                  <>
                    <FlaskConical className="size-4" />
                    Create Test Order
                  </>
                )}
              </Button>
            </div>
          </div>
        </GlassCard>
      </form>
    </div>
  );
}
