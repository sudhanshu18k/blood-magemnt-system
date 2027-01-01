# LabSync — Application Routes & Major User Flows

---

## 1. Application Route Map

### 1.1 Public & Auth Routes
| Route | Access | Purpose |
|---|---|---|
| `/` | Public / Redirect | Clean LabSync landing/entry; signed-in clinic owners redirect to `/dashboard`, Super Admins to `/admin`, new users to `/onboarding`. |
| `/sign-in/[[...sign-in]]` | Public | Clerk sign-in page styled with Liquid Crystal Glass framing. |
| `/sign-up/[[...sign-up]]` | Public | Clerk sign-up page. |
| `/r/[token]` | Public (Token-gated) | Patient verified-report download/preview landing page (short-lived, revocable token). |

### 1.2 Onboarding & Clinic Lifecycle Gates
| Route | Access | Purpose |
|---|---|---|
| `/onboarding` | Authenticated (no clinic yet) | Single-step clinic setup (Clinic Name, Address, Contact Number, optional Logo). |
| `/clinic-status` | Authenticated (pending/suspended/deactivated) | Clear status screen + support request link when clinic is not `active`. |

### 1.3 Clinic Owner Workspace Routes (Protected + Active Clinic Required)
| Route | Module | Purpose |
|---|---|---|
| `/dashboard` | A | Today's operations overview (7 core KPIs, queues, low-stock alert, quick actions). |
| `/patients` | B | Patient directory, instant mobile-number lookup, Quick & Detailed registration modal/drawer. |
| `/patients/[patientId]` | C | Dedicated patient profile (demographics, allergies/meds/notes, histories, quick actions). |
| `/appointments` | D | Calendar & List view for Scheduled & Walk-in appointments + Convert to Test Order. |
| `/orders` | E, F | Test Orders list filtered by sample/result/verification/delivery status. |
| `/orders/new` | E | Create single or multi-test order (with optional patient quick-pick / creation). |
| `/orders/[orderId]` | E, F, G, H, I, K | Unified order workbench: Sample status updates, Result Entry, Draft PDF generation, External Verification upload, Verified Report preview/download & WhatsApp share. |
| `/billing` | J | Invoices list, outstanding balances, quick payment recording. |
| `/billing/[invoiceId]` | J | Invoice detail, line items, discount, append-only payment history, Record Payment modal. |
| `/billing/[invoiceId]/print` | J | Clean A4 print-friendly Invoice & Payment Receipt view. |
| `/inventory` | L | Inventory table, low-stock filter/alerts, add/edit item, manual stock adjustment modal. |
| `/settings` | M | Clinic profile settings, logo upload, submit Support Request to LabSync team. |
| `/settings/export` | N | One-click **Export All Data** ZIP generator & download status history. |

### 1.4 Super Admin Routes (Protected + `requireSuperAdmin()`)
| Route | Module | Purpose |
|---|---|---|
| `/admin` | O | Platform-wide clinic counts (total, active, pending, suspended, deactivated) & overview. |
| `/admin/clinics` | O | Registered clinics table with search & status filters. |
| `/admin/clinics/[clinicId]` | O | Clinic details, subscription status view, Activate / Suspend / Deactivate controls. |
| `/admin/activity` | O | Platform-level audit & activity log feed (no patient PHI). |
| `/admin/support` | O | Manage clinic support requests (`open`, `in_progress`, `resolved`). |

### 1.5 API Route Handlers (`/api/*`)
| Endpoint Prefix | Purpose |
|---|---|
| `GET /api/health` | Liveness check. |
| `POST /api/onboarding` | Atomic clinic creation + owner membership setup. |
| `GET/POST /api/patients`, `GET/PATCH /api/patients/[patientId]` | Patient lookup (mobile match), registration, profile & clinical notes update. |
| `GET/POST /api/appointments`, `PATCH /api/appointments/[id]`, `POST /api/appointments/[id]/convert` | Appointments CRUD & Convert-to-Order transaction. |
| `GET/POST /api/orders`, `GET /api/orders/[id]`, `PATCH /api/orders/[id]/sample`, `PUT /api/orders/[id]/results` | Order creation, per-test sample status, manual result entry + re-verification invalidation. |
| `POST /api/reports/draft`, `POST /api/reports/verify`, `GET /api/reports/[reportId]/download`, `POST/DELETE /api/reports/share` | Draft PDF generation, Final signed PDF + evidence upload, authorized downloads, WhatsApp token create/revoke. |
| `GET /api/r/[token]/pdf` | Public token-validated streaming of verified report PDF. |
| `GET/POST /api/billing/invoices`, `GET /api/billing/invoices/[id]`, `POST /api/billing/payments` | Invoice creation, details, immutable payment transactions. |
| `GET/POST /api/inventory`, `PATCH /api/inventory/[id]`, `POST /api/inventory/[id]/adjust` | Inventory CRUD + stock adjustment ledger. |
| `GET/PATCH /api/settings`, `POST/GET /api/settings/logo`, `POST /api/settings/support` | Clinic settings, logo upload/fetch, support requests. |
| `GET/POST /api/export`, `GET /api/export/[exportId]/download` | Complete clinic ZIP data export & download. |
| `GET /api/admin/overview`, `GET/PATCH /api/admin/clinics/[clinicId]`, `GET/PATCH /api/admin/support/[id]` | Super Admin platform management APIs. |

---

## 2. Major End-to-End User Flows

### Flow 1: Clinic Owner Sign-Up & Onboarding
1. Clinic owner signs up via Clerk (`/sign-up`).
2. Directed to `/onboarding` because `/userAccounts/{userId}` has no `activeClinicId`.
3. Owner fills **Clinic Name**, **Clinic Address**, **Contact Number**, and optionally uploads **Clinic Logo**.
4. `POST /api/onboarding` validates inputs via Zod, uploads logo (if present) to Firebase Storage, and executes a Firestore transaction creating:
   - `/clinics/{clinicId}`
   - `/clinics/{clinicId}/members/{userId}` (`role: 'owner'`)
   - `/userAccounts/{userId}` (`activeClinicId: clinicId`)
   - `/clinics/{clinicId}/counters/*`
   - `/platformAuditLogs` (`clinic.registered`)
5. Redirects to `/dashboard` (if `active`) or `/clinic-status` (if `pending` approval mode enabled).

### Flow 2: Walk-In / Patient Registration + Duplicate Mobile Match
1. Owner clicks **New Patient** or **Quick Walk-In** from Dashboard/Patients.
2. Enters **Mobile Number** (or checks *"Patient has no mobile number"*).
3. As owner types 10 digits, UI queries `/api/patients?mobile=9876543210` to match existing patients immediately.
   - If matched: shows existing patient card with 1-click **"Open Profile"** or **"Create Order for Existing Patient"**.
   - If no match (or no mobile number): owner enters Patient Name (+ optional Age/DOB, Gender, Address, Referring Doctor) and saves.
4. Patient receives sequential code `PAT-00001` and opens their `/patients/[patientId]` profile.

### Flow 3: Appointment Scheduling & Conversion to Test Order
1. Owner opens `/appointments` (Calendar or List view) and creates a `scheduled` appointment or `walk_in` entry for a patient.
2. When patient arrives, owner clicks **Convert to Test Order**.
3. `POST /api/appointments/[id]/convert` opens `/orders/new?appointmentId=...&patientId=...` (or creates a Visit + links `appointmentId`), owner enters one or more test names (e.g., `CBC`, `Lipid Profile`, `HbA1c`), submits -> creates `testOrder` (`ORD-YYYYMMDD-XXXX`) and marks appointment `completed`.

### Flow 4: Sample Tracking -> Result Entry -> Draft PDF -> External Verification -> Final Delivery (Critical Path)
1. **Sample Tracking:** On `/orders/[orderId]`, each test begins at `collected`. Owner manually updates each test (or all tests) through `collected` -> `processing` -> `completed`.
2. **Result Entry:** Owner expands each test item and enters parameter rows (`Parameter Name`, `Result Value`, `Unit`, `Reference Range`, `Comments`). No automated medical diagnosis is generated. Saves results (`resultStatus: 'entered'`).
3. **Draft PDF Generation:** Owner clicks **Generate Draft PDF**. Server generates a water-marked **`PENDING VERIFICATION`** Draft PDF into `clinics/{clinicId}/reports/drafts/...`, sets `overallVerificationStatus = 'pending_verification'`, and returns preview/download link.
4. **External Professional Review (Outside LabSync):** Owner downloads Draft PDF and sends it via WhatsApp/email to their consulting pathologist.
5. **Record Verification & Final Upload:** Pathologist reviews offline and sends back the signed PDF / approval. Owner opens the **Record Professional Verification** panel on `/orders/[orderId]`, fills:
   - Reviewer Full Name
   - Qualification (e.g., `MD Pathology`)
   - Verification Date
   - Uploads Signed Final PDF (mandatory) + optional separate approval evidence file/notes.
   Server validates PDF magic bytes, stores in `clinics/{clinicId}/reports/verified/...`, transitions order to `verified`, and writes an immutable verification & audit record.
6. **Manual WhatsApp Sharing:** Owner clicks **Share via WhatsApp**. Server generates a revocable 72-hour share token (`/r/[token]`). A preview modal displays the prefilled message + link; owner clicks **Open in WhatsApp** and manually sends.
7. **Correction / Re-verification Safety Flow:** If owner later edits *any* result parameter on an already drafted/verified order:
   - UI shows confirmation dialog warning that prior verification and active patient links will be invalidated.
   - Server atomically increments `resultRevision`, resets verification status to `reverification_required`, marks prior verified report `superseded`, revokes active share tokens, and records audit log.

### Flow 5: Flexible Manual Billing & Append-Only Partial Payments
1. From `/orders/[orderId]` or `/patients/[patientId]`, owner clicks **Create Invoice**.
2. Enters line item prices (or custom total) and optional discount in ₹ (converted accurately to integer paise).
3. Saves invoice (`status: 'unpaid'`).
4. Owner clicks **Record Payment** -> enters amount (full or partial), selects `Cash` or `UPI` (+ optional UPI ref) -> `POST /api/billing/payments` runs a transaction appending an immutable `payments` record (`RCPT-...`), recalculating `paidAmountPaise` & `balanceDuePaise`, updating invoice status (`partial` or `paid`), and updating `patient.totalOutstandingPaise`.
5. Owner opens `/billing/[invoiceId]/print` to print clean A4 Invoice or Receipt.

### Flow 6: Basic Inventory & Low-Stock Alert
1. Owner adds reagent/consumable items (`EDTA Tubes`, `Glucose Reagent`) with `availableQuantity` and `minimumStockQuantity`.
2. When stock drops to or below minimum via **Adjust Stock (`-` / `+`)**, `isLowStock` becomes `true`, displaying an alert pill on `/inventory` and `/dashboard`.

### Flow 7: Complete Clinic Data Export
1. Owner opens `/settings/export` and clicks **Export All Data (ZIP)**.
2. Server collects all clinic records (JSON + CSV) and original Draft + Verified PDFs from Firebase Storage, bundles them into a structured ZIP archive, logs the export event, and shows a **Ready to Download** button with summary counts.

### Flow 8: Super Admin Clinic Governance
1. Super Admin navigates to `/admin`.
2. Views platform KPI counts (`Total Clinics`, `Active`, `Pending`, `Suspended`, `Deactivated`), subscription status placeholders, platform activity logs, and support tickets.
3. Opens `/admin/clinics/[clinicId]` and clicks **Activate**, **Suspend** (with reason), or **Deactivate** (with confirmation modal).
4. Status updates immediately in Firestore and `/platformAuditLogs`, instantly taking effect on that clinic's next server request.
