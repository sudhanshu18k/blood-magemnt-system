import type { Timestamp } from "firebase-admin/firestore";

export type ClinicStatus = "pending" | "active" | "suspended" | "deactivated";
export type SubscriptionStatus =
  | "not_configured"
  | "trial"
  | "active"
  | "past_due";

export type ClinicMemberRole = "owner";
export type ClinicMemberStatus = "active" | "revoked";

export interface PlatformAdminDoc {
  clerkUserId: string;
  email: string;
  name: string;
  status: "active" | "revoked";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserAccountDoc {
  clerkUserId: string;
  email: string;
  fullName: string;
  activeClinicId: string | null;
  clinicIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClinicDoc {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  logoStoragePath: string | null;
  logoMimeType: string | null;
  logoUpdatedAt?: Timestamp | null;
  ownerClerkUserId: string;
  status: ClinicStatus;
  statusReason: string | null;
  statusUpdatedAt: Timestamp;
  statusUpdatedBy: string | null;
  subscriptionStatus: SubscriptionStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ClinicMemberDoc {
  clerkUserId: string;
  clinicId: string;
  role: ClinicMemberRole;
  status: ClinicMemberStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type PatientGender = "male" | "female" | "other" | "prefer_not_to_say";

export interface PatientDoc {
  id: string;
  patientCode: string;
  fullName: string;
  fullNameLower: string;
  hasMobile: boolean;
  mobileRaw: string | null;
  mobileNormalized: string | null;
  dateOfBirth: string | null; // YYYY-MM-DD
  ageYears: number | null;
  gender: PatientGender | null;
  address: string | null;
  referringDoctor: string | null;
  allergies: string | null;
  currentMedications: string | null;
  medicalNotes: string | null;
  totalOutstandingPaise: number;
  lastVisitAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PatientDTO {
  id: string;
  patientCode: string;
  fullName: string;
  hasMobile: boolean;
  mobileRaw: string | null;
  mobileNormalized: string | null;
  dateOfBirth: string | null;
  ageYears: number | null;
  gender: PatientGender | null;
  address: string | null;
  referringDoctor: string | null;
  allergies: string | null;
  currentMedications: string | null;
  medicalNotes: string | null;
  totalOutstandingPaise: number;
  lastVisitIso: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export type AppointmentVisitType = "scheduled" | "walk_in";
export type AppointmentStatus =
  | "scheduled"
  | "completed"
  | "cancelled"
  | "no_show";

export interface AppointmentDoc {
  id: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  visitType: AppointmentVisitType;
  scheduledDate: string; // YYYY-MM-DD (IST)
  scheduledTime: string; // HH:mm (24h)
  scheduledAt: Timestamp;
  status: AppointmentStatus;
  notes: string | null;
  convertedVisitId: string | null;
  convertedOrderId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AppointmentDTO {
  id: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  visitType: AppointmentVisitType;
  scheduledDate: string;
  scheduledTime: string;
  scheduledAtIso: string;
  status: AppointmentStatus;
  notes: string | null;
  convertedVisitId: string | null;
  convertedOrderId: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface VisitDoc {
  id: string;
  patientId: string;
  appointmentId: string | null;
  visitDate: string;
  visitType: AppointmentVisitType;
  orderIds: string[];
  invoiceIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type SampleStatus = "collected" | "processing" | "completed";
export type ResultStatus = "pending" | "partial" | "entered";
export type VerificationStatus =
  | "not_started"
  | "pending_verification"
  | "verified"
  | "reverification_required";

export interface TestParameterResult {
  parameterId: string;
  parameterName: string;
  resultValue: string;
  unit: string;
  referenceRange: string;
  comment: string | null;
}

export interface OrderTestItem {
  testItemId: string;
  catalogTestId: string | null;
  testName: string;
  sampleBarcode: string | null;
  sampleStatus: SampleStatus;
  sampleUpdatedAt: Timestamp;
  resultStatus: ResultStatus;
  resultUpdatedAt: Timestamp | null;
  verificationStatus: VerificationStatus;
  parameters: TestParameterResult[];
  testComment: string | null;
}

export interface OrderTestItemDTO {
  testItemId: string;
  catalogTestId: string | null;
  testName: string;
  sampleStatus: SampleStatus;
  sampleUpdatedAtIso: string;
  resultStatus: ResultStatus;
  resultUpdatedAtIso: string | null;
  verificationStatus: VerificationStatus;
  parameters: TestParameterResult[];
  testComment: string | null;
}

export type DeliveryStatus =
  | "not_ready"
  | "ready"
  | "shared_whatsapp"
  | "delivered";

export interface TestOrderDoc {
  id: string;
  orderNumber: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  appointmentId: string | null;
  visitId: string | null;
  referringDoctor: string | null;
  orderDate: string; // YYYY-MM-DD (IST)
  orderedAt: Timestamp;
  tests: OrderTestItem[];
  overallSampleStatus: SampleStatus;
  overallResultStatus: ResultStatus;
  overallVerificationStatus: VerificationStatus;
  latestDraftReportId: string | null;
  activeVerifiedReportId: string | null;
  deliveryStatus: DeliveryStatus;
  notes: string | null;
  resultRevision: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TestOrderDTO {
  id: string;
  orderNumber: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  appointmentId: string | null;
  visitId: string | null;
  referringDoctor: string | null;
  orderDate: string;
  orderedAtIso: string;
  tests: OrderTestItemDTO[];
  overallSampleStatus: SampleStatus;
  overallResultStatus: ResultStatus;
  overallVerificationStatus: VerificationStatus;
  latestDraftReportId: string | null;
  activeVerifiedReportId: string | null;
  deliveryStatus: DeliveryStatus;
  notes: string | null;
  resultRevision: number;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface DashboardKpisDTO {
  todayDateIst: string;
  todaysPatientsCount: number;
  todaysAppointmentsCount: number;
  testsInProgressCount: number;
  reportsPendingVerificationCount: number;
  reportsReadyForDeliveryCount: number;
  todaysRevenuePaise: number;
  outstandingPaymentsPaise: number;
}

export interface ClinicAuditLogDoc {
  id: string;
  actorUserId: string;
  entityType:
    | "patient"
    | "appointment"
    | "order"
    | "report"
    | "invoice"
    | "payment"
    | "inventory"
    | "settings"
    | "export";
  entityId: string;
  action: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}

export interface SupportRequestDoc {
  id: string;
  clinicId: string;
  clinicNameSnapshot: string;
  submittedByUserId: string;
  subject: string;
  category:
    | "technical"
    | "billing"
    | "verification_help"
    | "account"
    | "other";
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminNotes: string | null;
  resolvedByAdminId: string | null;
  resolvedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PlatformAuditLogDoc {
  id: string;
  actorUserId: string;
  actorType: "super_admin" | "clinic_owner" | "system";
  clinicId: string | null;
  action:
    | "clinic.registered"
    | "clinic.activated"
    | "clinic.suspended"
    | "clinic.deactivated"
    | "support.created"
    | "support.updated"
    | "export.requested";
  details: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}

export type ReportKind = "draft" | "verified";
export type ReportStatus =
  | "draft_pending_verification"
  | "verified"
  | "superseded";

export type ReportStorageMode = "firebase_storage" | "on_demand_draft";

export interface VerificationRecord {
  reviewerName: string;
  reviewerQualification: string;
  reviewerRegistrationNo: string | null;
  verifiedDate: string; // YYYY-MM-DD
  approvalNotes: string | null;
  evidenceStoragePath: string | null;
  evidenceMimeType: string | null;
  recordedByUserId: string;
  recordedAt: Timestamp;
}

export interface VerificationRecordDTO {
  reviewerName: string;
  reviewerQualification: string;
  reviewerRegistrationNo: string | null;
  verifiedDate: string;
  approvalNotes: string | null;
  hasEvidenceAttachment: boolean;
  recordedByUserId: string;
  recordedAtIso: string;
}

export interface DraftOrderSnapshot {
  clinicName: string;
  clinicAddress: string;
  clinicContact: string;
  orderNumber: string;
  orderDate: string;
  patientName: string;
  patientCode: string;
  patientAgeYears: number | null;
  patientGender: string | null;
  referringDoctor: string | null;
  tests: {
    testName: string;
    testComment: string | null;
    parameters: TestParameterResult[];
  }[];
}

export interface ReportDoc {
  id: string;
  orderId: string;
  orderNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  kind: ReportKind;
  status: ReportStatus;
  version: number;
  resultRevisionSnapshot: number;
  storageMode: ReportStorageMode;
  storagePath: string | null;
  draftSnapshot: DraftOrderSnapshot | null;
  fileName: string;
  fileSizeBytes: number;
  mimeType: "application/pdf";
  verification: VerificationRecord | null;
  supersededAt: Timestamp | null;
  supersededReason: string | null;
  createdByUserId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ReportDTO {
  id: string;
  orderId: string;
  orderNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  kind: ReportKind;
  status: ReportStatus;
  version: number;
  resultRevisionSnapshot: number;
  storageMode: ReportStorageMode;
  fileName: string;
  fileSizeBytes: number;
  verification: VerificationRecordDTO | null;
  supersededAtIso: string | null;
  supersededReason: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ReportShareTokenDoc {
  tokenHash: string;
  clinicId: string;
  patientId: string;
  orderId: string;
  reportId: string;
  reportVersion: number;
  createdByUserId: string;
  expiresAt: Timestamp;
  revokedAt: Timestamp | null;
  revokeReason: string | null;
  lastAccessedAt: Timestamp | null;
  accessCount: number;
  createdAt: Timestamp;
}

export interface ReportShareLinkDTO {
  tokenHash: string;
  reportId: string;
  shareUrl: string;
  whatsappUrl: string | null;
  prefilledMessage: string;
  hasMobile: boolean;
  expiresAtIso: string;
  createdAtIso: string;
}

export type InvoiceStatus = "unpaid" | "partial" | "paid" | "void";
export type PaymentMethod = "cash" | "upi";

export interface InvoiceLineItem {
  lineId: string;
  description: string;
  amountPaise: number;
}

export interface InvoiceDoc {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  orderId: string | null;
  orderNumberSnapshot: string | null;
  visitId: string | null;
  invoiceDate: string; // YYYY-MM-DD (IST)
  lineItems: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  netAmountPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  status: InvoiceStatus;
  notes: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientCodeSnapshot: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  orderId: string | null;
  orderNumberSnapshot: string | null;
  visitId: string | null;
  invoiceDate: string;
  lineItems: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  netAmountPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  status: InvoiceStatus;
  notes: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PaymentDoc {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  amountPaise: number;
  method: PaymentMethod;
  upiReference: string | null;
  paymentDate: string; // YYYY-MM-DD (IST)
  paidAt: Timestamp;
  notes: string | null;
  recordedByUserId: string;
  createdAt: Timestamp;
}

export interface PaymentDTO {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  amountPaise: number;
  method: PaymentMethod;
  upiReference: string | null;
  paymentDate: string;
  paidAtIso: string;
  notes: string | null;
  recordedByUserId: string;
  createdAtIso: string;
}

export interface InventoryItemDoc {
  id: string;
  name: string;
  nameLower: string;
  category: string;
  unit: string;
  availableQuantity: number;
  minimumStockQuantity: number;
  isLowStock: boolean;
  notes: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface InventoryItemDTO {
  id: string;
  name: string;
  category: string;
  unit: string;
  availableQuantity: number;
  minimumStockQuantity: number;
  isLowStock: boolean;
  notes: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface StockAdjustmentDoc {
  id: string;
  itemId: string;
  itemNameSnapshot: string;
  delta: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  adjustedByUserId: string;
  createdAt: Timestamp;
}

export interface StockAdjustmentDTO {
  id: string;
  itemId: string;
  itemNameSnapshot: string;
  delta: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  adjustedByUserId: string;
  createdAtIso: string;
}

export interface ClinicSettingsDTO {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  status: ClinicStatus;
  statusReason: string | null;
  subscriptionStatus: SubscriptionStatus;
  hasLogo: boolean;
  logoVersion: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export type ClinicNotificationKind = "low_stock" | "appointment";

export interface ClinicNotificationDTO {
  id: string;
  kind: ClinicNotificationKind;
  title: string;
  description: string;
  href: string;
  meta?: string;
}

export interface ClinicExportCountsDTO {
  patients: number;
  appointments: number;
  testOrders: number;
  testResults: number;
  draftReports: number;
  verifiedReports: number;
  invoices: number;
  payments: number;
  inventoryItems: number;
}

export interface ClinicExportJobDTO {
  id: string;
  requestedByUserId: string;
  status: "ready";
  fileName: string;
  zipSizeBytes: number;
  counts: ClinicExportCountsDTO;
  skippedStorageFilesCount: number;
  createdAtIso: string;
}

export interface AdminClinicSummaryDTO {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  ownerClerkUserId: string;
  ownerEmail: string | null;
  ownerName: string | null;
  status: ClinicStatus;
  statusReason: string | null;
  subscriptionStatus: SubscriptionStatus;
  hasLogo: boolean;
  createdAtIso: string;
  updatedAtIso: string;
  statusUpdatedAtIso: string;
}

export interface SupportRequestDTO {
  id: string;
  clinicId: string;
  clinicNameSnapshot: string;
  submittedByUserId: string;
  subject: string;
  category:
    | "technical"
    | "billing"
    | "verification_help"
    | "account"
    | "other";
  message: string;
  status: "open" | "in_progress" | "resolved";
  adminNotes: string | null;
  resolvedByAdminId: string | null;
  resolvedAtIso: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PlatformAuditLogDTO {
  id: string;
  actorUserId: string;
  actorType: "super_admin" | "clinic_owner" | "system";
  clinicId: string | null;
  action: PlatformAuditLogDoc["action"];
  details: Record<string, string | number | boolean | null>;
  createdAtIso: string;
}

export interface AdminClinicDetailDTO extends AdminClinicSummaryDTO {
  counts: {
    patients: number;
    appointments: number;
    testOrders: number;
    invoices: number;
  };
  supportRequests: SupportRequestDTO[];
  recentActivity: PlatformAuditLogDTO[];
}

export interface PlatformOverviewDTO {
  counts: {
    totalClinics: number;
    activeClinics: number;
    pendingClinics: number;
    suspendedClinics: number;
    deactivatedClinics: number;
    openSupportRequests: number;
  };
  recentClinics: AdminClinicSummaryDTO[];
  recentActivity: PlatformAuditLogDTO[];
}
