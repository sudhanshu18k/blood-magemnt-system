# LabSync — Phased Implementation Plan

**Execution Rule:** Build strictly one phase at a time with working functionality, Zod validation, server-side authorization, typechecking, build verification, and tests before advancing to the next phase.

---

## Prerequisites Before Phase 1
- **Accounts & Credentials Needed:**
  - Clerk application keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`)
  - Firebase project with Firestore Native Mode & Firebase Storage bucket enabled
  - Firebase Admin SDK service account JSON / environment variables (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`)
  - Super Admin bootstrap Clerk User ID (`SUPER_ADMIN_CLERK_USER_IDS`)
- **Open Product Confirmation Items:**
  1. Initial clinic onboarding status (`active` self-serve vs `pending` requiring Super Admin activation — configurable via `CLINIC_AUTO_ACTIVATE`).
  2. Final PDF report visual design reference (needed before finalizing clinical report layout in Phase 3; Phase 3 Draft PDF uses an isolated modular template until provided).

---

## Phase 1 — Foundation & Multi-Tenant Skeleton
**Goal:** Bootable Next.js App Router app with Liquid Crystal Glass UI shell, Clerk Auth, Firebase Admin SDK, strict tenant isolation, onboarding, and Clinic Settings.

### Tasks
1. Initialize Next.js (App Router, TypeScript, Tailwind CSS) & configure `shadcn/ui`.
2. Implement Liquid Crystal Glass design tokens, `LiquidBackdrop`, `GlassCard`, `GlassSidebar` / `ClinicShell`, and font setup.
3. Configure `@clerk/nextjs`, `src/proxy.ts` route matcher, `/sign-in`, `/sign-up`, and `ClerkProvider`.
4. Set up `firebase-admin` singleton (`src/lib/firebase/admin.ts`) and storage helper (`src/lib/firebase/storage.ts`), plus `firestore.rules` & `storage.rules` (default-deny).
5. Build `requireClinicContext()` and `requireSuperAdmin()` guards with zero-trust server resolution.
6. Implement Clinic Onboarding (`/onboarding` + `POST /api/onboarding` atomic transaction).
7. Implement Clinic Status Gate (`/clinic-status` for `pending`, `suspended`, `deactivated`).
8. Implement Clinic Settings (`/settings` — clinic name, address, contact, logo upload/serving).

### Phase 1 Exit & Verification Gate
- TypeScript compiles cleanly (`tsc --noEmit`), Next.js production build passes.
- Unit tests pass for `requireClinicContext()`, tenant isolation checks, and Zod onboarding/settings schemas.
- Verified end-to-end: Sign up -> Onboard -> Settings update + logo upload -> Unauthorized API call rejected (`401`/`403`) -> Client-injected `clinicId` ignored.

---

## Phase 2 — Daily Clinic Operations
**Goal:** Core daily reception and phlebotomy workflows — Dashboard, Patients, Patient Profiles, Appointments, Test Orders, and Sample Tracking.

### Tasks
1. **Patients (`/patients`, `/api/patients`):**
   - Quick & detailed registration, 10-digit Indian mobile normalization, real-time duplicate mobile matching, and patients-without-mobile support.
2. **Patient Profile (`/patients/[patientId]`):**
   - Personal details, allergies/medications/medical notes editor, tabbed history views, and quick-action buttons.
3. **Appointments (`/appointments`, `/api/appointments`):**
   - Scheduled & walk-in creation, Calendar & List views, statuses (`scheduled`, `completed`, `cancelled`, `no_show`), and 1-click Convert to Test Order transaction.
4. **Test Orders & Sample Tracking (`/orders`, `/orders/new`, `/orders/[orderId]`):**
   - Dynamic single/multi-test order creation (`ORD-YYYYMMDD-XXXX`), per-test manual Sample Tracking (`collected` -> `processing` -> `completed`), and computed order roll-ups.
5. **Clinic Dashboard (`/dashboard`):**
   - Live query aggregation for Today's Patients, Today's Appointments, Tests in Progress, Reports Pending Verification, Reports Ready for Delivery, Today's Revenue, Outstanding Payments, and quick action shortcuts.

### Phase 2 Exit & Verification Gate
- Unit/integration tests for phone normalization, duplicate matching, appointment-to-order conversion transaction, and per-test sample status transitions.
- Cross-tenant isolation verification: Clinic A cannot read or mutate Clinic B's patients, appointments, or orders.
- Responsive UI verification across desktop and mobile viewports.

---

## Phase 3 — Test Results, PDF Reports & External Verification
**Goal:** Manual result entry, Draft PDF generation, compliant external professional verification workflow, Final PDF storage, and manual WhatsApp sharing.

### Tasks
1. **Manual Test Result Entry (`/orders/[orderId]`):**
   - Dynamic parameter rows per test (`Parameter`, `Result Value`, `Unit`, `Reference Range`, `Comments`), zero automated medical diagnoses.
2. **Draft PDF Generator (`src/lib/pdf/draft-generator.ts`):**
   - Generates pure-Node PDF watermarked **`PENDING VERIFICATION`** and stores in `clinics/{clinicId}/reports/drafts/...`.
3. **External Professional Verification Workflow (`/api/reports/verify`):**
   - Enforces mandatory signed Final PDF upload (magic-byte verified) + Reviewer Identity + Qualification + Date + Approval Evidence; stores separately under `clinics/{clinicId}/reports/verified/...`.
   - Writes immutable audit trail.
4. **Result Correction Re-Verification Guard:**
   - Editing any parameter after draft/verification atomically resets verification status to `reverification_required`, marks old reports `superseded`, and revokes active share links.
5. **Secure Report Preview, Download & Manual WhatsApp Sharing:**
   - Authenticated download/preview (`/api/reports/[reportId]/download`).
   - Revocable short-lived token share flow (`/api/reports/share`, `/r/[token]`, `/api/r/[token]/pdf`) + `wa.me` prefilled message modal (handling patients without mobile numbers gracefully).
   - *(Note: Final clinical PDF template design will incorporate the user's separately provided design reference once received.)*

### Phase 3 Exit & Verification Gate
- Automated tests verifying:
  - Draft PDF cannot be shared via WhatsApp share token API.
  - Verification fails without Final PDF + reviewer metadata.
  - Editing results invalidates verified status & revokes share tokens immediately.
  - Expired/revoked share tokens return `410`/`404` and cannot download PDFs.

---

## Phase 4 — Billing, Payments & Basic Inventory
**Goal:** Accurate integer-paise manual billing, append-only Cash/UPI payments, A4 print invoices/receipts, and basic inventory with low-stock alerts.

### Tasks
1. **Manual Billing (`/billing`, `/billing/[invoiceId]`):**
   - Flexible line items / custom total + discount in integer paise (`INV-YYYYMMDD-XXXX`).
2. **Immutable Payment Recording (`/api/billing/payments`):**
   - Cash & UPI full/partial payments (`RCPT-YYYYMMDD-XXXX`) executed in Firestore transactions updating invoice `paidAmountPaise`, `balanceDuePaise`, and `patient.totalOutstandingPaise`.
3. **A4 Print-Friendly Invoices & Receipts (`/billing/[invoiceId]/print`):**
   - Clean `@media print` A4 invoice and receipt formatting with clinic header/logo and payment ledger.
4. **Basic Inventory (`/inventory`):**
   - Add/edit item, `availableQuantity`, `minimumStockQuantity`, manual `+`/`-` stock adjustments with immutable `stockAdjustments` audit log, and low-stock alert indicators on Inventory & Dashboard.

### Phase 4 Exit & Verification Gate
- Unit tests for integer-paise arithmetic (no floating-point drift), overpayment prevention, partial-to-paid status transitions, and stock adjustment floor guards (prevent negative stock).
- Print preview verification for A4 layout cleanly fitting single/multi-item invoices.

---

## Phase 5 — Super Admin Dashboard, Complete Data Export & Launch Hardening
**Goal:** Platform governance, support tickets, one-click full clinic ZIP export, security audit, and Vercel deployment readiness.

### Tasks
1. **Super Admin Portal (`/admin/*`, `/api/admin/*`):**
   - Strict `requireSuperAdmin()` guard.
   - Clinic counts, registered clinics directory, clinic detail with `subscriptionStatus` field, Activate / Suspend / Deactivate actions with audit logging.
   - Platform activity feed & Support Request triage (`/settings` submission -> `/admin/support` management).
2. **Complete Clinic Data Export (`/settings/export`, `/api/export`):**
   - Server-side ZIP archive builder exporting JSON + CSV (with formula-injection escaping) for Patients, Appointments, Test Orders, Test Results, Draft/Verified Report metadata, Invoices, Payments, Inventory, Settings, plus original Draft & Verified PDFs from Firebase Storage.
3. **Security & Reliability Hardening:**
   - Full penetration checklist: verify every API route rejects unauthenticated calls, cross-tenant IDs, suspended clinics, invalid MIME/magic bytes, and non-admin requests to `/admin`.
   - Verify Firestore composite indexes config (`firestore.indexes.json`), `firestore.rules`, and `storage.rules`.
4. **Vercel Deployment Checklist:**
   - Configure environment variables, build check (`npm run build`), smoke test checklist.

### Phase 5 Exit & Verification Gate
- End-to-end automated verification suite covering security isolation, full ZIP archive integrity check (verify every expected JSON/CSV + original PDF is present and scoped strictly to one clinic), and Super Admin suspension immediately blocking clinic operations.
- Clean production build ready for Vercel deployment.
