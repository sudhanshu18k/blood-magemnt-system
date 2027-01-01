"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CalendarCheck2,
  FlaskConical,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { PatientSearchSelect } from "@/components/modules/patients/PatientSearchSelect";
import { formatDisplayDate, formatDisplayTime, getTodayIstDateString } from "@/lib/utils/date";
import {
  createTestOrderSchema,
  type CreateTestOrderValues,
} from "@/lib/validation/order";
import type { AppointmentDTO, PatientDTO, TestOrderDTO } from "@/types/domain";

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

  function handleQuickPickTest(testName: string) {
    const emptyIdx = fields.findIndex((_, i) => {
      const input = document.getElementById(
        `test-name-${i}`
      ) as HTMLInputElement | null;
      return input && input.value.trim() === "";
    });
    if (emptyIdx >= 0) {
      setValue(`tests.${emptyIdx}.testName`, testName, {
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
          className="inline-flex items-center gap-1 text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Test Orders
        </Link>
      </div>

      <PageHeader
        eyebrow="New Blood Test Order"
        title="Create Test Order"
        description="Add single or multiple tests in one order without needing a complex catalog. Each test tracks sample status independently."
      />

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

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <GlassCard className="space-y-4">
          <h2 className="text-base font-semibold text-[#1F1F1F]">
            1. Patient &amp; Order Details
          </h2>

          <div className="space-y-2">
            <Label>Patient</Label>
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="order-date">Order Date</Label>
              <Input
                id="order-date"
                type="date"
                className="h-10 rounded-xl bg-white/85"
                {...register("orderDate")}
              />
              {errors.orderDate ? (
                <p className="text-xs text-rose-600">
                  {errors.orderDate.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="order-doctor">Referring Doctor (Optional)</Label>
              <Input
                id="order-doctor"
                placeholder="e.g., Dr. Patil"
                className="h-10 rounded-xl bg-white/85"
                {...register("referringDoctor")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="order-notes">Order Notes (Optional)</Label>
            <Textarea
              id="order-notes"
              rows={2}
              placeholder="Fasting sample, urgent request, etc."
              className="rounded-xl bg-white/85"
              {...register("notes")}
            />
          </div>
        </GlassCard>

        <GlassCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1F1F1F]">
                2. Tests Included in Order
              </h2>
              <p className="text-xs text-[#6B7280]">
                Type any blood test name or tap a quick suggestion below.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                append({ testName: "", initialSampleStatus: "collected" })
              }
              className="rounded-xl border-[#D6336C]/25 bg-white/80 text-[#6B0F2D] hover:bg-[#F8D7DD]/40"
            >
              <Plus className="size-4" />
              Add Test
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => handleQuickPickTest(name)}
                className="rounded-full border border-[#F8D7DD] bg-[#F8D7DD]/45 px-3 py-1 text-xs font-medium text-[#6B0F2D] transition hover:bg-[#F8D7DD]"
              >
                + {name}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="flex flex-col gap-3 rounded-xl border border-white/85 bg-white/65 p-3.5 sm:flex-row sm:items-start"
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor={`test-name-${index}`} className="text-xs">
                    Test #{index + 1} Name
                  </Label>
                  <Input
                    id={`test-name-${index}`}
                    placeholder="e.g., Complete Blood Count (CBC)"
                    className="h-10 rounded-xl bg-white"
                    {...register(`tests.${index}.testName`)}
                  />
                  {errors.tests?.[index]?.testName ? (
                    <p className="text-xs text-rose-600">
                      {errors.tests[index]?.testName?.message}
                    </p>
                  ) : null}
                </div>

                <div className="w-full space-y-1.5 sm:w-44">
                  <Label htmlFor={`test-sample-${index}`} className="text-xs">
                    Initial Sample Status
                  </Label>
                  <select
                    id={`test-sample-${index}`}
                    className="h-10 w-full rounded-xl border border-[#6B7280]/20 bg-white px-3 text-xs font-medium text-[#1F1F1F]"
                    {...register(`tests.${index}.initialSampleStatus`)}
                  >
                    <option value="collected">Collected</option>
                    <option value="processing">Processing</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                {fields.length > 1 ? (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Remove test"
                    onClick={() => remove(index)}
                    className="mt-6 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          {errors.tests?.root ? (
            <p className="text-xs font-medium text-rose-600">
              {errors.tests.root.message}
            </p>
          ) : null}
        </GlassCard>

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            className="h-11 rounded-xl"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting}
            className="brand-gradient-btn h-11 rounded-xl border-0 px-6 font-semibold text-white"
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
      </form>
    </div>
  );
}
