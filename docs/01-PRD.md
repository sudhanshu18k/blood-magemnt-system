# LabSync — Product Requirements Document (PRD)

**Version:** 1.0 (MVP)  
**Date:** 2027-01-01  
**Target Market:** Independent, single-person diagnostic clinics in India (blood testing focus)  
**Stack:** Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Clerk, Firebase Firestore & Storage (Admin SDK), Zod, React Hook Form, Vercel

---

## 1. Executive Summary & Vision

**LabSync** is a multi-tenant SaaS clinic operations platform purpose-built for independent, single-operator diagnostic and pathology collection/testing clinics in India. Today, small labs rely on paper registers, manual Word/Excel templates for blood test reports, scattered WhatsApp threads with external pathologists, and ad-hoc cash/UPI notebooks.

LabSync unifies daily clinic operations in a fast, airy, non-technical workspace:
- Patient registration & longitudinal medical profiles
- Scheduled appointments & walk-in management
- Flexible single-test and multi-test orders
- Simple 3-stage sample tracking
- Manual blood-test result entry (without automated medical diagnosis)
- Compliant external qualified professional verification workflow (Draft PDF -> External Review -> Signed Final PDF + Evidence)
- Manual billing (cash/UPI in integer paise), partial payments, and A4 print-friendly invoices/receipts
- Basic reagent & consumable inventory with low-stock alerts
- Manual, owner-reviewed WhatsApp report sharing via short-lived revocable secure links
- One-click complete clinic ZIP data export (JSON/CSV + original PDFs)
- Separate Super Admin platform dashboard for multi-tenant governance

---

## 2. Target Users & Personas

### 2.1 Primary User — Clinic Owner (Single Operator)
- **Profile:** Non-technical owner/technician managing front desk, phlebotomy/sample collection, test processing, billing, and report delivery alone.
- **Goals:** Register walk-in patients in <15 seconds, enter test orders without navigating complex catalogs, send draft reports to their consulting pathologist over WhatsApp/email, upload the signed report, collect Cash/UPI payments, and share final reports via WhatsApp.
- **Constraints:** Often works on a desktop/laptop at the reception counter and occasionally checks statuses from a mobile phone. Needs minimal clicks, clear status badges, and forgiving quick-search.

### 2.2 External Qualified Professional — Consulting Pathologist / Doctor *(Out-of-Band Actor)*
- **Profile:** Qualified MBBS/MD Pathologist or authorized signatory who reviews results remotely outside LabSync.
- **Interaction:** Does **not** have a LabSync login in the MVP. Receives the Draft PDF (watermarked `PENDING VERIFICATION`) from the clinic owner via WhatsApp or email, reviews it offline, and returns a signed/approved PDF (or signed approval evidence) to the clinic owner.
- **Compliance Boundary:** LabSync never treats a report as professionally verified based solely on an owner's button click; it requires uploading the signed/approved Final PDF plus reviewer identity, qualification, verification date, and supporting evidence metadata.

### 2.3 Platform Administrator — LabSync Super Admin
- **Profile:** SaaS platform owner managing onboarding, clinic lifecycle (activation, suspension, deactivation), platform counts, basic operational activity, and clinic support requests.
- **Security Boundary:** Completely separated from clinic tenant portals; verified strictly on the server.

### 2.4 Out-of-Scope Users (Postponed Beyond MVP)
- Additional clinic staff/technicians/receptionists with RBAC
- Patients logging into a self-service patient portal

---

## 3. Functional Requirements by Module

### Module A: Clinic Dashboard (`/dashboard`)
Daily command center focused on immediate operational state (no complex BI charts in MVP):
- **KPI Summary Cards:**
  - Today's Patients (distinct patients seen/registered today)
  - Today's Appointments (scheduled + walk-ins for today)
  - Tests in Progress (tests with sample status `collected` or `processing`, or awaiting result entry)
  - Reports Pending Verification (orders/reports with draft generated awaiting external professional sign-off)
  - Reports Ready for Delivery (verified reports ready to share/deliver)
  - Today's Revenue (payments collected today in INR ₹)
  - Outstanding Payments (total unpaid/partial invoice balance due in INR ₹)
- **Focused Action Queues:** Today's upcoming appointments/walk-ins, tests needing attention, low-stock inventory alert banner, and 1-click quick actions (`New Patient`, `New Walk-in`, `New Test Order`, `Record Payment`).

### Module B: Patient Management (`/patients`)
- **Quick Registration:** Patient Name + Mobile Number (normalized to Indian 10-digit mobile format).
- **Optional Fields:** Date of Birth *or* Age (supporting age-only entry when DOB is unknown), Gender (`male` | `female` | `other` | `prefer_not_to_say`), Address, Referring Doctor.
- **Duplicate Prevention & Matching:** Real-time lookup by normalized mobile number before creating a duplicate record; allows selecting an existing patient if matched.
- **Patients Without Mobile Numbers:** Supported explicitly (`hasMobile: false`, `mobileNormalized: null`); WhatsApp share gracefully prompts or falls back to secure link copy/print.

### Module C: Patient Profile (`/patients/[patientId]`)
Dedicated longitudinal patient view:
- **Personal Details:** Editable demographics and referring doctor.
- **Clinical Context:** Allergies, Current Medications, Relevant Medical Notes.
- **Histories:**
  - Appointment history
  - Test-order history
  - Test results overview
  - Verified PDF reports (preview/download/share)
  - Invoice history & Payment history
  - Aggregate Outstanding Balance
- **Quick Actions:** Create Test Order, Schedule Appointment, View Reports, Record Payment.

### Module D: Appointments (`/appointments`)
- **Modes:** Scheduled appointments and Walk-ins.
- **Statuses:** `scheduled`, `completed`, `cancelled`, `no_show`.
- **Creation:** Date, time, visit type (`scheduled` / `walk_in`), patient selection or inline quick registration, optional notes.
- **Views:** Calendar view (day/week/month) and filterable List view.
- **Visit & Order Conversion:** 1-click "Convert to Test Order" creates a linked Visit + pre-populated Test Order (carrying `patientId` and `appointmentId`) and updates the appointment status to `completed`.

### Module E: Test Orders (`/orders`)
- **Flexibility:** Supports single-test orders and multi-test orders in a single order record.
- **No Catalog Dependency:** Owner enters test names directly (optionally aided by lightweight suggestions from previously ordered tests in the clinic, without a catalog admin module).
- **Data Model Extensibility:** Each order item reserves an optional `catalogTestId: string | null` and parameter schema for future test catalog expansion.
- **Order Fields:** Unique readable Order Number (`ORD-YYYYMMDD-XXXX`) + internal ID, `patientId`, `orderDate`, `tests[]`, and computed overall statuses (`sampleStatus`, `resultStatus`, `verificationStatus`).
- **Per-Test Independence:** Every test item inside a multi-test order maintains its own `sampleStatus`, `resultStatus`, and `verificationStatus`.

### Module F: Sample Tracking
- **Statuses (Linear + Manual):** `collected` -> `processing` -> `completed`.
- **Controls:** Owner manually updates status per test item (with optional "Update all tests in order" shortcut).
- **Exclusion:** No barcode or QR label printing in MVP.

### Module G: Test Result Entry
- **Manual Entry:** Per test inside an order, owner enters dynamic parameter rows:
  - Test Name (inherited/editable)
  - Parameter Name (e.g., Hemoglobin)
  - Result Value (string-friendly for numeric & qualitative results, e.g., `13.6`, `Non-Reactive`)
  - Unit (e.g., `g/dL`)
  - Reference Range (e.g., `13.0 - 17.0`)
  - Optional Comments (per parameter and/or per test)
- **Medical Safety Guardrail:** LabSync MUST NOT generate automated clinical interpretations, abnormality flags claiming a medical diagnosis, or diagnostic recommendations.

### Module H: Professional Report Verification (Critical Compliance Workflow)
Strict 6-step verification lifecycle:
1. Owner enters test results (`resultStatus: 'entered'`).
2. System generates a **Draft PDF** explicitly watermarked/bannered **`PENDING VERIFICATION — NOT FOR CLINICAL RELEASE`** (`verificationStatus: 'pending_verification'`).
3. Owner downloads and shares the Draft PDF externally with a qualified doctor/pathologist via WhatsApp or email.
4. External professional reviews and signs/approves outside LabSync.
5. Owner records verification in LabSync by uploading the **signed/approved Final PDF** along with:
   - Reviewer Name (Identity)
   - Reviewer Qualification (e.g., `MD Pathology`, registration number optional)
   - Verification Date
   - Supporting Approval Evidence (notes/reference + optional supporting evidence file such as signed email/message screenshot if separate from the signed Final PDF)
6. Report transitions to `verified`, unlocking patient viewing/delivery and WhatsApp sharing.

**Non-Negotiable Rules:**
- Clicking an approve button without uploading the signed Final PDF and reviewer metadata is forbidden.
- Draft PDFs can never be exposed via patient share links or represented as verified reports.
- **Result Correction Invalidation:** Editing any test result after draft generation or verification automatically transitions verification status back to `reverification_required` (requiring renewed draft generation + renewed external professional verification), marks any prior verified report `superseded` (retained in audit history), and immediately revokes active patient share links for the superseded report.
- Immutable audit trail captures all verification transitions with timestamps and actor user IDs.

### Module I: PDF Reports (`/reports`)
- **Capabilities:** Draft PDF generation, Final Verified PDF upload (PDF MIME + magic-byte validated), private cloud storage, authorized preview & download, patient & test-order association.
- **File Separation:** Draft PDFs (`clinics/{clinicId}/reports/drafts/...`) and Final Verified PDFs (`clinics/{clinicId}/reports/verified/...`) are stored in strictly separate paths and typed records.
- **Visual Design Deferral:** Per Section 5.I, the final clinical report visual template is **not invented or finalized in MVP planning**. Phase 3 implements a clean, clearly marked structural Draft PDF layout isolated behind a modular template interface so the user's separately provided final report design reference can be dropped in cleanly.

### Module J: Billing & Payments (`/billing`)
- **Manual Billing:** Flexible creation per test order/visit or standalone patient bill. Owner specifies line items/custom total and optional discount.
- **Currency Integrity:** All monetary values stored as **integer paise** (`100 paise = ₹1`).
- **Payments:** Full or partial payments via `cash` or `upi` (with optional UPI transaction reference).
- **Append-Only Payment Ledger:** New payments append immutable records (`payments` subcollection/collection) and recalculate invoice `paidAmountPaise` and `balanceDuePaise` inside a Firestore transaction. Previous payment records are never overwritten.
- **Outputs:** A4 print-friendly invoice and payment receipt views (`@media print` calibrated for A4).

### Module K: WhatsApp Sharing
- **Manual Only:** Generates a `wa.me` deep link with prefilled message containing clinic name, patient name, order reference, and short-lived revocable report URL.
- **Owner Review:** Displayed in a modal/preview drawer; owner edits/reviews if desired and manually clicks **Open in WhatsApp** and presses Send inside WhatsApp.
- **Gating:** Only available for `verified` (non-superseded) reports. If patient has no mobile number, displays link copy option and notice.

### Module L: Basic Inventory (`/inventory`)
- **Operations:** Add item, edit item, view `availableQuantity` and `minimumStockQuantity`, filter low-stock items (`availableQuantity <= minimumStockQuantity`), manual stock adjustments (`+` / `-`) with reason.
- **Alerts:** Highlighted low-stock badges on Inventory page and Dashboard.
- **Exclusions:** No suppliers, purchase orders, or batch/expiry tracking in MVP.

### Module M: Clinic Settings (`/settings`)
- **Profile:** Clinic Name, Clinic Address, Contact Number, Clinic Logo upload (PNG/JPEG/WebP validated, stored in private Firebase Storage and served securely via authorized endpoint/signed URL).
- **Support:** Simple "Submit Support Request" drawer/form routed to Super Admin dashboard.

### Module N: Complete Data Export (`/settings/export`)
- **Owner-Controlled One-Click ZIP Export:**
  - Patient records (`patients.json`, `patients.csv`)
  - Appointments (`appointments.json`, `appointments.csv`)
  - Test orders & items (`test_orders.json`, `test_orders.csv`)
  - Test results (`test_results.json`, `test_results.csv`)
  - Draft reports metadata + original PDFs (`reports/drafts/*.pdf`)
  - Verified reports metadata + original PDFs (`reports/verified/*.pdf`)
  - Invoices (`invoices.json`, `invoices.csv`)
  - Payments (`payments.json`, `payments.csv`)
  - Inventory (`inventory.json`, `inventory.csv`)
  - Clinic settings (`clinic_settings.json`)
  - Export `manifest.json`
- **Security & UX:** Strictly exports only the authenticated clinic's data, logs an audit entry, and surfaces clear status (`preparing` -> `ready` -> `download` / `failed`).

### Module O: Super Admin Dashboard (`/admin`)
- **Protected Area:** Accessible only to server-verified platform administrators.
- **Features:**
  - View registered clinics & account details
  - Activate, Suspend, or Deactivate clinics (with audit reason)
  - Platform-wide clinic counts (total, active, pending, suspended, deactivated)
  - Basic platform activity feed (clinic registrations, status changes, export events, support tickets — privacy-first without exposing patient PHI)
  - Manage support requests (`open`, `in_progress`, `resolved`)
  - View `subscriptionStatus` field (placeholder/extensible schema field; no payment gateway in MVP)

---

## 4. Non-Functional & UI Design Requirements

### 4.1 Liquid Crystal Glass UI Design System
- **Aesthetic:** Bright, airy, premium medical-tech interface inspired by Apple glass UI. **No dark mode and no cyberpunk aesthetics.**
- **Visual Primitives:**
  - Soft bright gradient canvas (`#F4FAFF` -> `#EBF5FF` -> `#ECFEFF`) with subtle abstract blurred liquid mesh shapes in the background.
  - Frosted glass panels (`backdrop-blur-xl`, `bg-white/70`, crisp `border-white/60`, subtle multi-layered soft shadow).
  - Consistent `rounded-2xl` corners across cards, modals, sidebar navigation, and containers.
  - Blue and aqua gradient highlights (`sky-500` to `cyan-400` / `teal-400`) for primary CTAs, active nav pills, and key indicators.
  - Glass sidebar navigation on desktop; responsive glass drawer / header bar on mobile/tablet.
  - Smooth transitions (`duration-200 ease-out`) with `prefers-reduced-motion` support.
- **Operational Ergonomics:** Desktop & mobile responsive, crisp tabular numerals (`tabular-nums`) for INR amounts and lab values, accessible ARIA labels, clear empty/loading/error states, and confirmation dialogs for destructive or irreversible actions.

### 4.2 Reliability, Security & Performance
- **Fast Loading:** Server Components for initial data hydration, indexed Firestore queries, bounded pagination.
- **Zero-Trust Multi-Tenancy:** Strict server-side authorization; zero direct client access to Firestore or Storage.
- **Financial & Clinical Integrity:** Firestore transactions for invoice/payment totals, order verification state transitions, and stock adjustments.

---

## 5. Explicitly Postponed Features & Extensibility Hooks

| Postponed Feature | MVP Exclusion | Extensibility Built Into Schema |
|---|---|---|
| Subscriptions & renewals | No Stripe/Razorpay integration | `clinics.subscriptionStatus` & `planTier` fields reserved |
| Patient portal | No patient login | `patients.portalUserId: null` reserved; share links use revocable tokens |
| Advanced test catalog | Free-text test & parameter entry | `orderTests.catalogTestId: null` & structured `parameters[]` |
| Data import / migration | Manual entry only | Deterministic normalized fields (`mobileNormalized`, external refs) |
| Barcode / QR labels | No label printing | `orderTests.sampleBarcode: null` optional placeholder |
| Daily closing reports | Daily KPI summary only | Timestamped immutable `payments` allow future EOD aggregation |
| WhatsApp Business API | Manual `wa.me` prefilled links | `shareEvents` schema supports future delivery provider status |
| Advanced analytics | Simple counts & totals | Clean normalized timestamps & status fields |
| Complex inventory / suppliers | Stock count + low-stock alert | Separate `inventoryItems` & `stockAdjustments` logs |
| Multi-staff RBAC | Single clinic owner only | `clinicMembers/{clerkUserId}` supports `role` expansion |
| Lab machine integrations | Manual entry only | `testResults.source: 'manual'` extensible enum |

---

## 6. Key Product Decisions & Open Confirmation Points

1. **Initial Clinic Onboarding Status (`pending` vs `active`):**
   - To balance zero-friction clinic self-onboarding with the Super Admin "Activate clinic" control, the recommended MVP default is: clinics register into `active` (or configurable via `CLINIC_AUTO_ACTIVATE=true|false` environment toggle) while Super Admin can suspend/deactivate any clinic and activate `pending`, `suspended`, or `deactivated` clinics. *Confirmation requested before Phase 1 coding.*
2. **Final PDF Report Design Reference:**
   - Per Section 5.I, the final PDF report visual layout will remain unfinalized until the product owner provides the design reference. Phase 3 will isolate Draft PDF rendering into a clean replaceable template module.
3. **Clerk Authentication Mode:**
   - Standard Clerk Sign-In/Sign-Up + server-verified Firestore `clinicMembers` mapping (rather than forcing Clerk Organizations UI onto non-technical single-person clinic owners), preserving clean extensibility for future multi-staff roles.
