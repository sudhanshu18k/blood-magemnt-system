"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  CalendarClock,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Loader2,
  MessageCircle,
  PhoneOff,
  Printer,
  ReceiptIndianRupee,
  Save,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/glass/EmptyState";
import { GlassCard } from "@/components/glass/GlassCard";
import { PageHeader } from "@/components/glass/PageHeader";
import { StatusPill } from "@/components/glass/StatusPill";
import { formatInrFromPaise } from "@/lib/utils/currency";
import { formatDisplayDate, formatDisplayTime } from "@/lib/utils/date";
import { formatIndianMobile } from "@/lib/utils/phone";
import {
  patientClinicalUpdateSchema,
  type PatientClinicalUpdateValues,
} from "@/lib/validation/patient";
import { RecordPaymentDialog } from "@/components/modules/billing/RecordPaymentDialog";
import { WhatsAppShareDialog } from "@/components/modules/reports/WhatsAppShareDialog";
import type {
  AppointmentDTO,
  InvoiceDTO,
  PatientDTO,
  PaymentDTO,
  ReportDTO,
  TestOrderDTO,
} from "@/types/domain";

export function PatientProfileClient({
  initialPatient,
  appointments,
  orders,
  reports,
  invoices,
  payments,
}: {
  initialPatient: PatientDTO;
  appointments: AppointmentDTO[];
  orders: TestOrderDTO[];
  reports: ReportDTO[];
  invoices: InvoiceDTO[];
  payments: PaymentDTO[];
}) {
  const router = useRouter();
  const [patient, setPatient] = React.useState(initialPatient);
  const [activeTab, setActiveTab] = React.useState("overview");
  const [saving, setSaving] = React.useState(false);
  const [shareReport, setShareReport] = React.useState<ReportDTO | null>(null);
  const [payingInvoice, setPayingInvoice] = React.useState<InvoiceDTO | null>(
    null
  );

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isDirty },
  } = useForm<PatientClinicalUpdateValues>({
    resolver: zodResolver(patientClinicalUpdateSchema),
    defaultValues: {
      fullName: initialPatient.fullName,
      hasMobile: initialPatient.hasMobile,
      mobile: initialPatient.mobileNormalized ?? initialPatient.mobileRaw ?? "",
      dateOfBirth: initialPatient.dateOfBirth ?? "",
      ageYears:
        initialPatient.ageYears !== null
          ? String(initialPatient.ageYears)
          : "",
      gender: initialPatient.gender ?? "",
      address: initialPatient.address ?? "",
      referringDoctor: initialPatient.referringDoctor ?? "",
      allergies: initialPatient.allergies ?? "",
      currentMedications: initialPatient.currentMedications ?? "",
      medicalNotes: initialPatient.medicalNotes ?? "",
    },
  });

  const hasMobile = useWatch({ control, name: "hasMobile" });

  async function onSave(values: PatientClinicalUpdateValues) {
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

      setPatient(data.patient);
      toast.success("Patient profile & clinical notes saved.");
      router.refresh();
    } catch {
      toast.error("Network error while updating patient profile.");
    } finally {
      setSaving(false);
    }
  }

  const verifiedReports = reports.filter(
    (r) => r.kind === "verified" && r.status === "verified"
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs font-medium text-[#6B7280]">
        <Link
          href="/patients"
          className="inline-flex items-center gap-1 text-[#6B0F2D] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          Back to Patients
        </Link>
        <span>/</span>
        <span className="font-mono">{patient.patientCode}</span>
      </div>

      <PageHeader
        eyebrow={`Patient Profile · ${patient.patientCode}`}
        title={patient.fullName}
        description={
          patient.hasMobile
            ? `Mobile: ${formatIndianMobile(patient.mobileNormalized)}`
            : "No mobile number on file"
        }
        actions={
          <>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
            >
              <Link href={`/appointments?patientId=${patient.id}&new=1`}>
                <CalendarClock className="size-4 text-[#D6336C]" />
                Schedule Appointment
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab("reports")}
              className="h-10 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
            >
              <FileText className="size-4 text-[#6B0F2D]" />
              View Reports
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const openInv = invoices.find(
                  (i) => i.balanceDuePaise > 0 && i.status !== "void"
                );
                if (openInv) {
                  setPayingInvoice(openInv);
                } else {
                  setActiveTab("billing");
                }
              }}
              className="h-10 rounded-xl border-white/85 bg-white/80 text-[#1F1F1F]"
            >
              <ReceiptIndianRupee className="size-4 text-emerald-700" />
              Record Payment
            </Button>
            <Button
              asChild
              className="brand-gradient-btn h-10 rounded-xl border-0 px-4 text-white"
            >
              <Link href={`/orders/new?patientId=${patient.id}`}>
                <FlaskConical className="size-4" />
                Create Test Order
              </Link>
            </Button>
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Contact</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#1F1F1F]">
            {patient.hasMobile ? (
              formatIndianMobile(patient.mobileNormalized)
            ) : (
              <span className="inline-flex items-center gap-1 text-[#6B7280]">
                <PhoneOff className="size-3.5" /> No mobile
              </span>
            )}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Test Orders</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#1F1F1F]">
            {orders.length}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">Appointments</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-[#1F1F1F]">
            {appointments.length}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-xs font-medium text-[#6B7280]">
            Outstanding Balance
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#1F1F1F]">
            {formatInrFromPaise(patient.totalOutstandingPaise)}
          </p>
        </GlassCard>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex h-auto flex-wrap gap-1 rounded-2xl border border-white/80 bg-white/65 p-1.5 backdrop-blur-xl">
          <TabsTrigger value="overview" className="rounded-xl">
            Details &amp; Clinical Notes
          </TabsTrigger>
          <TabsTrigger value="appointments" className="rounded-xl">
            Appointments ({appointments.length})
          </TabsTrigger>
          <TabsTrigger value="orders" className="rounded-xl">
            Test Orders &amp; Results ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="reports" className="rounded-xl">
            Verified Reports ({verifiedReports.length})
          </TabsTrigger>
          <TabsTrigger value="billing" className="rounded-xl">
            Invoices &amp; Payments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <GlassCard>
            <form onSubmit={handleSubmit(onSave)} className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/75 pb-3">
                <div className="flex items-center gap-2.5">
                  <Stethoscope className="size-5 text-[#D6336C]" />
                  <h2 className="text-base font-semibold text-[#1F1F1F]">
                    Demographics &amp; Medical Background
                  </h2>
                </div>
                <Button
                  type="submit"
                  disabled={saving || !isDirty}
                  className="brand-gradient-btn h-9 rounded-xl border-0 px-4 text-white"
                >
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" />
                      Save Profile
                    </>
                  )}
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pf-name">Full Name</Label>
                  <Input
                    id="pf-name"
                    className="h-10 rounded-xl bg-white/80"
                    {...register("fullName")}
                  />
                  {errors.fullName ? (
                    <p className="text-xs text-rose-600">
                      {errors.fullName.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pf-mobile">Mobile Number</Label>
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#6B7280]">
                      <input
                        type="checkbox"
                        checked={!hasMobile}
                        onChange={(e) => {
                          setValue("hasMobile", !e.target.checked, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          if (e.target.checked) {
                            setValue("mobile", "", { shouldDirty: true });
                          }
                        }}
                        className="size-3.5 accent-[#D6336C]"
                      />
                      No mobile
                    </label>
                  </div>
                  <Input
                    id="pf-mobile"
                    disabled={!hasMobile}
                    className="h-10 rounded-xl bg-white/80 disabled:opacity-60"
                    {...register("mobile")}
                  />
                  {errors.mobile ? (
                    <p className="text-xs text-rose-600">
                      {errors.mobile.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-doctor">Referring Doctor</Label>
                  <Input
                    id="pf-doctor"
                    placeholder="Optional"
                    className="h-10 rounded-xl bg-white/80"
                    {...register("referringDoctor")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-dob">Date of Birth</Label>
                  <Input
                    id="pf-dob"
                    type="date"
                    className="h-10 rounded-xl bg-white/80"
                    {...register("dateOfBirth")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-age">Age (Years)</Label>
                  <Input
                    id="pf-age"
                    type="number"
                    min={0}
                    max={130}
                    className="h-10 rounded-xl bg-white/80"
                    {...register("ageYears")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-gender">Gender</Label>
                  <select
                    id="pf-gender"
                    className="h-10 w-full rounded-xl border border-[#6B7280]/20 bg-white/80 px-3 text-sm text-[#1F1F1F]"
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

              <div className="space-y-1.5">
                <Label htmlFor="pf-address">Address</Label>
                <Input
                  id="pf-address"
                  placeholder="Optional residential address"
                  className="h-10 rounded-xl bg-white/80"
                  {...register("address")}
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pf-allergies">Allergies</Label>
                  <Textarea
                    id="pf-allergies"
                    rows={3}
                    placeholder="Known drug, latex, or adhesive allergies"
                    className="rounded-xl bg-white/80"
                    {...register("allergies")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-meds">Current Medications</Label>
                  <Textarea
                    id="pf-meds"
                    rows={3}
                    placeholder="Anticoagulants, metformin, thyroid meds, etc."
                    className="rounded-xl bg-white/80"
                    {...register("currentMedications")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pf-notes">Relevant Medical Notes</Label>
                  <Textarea
                    id="pf-notes"
                    rows={3}
                    placeholder="Fasting status notes, fainting history, etc."
                    className="rounded-xl bg-white/80"
                    {...register("medicalNotes")}
                  />
                </div>
              </div>
            </form>
          </GlassCard>
        </TabsContent>

        <TabsContent value="appointments">
          {appointments.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="size-6" />}
              title="No appointments recorded"
              description="Schedule an appointment or walk-in visit for this patient."
              action={
                <Button
                  asChild
                  className="brand-gradient-btn rounded-xl border-0 text-white"
                >
                  <Link href={`/appointments?patientId=${patient.id}&new=1`}>
                    Schedule Appointment
                  </Link>
                </Button>
              }
            />
          ) : (
            <GlassCard className="space-y-3">
              {appointments.map((appt) => (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/60 p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1F1F1F]">
                        {formatDisplayDate(appt.scheduledDate)} at{" "}
                        {formatDisplayTime(appt.scheduledTime)}
                      </span>
                      <StatusPill status={appt.visitType} />
                      <StatusPill status={appt.status} />
                    </div>
                    {appt.notes ? (
                      <p className="mt-1 text-xs text-[#6B7280]">{appt.notes}</p>
                    ) : null}
                  </div>
                  {appt.convertedOrderId ? (
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg"
                    >
                      <Link href={`/orders/${appt.convertedOrderId}`}>
                        View Linked Order
                      </Link>
                    </Button>
                  ) : appt.status === "scheduled" ? (
                    <Button
                      asChild
                      size="xs"
                      className="brand-gradient-btn rounded-lg border-0 text-white"
                    >
                      <Link
                        href={`/orders/new?patientId=${patient.id}&appointmentId=${appt.id}`}
                      >
                        Convert to Test Order
                      </Link>
                    </Button>
                  ) : null}
                </div>
              ))}
            </GlassCard>
          )}
        </TabsContent>

        <TabsContent value="orders">
          {orders.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="size-6" />}
              title="No test orders yet"
              description="Create a single-test or multi-test blood order for this patient."
              action={
                <Button
                  asChild
                  className="brand-gradient-btn rounded-xl border-0 text-white"
                >
                  <Link href={`/orders/new?patientId=${patient.id}`}>
                    Create Test Order
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <GlassCard key={order.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/orders/${order.id}`}
                        className="font-mono text-sm font-bold text-[#6B0F2D] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-[#6B7280]">
                        Order Date: {formatDisplayDate(order.orderDate)} ·{" "}
                        {order.tests.length} test(s)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={order.overallSampleStatus} />
                      <StatusPill status={order.overallVerificationStatus} />
                      <Button
                        asChild
                        size="xs"
                        variant="outline"
                        className="rounded-lg"
                      >
                        <Link href={`/orders/${order.id}`}>Open Order</Link>
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {order.tests.map((test) => (
                      <div
                        key={test.testItemId}
                        className="rounded-xl border border-white/80 bg-white/75 px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#1F1F1F]">
                            {test.testName}
                          </span>
                          <span className="text-[11px] text-[#6B7280]">
                            Sample: {test.sampleStatus} · Result:{" "}
                            {test.resultStatus}
                          </span>
                        </div>
                        {test.parameters.length > 0 ? (
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                            {test.parameters.map((param) => (
                              <div
                                key={param.parameterId}
                                className="flex items-center justify-between rounded-lg bg-[#E8E6FA]/35 px-2.5 py-1"
                              >
                                <span className="text-[#6B7280]">
                                  {param.parameterName}
                                </span>
                                <span className="font-mono font-semibold text-[#1F1F1F]">
                                  {param.resultValue} {param.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="reports">
          {verifiedReports.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-6" />}
              title="No verified PDF reports yet"
              description="Verified reports appear here once test results are entered and signed by a qualified external professional."
            />
          ) : (
            <GlassCard className="space-y-3">
              {verifiedReports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-white/75 p-3.5"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#1F1F1F]">
                      {rep.orderNumberSnapshot} · {rep.fileName}
                    </p>
                    {rep.verification ? (
                      <p className="text-xs text-[#6B7280]">
                        Verified by {rep.verification.reviewerName} (
                        {rep.verification.reviewerQualification}) on{" "}
                        {rep.verification.verifiedDate}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg"
                    >
                      <a
                        href={`/api/reports/${rep.id}/download?disposition=inline`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <ExternalLink className="size-3" />
                        Preview
                      </a>
                    </Button>
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg"
                    >
                      <a href={`/api/reports/${rep.id}/download`}>
                        <Download className="size-3" />
                        Download
                      </a>
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => setShareReport(rep)}
                      className="rounded-lg border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="size-3" />
                      WhatsApp
                    </Button>
                  </div>
                </div>
              ))}
            </GlassCard>
          )}
        </TabsContent>

        <TabsContent value="billing" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6B7280]">
              Outstanding Balance:{" "}
              <strong className="font-mono text-sm text-[#D6336C]">
                {formatInrFromPaise(patient.totalOutstandingPaise)}
              </strong>
            </p>
            <Button
              asChild
              size="sm"
              className="brand-gradient-btn rounded-xl border-0 text-white"
            >
              <Link href={`/billing?patientId=${patient.id}&new=1`}>
                <ReceiptIndianRupee className="size-3.5" />
                Create Invoice
              </Link>
            </Button>
          </div>

          {invoices.length === 0 ? (
            <EmptyState
              icon={<ReceiptIndianRupee className="size-6" />}
              title="No invoices recorded yet"
              description="Create a manual invoice for this patient to record Cash or UPI payments."
            />
          ) : (
            <GlassCard className="space-y-3">
              <h3 className="text-sm font-semibold text-[#1F1F1F]">
                Invoice History ({invoices.length})
              </h3>
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/70 p-3 text-xs"
                >
                  <div>
                    <Link
                      href={`/billing/${inv.id}`}
                      className="font-mono text-sm font-bold text-[#6B0F2D] hover:underline"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <p className="text-[#6B7280]">
                      {formatDisplayDate(inv.invoiceDate)} · Net:{" "}
                      {formatInrFromPaise(inv.netAmountPaise)} · Due:{" "}
                      <span className="font-semibold text-[#D6336C]">
                        {formatInrFromPaise(inv.balanceDuePaise)}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      status={inv.status}
                      tone={
                        inv.status === "paid"
                          ? "emerald"
                          : inv.status === "partial"
                            ? "amber"
                            : inv.status === "void"
                              ? "slate"
                              : "rose"
                      }
                    />
                    {inv.balanceDuePaise > 0 && inv.status !== "void" ? (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setPayingInvoice(inv)}
                        className="rounded-lg border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Wallet className="size-3" />
                        Pay
                      </Button>
                    ) : null}
                    <Button
                      asChild
                      size="xs"
                      variant="outline"
                      className="rounded-lg"
                    >
                      <Link href={`/billing/${inv.id}/print`}>
                        <Printer className="size-3" />
                        A4
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </GlassCard>
          )}

          {payments.length > 0 ? (
            <GlassCard variant="subtle" className="space-y-3">
              <h3 className="text-sm font-semibold text-[#1F1F1F]">
                Payment Receipts History ({payments.length})
              </h3>
              <div className="space-y-2">
                {payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#1F1F1F]">
                        {pay.receiptNumber}
                      </span>{" "}
                      <span className="text-[#6B7280]">
                        · {formatDisplayDate(pay.paymentDate)} ·{" "}
                        {pay.method.toUpperCase()}
                        {pay.upiReference ? ` (${pay.upiReference})` : ""}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatInrFromPaise(pay.amountPaise)}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}
        </TabsContent>
      </Tabs>

      <WhatsAppShareDialog
        open={Boolean(shareReport)}
        onOpenChange={(open) => {
          if (!open) setShareReport(null);
        }}
        report={shareReport}
        patientMobile={patient.mobileNormalized}
      />

      <RecordPaymentDialog
        key={payingInvoice?.id ?? "none"}
        open={Boolean(payingInvoice)}
        onOpenChange={(open) => {
          if (!open) setPayingInvoice(null);
        }}
        invoice={payingInvoice}
        onRecorded={() => {
          router.refresh();
        }}
      />
    </div>
  );
}
