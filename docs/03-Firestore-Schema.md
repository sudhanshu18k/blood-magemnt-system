# LabSync — Firestore Database Schema

**Database:** Cloud Firestore (Native Mode)  
**Access Policy:** Server-only via Firebase Admin SDK (`allow read, write: if false;` in Firestore Security Rules)  
**Money Representation:** Integer **paise** (`number`, e.g., ₹450.00 = `45000`)  
**Timestamps:** Firestore `Timestamp` (`createdAt`, `updatedAt`)

---

## 1. Collection Hierarchy Overview

```text
/platformAdmins/{clerkUserId}                # Super Admin allowlist (server-managed)
/userAccounts/{clerkUserId}                  # Maps Clerk user -> clinic membership(s)
/reportShareTokens/{tokenHash}               # Short-lived revocable public report share index
/supportRequests/{requestId}                 # Clinic support tickets visible to Super Admin
/platformAuditLogs/{logId}                   # Platform-level lifecycle & Super Admin logs

/clinics/{clinicId}                          # Root tenant document
  ├── /members/{clerkUserId}                 # Clinic membership (extensible for future staff roles)
  ├── /counters/{counterName}                # Atomic sequential IDs (PAT, ORD, INV, RCPT)
  ├── /patients/{patientId}                  # Patient records + allergies/meds/notes
  ├── /appointments/{appointmentId}          # Scheduled & walk-in appointments
  ├── /visits/{visitId}                      # Lightweight patient visit linking appt <-> order <-> bill
  ├── /testOrders/{orderId}                  # Test orders with embedded test items & result parameters
  ├── /reports/{reportId}                    # Draft & Verified PDF metadata + verification history
  ├── /invoices/{invoiceId}                  # Manual invoices (integer paise totals & balances)
  ├── /payments/{paymentId}                  # Append-only immutable payment records
  ├── /inventoryItems/{itemId}               # Reagents & consumables inventory
  ├── /stockAdjustments/{adjustmentId}       # Immutable stock change ledger
  ├── /dataExports/{exportId}                # ZIP export jobs & statuses
  └── /auditLogs/{logId}                     # Clinic-scoped audit trail (verification, edits, exports)
```

### Why Tenant Subcollections under `/clinics/{clinicId}/...`?
1. **Natural Tenant Boundary:** Every document path physically encodes `clinicId`, making cross-tenant data leakage structurally impossible when queries start from `db.collection('clinics').doc(verifiedClinicId)`.
2. **Clean Complete Data Export:** Exporting all clinic data simply iterates the known subcollections under `/clinics/{verifiedClinicId}`.
3. **Zero Ambiguity:** Even if an entity ID is guessed by an attacker, querying under a different `clinicId` returns Not Found.

---

## 2. Document Schemas (TypeScript Definitions)

### 2.1 Root Platform Collections

#### `/platformAdmins/{clerkUserId}`
```ts
export interface PlatformAdminDoc {
  clerkUserId: string;
  email: string;
  name: string;
  status: 'active' | 'revoked';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/userAccounts/{clerkUserId}`
```ts
export interface UserAccountDoc {
  clerkUserId: string;
  email: string;
  fullName: string;
  activeClinicId: string | null;
  clinicIds: string[];             // Extensible for multi-clinic future
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/reportShareTokens/{tokenHash}` *(Doc ID = SHA-256 hex of raw URL token)*
```ts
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
```

#### `/supportRequests/{requestId}`
```ts
export interface SupportRequestDoc {
  id: string;
  clinicId: string;
  clinicNameSnapshot: string;
  submittedByUserId: string;
  subject: string;
  category: 'technical' | 'billing' | 'verification_help' | 'account' | 'other';
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminNotes: string | null;
  resolvedByAdminId: string | null;
  resolvedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/platformAuditLogs/{logId}`
```ts
export interface PlatformAuditLogDoc {
  id: string;
  actorUserId: string;
  actorType: 'super_admin' | 'clinic_owner' | 'system';
  clinicId: string | null;
  action:
    | 'clinic.registered'
    | 'clinic.activated'
    | 'clinic.suspended'
    | 'clinic.deactivated'
    | 'support.updated'
    | 'export.requested';
  details: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}
```

---

### 2.2 Tenant Root & Members

#### `/clinics/{clinicId}`
```ts
export type ClinicStatus = 'pending' | 'active' | 'suspended' | 'deactivated';

export interface ClinicDoc {
  id: string;
  name: string;
  address: string;
  contactNumber: string;
  logoStoragePath: string | null;
  logoMimeType: string | null;
  ownerClerkUserId: string;
  status: ClinicStatus;
  statusReason: string | null;
  statusUpdatedAt: Timestamp;
  statusUpdatedBy: string | null;
  subscriptionStatus: 'not_configured' | 'trial' | 'active' | 'past_due'; // Postponed billing hook
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/members/{clerkUserId}`
```ts
export interface ClinicMemberDoc {
  clerkUserId: string;
  clinicId: string;
  role: 'owner';                   // Extensible union later: 'owner' | 'technician' | 'receptionist'
  status: 'active' | 'revoked';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/counters/{counterName}`
```ts
// counterName: 'patients' | 'orders' | 'invoices' | 'receipts'
export interface CounterDoc {
  name: string;
  seq: number;
  updatedAt: Timestamp;
}
```

---

### 2.3 Core Clinical & Operational Subcollections

#### `/clinics/{clinicId}/patients/{patientId}`
```ts
export interface PatientDoc {
  id: string;
  patientCode: string;             // e.g. "PAT-00042"
  fullName: string;
  fullNameLower: string;           // For prefix search
  hasMobile: boolean;
  mobileRaw: string | null;
  mobileNormalized: string | null; // 10-digit normalized Indian number, e.g. "9876543210"
  dateOfBirth: string | null;      // ISO YYYY-MM-DD if known
  ageYears: number | null;         // Used when DOB not provided or computed display fallback
  gender: 'male' | 'female' | 'other' | 'prefer_not_to_say' | null;
  address: string | null;
  referringDoctor: string | null;
  allergies: string | null;
  currentMedications: string | null;
  medicalNotes: string | null;
  totalOutstandingPaise: number;   // Maintained via billing transactions
  lastVisitAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/appointments/{appointmentId}`
```ts
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

export interface AppointmentDoc {
  id: string;
  patientId: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  visitType: 'scheduled' | 'walk_in';
  scheduledDate: string;           // YYYY-MM-DD (clinic local IST date)
  scheduledTime: string;           // HH:mm (24h)
  scheduledAt: Timestamp;          // Combined UTC timestamp for range sorting
  status: AppointmentStatus;
  notes: string | null;
  convertedVisitId: string | null;
  convertedOrderId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/visits/{visitId}`
```ts
export interface VisitDoc {
  id: string;
  patientId: string;
  appointmentId: string | null;
  visitDate: string;               // YYYY-MM-DD
  visitType: 'scheduled' | 'walk_in';
  orderIds: string[];
  invoiceIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/testOrders/{orderId}`
```ts
export type SampleStatus = 'collected' | 'processing' | 'completed';
export type ResultStatus = 'pending' | 'partial' | 'entered';
export type VerificationStatus =
  | 'not_started'
  | 'pending_verification'
  | 'verified'
  | 'reverification_required';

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
  catalogTestId: string | null;    // Reserved for future test catalog
  testName: string;
  sampleBarcode: string | null;    // Postponed barcode hook
  sampleStatus: SampleStatus;
  sampleUpdatedAt: Timestamp;
  resultStatus: ResultStatus;
  resultUpdatedAt: Timestamp | null;
  verificationStatus: VerificationStatus;
  parameters: TestParameterResult[];
  testComment: string | null;
}

export interface TestOrderDoc {
  id: string;
  orderNumber: string;             // e.g. "ORD-20270101-0001"
  patientId: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  appointmentId: string | null;
  visitId: string | null;
  referringDoctor: string | null;
  orderDate: string;               // YYYY-MM-DD
  orderedAt: Timestamp;
  tests: OrderTestItem[];          // Individual test items with independent statuses
  overallSampleStatus: SampleStatus;
  overallResultStatus: ResultStatus;
  overallVerificationStatus: VerificationStatus;
  latestDraftReportId: string | null;
  activeVerifiedReportId: string | null;
  deliveryStatus: 'not_ready' | 'ready' | 'shared_whatsapp' | 'delivered';
  notes: string | null;
  resultRevision: number;          // Increments on any result edit; forces re-verification
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/reports/{reportId}`
```ts
export type ReportKind = 'draft' | 'verified';
export type ReportStatus = 'draft_pending_verification' | 'verified' | 'superseded';

export interface VerificationRecord {
  reviewerName: string;
  reviewerQualification: string;
  reviewerRegistrationNo: string | null;
  verifiedDate: string;            // YYYY-MM-DD
  approvalNotes: string | null;
  evidenceStoragePath: string | null;
  evidenceMimeType: string | null;
  recordedByUserId: string;
  recordedAt: Timestamp;
}

export interface ReportDoc {
  id: string;
  orderId: string;
  orderNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  kind: ReportKind;                // Draft & Final files strictly separated
  status: ReportStatus;
  version: number;
  resultRevisionSnapshot: number;
  storagePath: string;             // clinics/{id}/reports/drafts/... OR .../verified/...
  fileName: string;
  fileSizeBytes: number;
  mimeType: 'application/pdf';
  verification: VerificationRecord | null; // Non-null ONLY when kind === 'verified'
  supersededAt: Timestamp | null;
  supersededReason: string | null;
  createdByUserId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

---

### 2.4 Billing, Inventory, Exports & Audit

#### `/clinics/{clinicId}/invoices/{invoiceId}`
```ts
export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'void';

export interface InvoiceLineItem {
  lineId: string;
  description: string;
  amountPaise: number;
}

export interface InvoiceDoc {
  id: string;
  invoiceNumber: string;           // e.g. "INV-20270101-0001"
  patientId: string;
  patientNameSnapshot: string;
  patientMobileSnapshot: string | null;
  orderId: string | null;
  visitId: string | null;
  invoiceDate: string;             // YYYY-MM-DD
  lineItems: InvoiceLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  netAmountPaise: number;          // subtotalPaise - discountPaise (>= 0)
  paidAmountPaise: number;         // Sum of immutable payments
  balanceDuePaise: number;         // netAmountPaise - paidAmountPaise
  status: InvoiceStatus;
  notes: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/payments/{paymentId}` *(Append-Only)*
```ts
export interface PaymentDoc {
  id: string;
  receiptNumber: string;           // e.g. "RCPT-20270101-0001"
  invoiceId: string;
  invoiceNumberSnapshot: string;
  patientId: string;
  patientNameSnapshot: string;
  amountPaise: number;             // Positive integer paise
  method: 'cash' | 'upi';
  upiReference: string | null;
  paymentDate: string;             // YYYY-MM-DD
  paidAt: Timestamp;
  notes: string | null;
  recordedByUserId: string;
  createdAt: Timestamp;            // Never updated or overwritten
}
```

#### `/clinics/{clinicId}/inventoryItems/{itemId}`
```ts
export interface InventoryItemDoc {
  id: string;
  name: string;
  nameLower: string;
  category: string;                // e.g. "Reagents", "Vacutainers", "Consumables"
  unit: string;                    // e.g. "pcs", "box", "mL"
  availableQuantity: number;
  minimumStockQuantity: number;
  isLowStock: boolean;             // Derived on write: availableQuantity <= minimumStockQuantity
  notes: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

#### `/clinics/{clinicId}/stockAdjustments/{adjustmentId}` *(Append-Only)*
```ts
export interface StockAdjustmentDoc {
  id: string;
  itemId: string;
  itemNameSnapshot: string;
  delta: number;                   // Positive or negative
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  adjustedByUserId: string;
  createdAt: Timestamp;
}
```

#### `/clinics/{clinicId}/dataExports/{exportId}`
```ts
export interface DataExportDoc {
  id: string;
  status: 'preparing' | 'ready' | 'failed';
  storagePath: string | null;
  fileSizeBytes: number | null;
  recordCounts: Record<string, number> | null;
  errorMessage: string | null;
  requestedByUserId: string;
  expiresAt: Timestamp | null;
  createdAt: Timestamp;
  completedAt: Timestamp | null;
}
```

#### `/clinics/{clinicId}/auditLogs/{logId}` *(Append-Only)*
```ts
export interface ClinicAuditLogDoc {
  id: string;
  actorUserId: string;
  entityType: 'patient' | 'appointment' | 'order' | 'report' | 'invoice' | 'payment' | 'inventory' | 'settings' | 'export';
  entityId: string;
  action: string;                  // e.g. "report.draft_generated", "report.verified", "order.result_edited_reverification_required"
  metadata: Record<string, string | number | boolean | null>;
  createdAt: Timestamp;
}
```

---

## 3. Required Firestore Composite Indexes

To support fast Clinic Dashboard, Orders, Appointments, and Billing queries without in-memory table scans:
1. `patients`: `(mobileNormalized ASC)` (exact phone match), `(fullNameLower ASC)`
2. `appointments`: `(scheduledDate ASC, scheduledTime ASC)`, `(status ASC, scheduledAt DESC)`, `(patientId ASC, scheduledAt DESC)`
3. `testOrders`: `(orderDate DESC, orderedAt DESC)`, `(overallVerificationStatus ASC, orderedAt DESC)`, `(patientId ASC, orderedAt DESC)`, `(deliveryStatus ASC, orderedAt DESC)`
4. `reports`: `(orderId ASC, createdAt DESC)`, `(patientId ASC, createdAt DESC)`, `(kind ASC, status ASC, createdAt DESC)`
5. `invoices`: `(status ASC, createdAt DESC)`, `(patientId ASC, createdAt DESC)`
6. `payments`: `(paymentDate DESC, paidAt DESC)`, `(patientId ASC, paidAt DESC)`, `(invoiceId ASC, paidAt DESC)`
7. `inventoryItems`: `(isLowStock DESC, nameLower ASC)`
8. `clinics` (root): `(status ASC, createdAt DESC)`
9. `supportRequests` (root): `(status ASC, createdAt DESC)`, `(clinicId ASC, createdAt DESC)`
