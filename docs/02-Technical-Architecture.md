# LabSync — Technical Architecture Document

**Version:** 1.0 (MVP)  
**Target Deployment:** Vercel (Serverless Next.js App Router)

---

## 1. High-Level Architecture Overview

LabSync uses a **Server-First Next.js App Router Monolith** deployed on Vercel, backed by **Clerk** for authentication and **Firebase (Firestore + Storage)** accessed exclusively from trusted server code via the **Firebase Admin SDK**.

```
+-------------------------------------------------------------------+
|                        Client Browser (UI)                        |
|  Next.js Client Components + Liquid Crystal Glass UI (shadcn/ui)  |
|  React Hook Form + Zod | Clerk Elements (<SignIn/>, <UserButton>) |
+---------------------------------+---------------------------------+
                                  | HTTPS (Session Cookie / API / Actions)
                                  v
+-------------------------------------------------------------------+
|                 Vercel / Next.js App Router Server                |
|                                                                   |
|  1. proxy.ts (Clerk Session Gate for protected routes)            |
|  2. Server Components (SSR data loading via service layer)        |
|  3. Route Handlers (/api/*) & Server Actions                      |
|     - Clerk auth() verification                                   |
|     - TenantGuard (resolve clinicId from server, check status)    |
|     - AdminGuard (verify server-side Super Admin identity)        |
|     - Zod Input Validation                                        |
|     - Domain Services (Transactions, PDF Gen, ZIP Export)         |
+----------------+--------------------------------+-----------------+
                 |                                |
                 v (Firebase Admin SDK)           v (Firebase Admin SDK)
+---------------------------------+  +------------------------------+
|       Firebase Firestore        |  |       Firebase Storage       |
|  Default-Deny Client Rules      |  |  Default-Deny Client Rules   |
|  Tenant-scoped collections      |  |  Private bucket:             |
|  Atomic transactions & audits   |  |  - clinics/{id}/branding/    |
+---------------------------------+  |  - clinics/{id}/reports/     |
                                     |    - drafts/ & verified/     |
                                     |  - clinics/{id}/exports/     |
                                     +------------------------------+
```

### Key Architectural Principle: Zero Direct Client Access to Firebase
Client browsers **never** hold Firebase client SDK credentials for reading or writing Firestore documents or Storage objects directly.
- Firestore Security Rules and Firebase Storage Rules default to `allow read, write: if false;`.
- Every read, write, upload, and download goes through authenticated Next.js Server Components, Server Actions, or API Route Handlers using `firebase-admin`.
- **Why this fits LabSync:**
  1. Eliminates Clerk-to-Firebase custom token synchronization edge cases.
  2. Guarantees 100% server-side enforcement of tenant isolation, clinic active/suspended status, Zod validation, transactions, and audit logging.
  3. Prevents medical records, invoices, and private PDFs from leaking via client-side query tampering.

---

## 2. Technology Choices & Rationale

| Layer | Technology | Rationale |
|---|---|---|
| Framework | **Next.js App Router (TypeScript)** | Unified SSR, React Server Components, Route Handlers, Server Actions, seamless Vercel deployment. |
| UI & Styling | **Tailwind CSS + shadcn/ui** | Rapid, accessible UI primitives styled cleanly with Liquid Crystal Glass tokens (`backdrop-blur`, `rounded-2xl`, aqua/blue gradients). |
| Authentication | **Clerk (`@clerk/nextjs`)** | Managed sign-in/sign-up, session cookies, MFA/OTP support, zero auth boilerplate. |
| Database | **Firebase Firestore** | Flexible document/subcollection model suited for dynamic test parameters, multi-tenant partitioning, and ACID transactions. |
| File Storage | **Firebase Storage (GCS-backed)** | Private object storage for clinic logos, generated Draft PDFs, uploaded Final Verified PDFs, approval evidence, and ZIP exports. |
| Server SDK | **Firebase Admin SDK (`firebase-admin`)** | Privileged server access, atomic `runTransaction`, short-lived signed URL generation, streaming downloads. |
| Validation | **Zod** | Single source of truth for client form schemas and server-side request validation. |
| Forms | **React Hook Form + `@hookform/resolvers/zod`** | Performant form state with dynamic field arrays (multi-test orders, test parameters, invoice lines). |
| Client State | **Minimal / Local + URL State** *(Zustand only if genuinely needed)* | Server Components + URL search params handle most state; Zustand reserved strictly for cross-page transient UI state if needed (e.g., active export job banner). |
| PDF Generation | **`pdf-lib` / `pdfkit` (Pure Node.js)** | Fast, zero-Chromium serverless generation for Draft PDFs on Vercel without Puppeteer cold-start or binary size limits. Isolated behind a template interface awaiting the final report design reference. |
| ZIP Archive | **`jszip` or `archiver`** | In-memory / streaming ZIP generation of JSON/CSV records and original PDF files for Complete Data Export. |

---

## 3. Repository & Codebase Structure

```text
src/
├── proxy.ts                         # Clerk middleware/proxy route protection (Next.js 15+/16)
├── app/
│   ├── (public)/                    # Landing, sign-in, sign-up, public report share route
│   │   ├── page.tsx
│   │   ├── sign-in/[[...sign-in]]/page.tsx
│   │   ├── sign-up/[[...sign-up]]/page.tsx
│   │   └── r/[token]/page.tsx       # Public verified-report viewer via revocable short-lived token
│   ├── onboarding/                  # First-time clinic creation wizard
│   │   └── page.tsx
│   ├── (clinic)/                    # Authenticated Clinic Portal (Glass Sidebar Shell)
│   │   ├── layout.tsx               # Verifies active clinic membership & renders App Shell
│   │   ├── dashboard/page.tsx
│   │   ├── patients/
│   │   │   ├── page.tsx
│   │   │   └── [patientId]/page.tsx
│   │   ├── appointments/page.tsx
│   │   ├── orders/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [orderId]/page.tsx
│   │   ├── billing/
│   │   │   ├── page.tsx
│   │   │   └── [invoiceId]/
│   │   │       ├── page.tsx
│   │   │       └── print/page.tsx   # A4 Print-friendly Invoice / Receipt
│   │   ├── inventory/page.tsx
│   │   └── settings/
│   │       ├── page.tsx
│   │       └── export/page.tsx
│   ├── admin/                       # Separate Super Admin Portal
│   │   ├── layout.tsx               # Strict SuperAdminGuard
│   │   ├── page.tsx                 # Platform overview & clinic counts
│   │   ├── clinics/
│   │   │   ├── page.tsx
│   │   │   └── [clinicId]/page.tsx
│   │   ├── activity/page.tsx
│   │   └── support/page.tsx
│   └── api/
│       ├── health/route.ts
│       ├── onboarding/route.ts
│       ├── patients/                # CRUD + mobile search
│       ├── appointments/            # CRUD + convert-to-order
│       ├── orders/                  # CRUD + sample status + result entry
│       ├── reports/
│       │   ├── draft/route.ts       # Generate Draft PDF
│       │   ├── verify/route.ts      # Multipart upload Signed Final PDF + reviewer metadata
│       │   ├── [reportId]/download/route.ts
│       │   └── share/route.ts       # Create/revoke WhatsApp share token
│       ├── r/[token]/pdf/route.ts   # Stream verified PDF for valid public share token
│       ├── billing/                 # Invoices + immutable payment recording
│       ├── inventory/               # Items + stock adjustments
│       ├── settings/                # Clinic profile + logo upload + support request
│       ├── export/                  # Generate & download full clinic ZIP archive
│       └── admin/                   # Super Admin clinic lifecycle & support APIs
├── lib/
│   ├── firebase/
│   │   ├── admin.ts                 # Singleton Firebase Admin app, Firestore & Storage instances
│   │   └── storage.ts               # Safe path builders, signed URLs, MIME/magic-byte upload checks
│   ├── auth/
│   │   ├── tenant-context.ts        # requireClinicContext() — resolves clinicId strictly server-side
│   │   └── admin-guard.ts           # requireSuperAdmin() — server-verified platform admin check
│   ├── validation/                  # Shared Zod schemas (patients, orders, results, billing, etc.)
│   ├── services/                    # Pure domain & Firestore transaction services
│   ├── pdf/
│   │   ├── draft-generator.ts       # Generates Draft PDF watermarked PENDING VERIFICATION
│   │   └── templates/               # Modular templates (awaiting user's final report design ref)
│   ├── export/
│   │   ├── csv.ts                   # RFC-4180 CSV serializer with formula-injection protection
│   │   └── zip-builder.ts           # Compiles clinic collections + Storage PDFs into ZIP
│   └── utils/
│       ├── currency.ts              # Integer paise <-> INR formatting
│       ├── phone.ts                 # Indian mobile normalization (10-digit E.164 helpers)
│       └── audit.ts                 # Structured audit log writer
└── components/
    ├── ui/                          # shadcn/ui components styled with Glass tokens
    ├── glass/                       # Liquid Crystal Glass primitives (GlassCard, MeshBackdrop, etc.)
    └── modules/                     # Feature components per domain
```

---

## 4. Critical Architectural Subsystems

### 4.1 Server-Side File Uploads (Logos, Final Verified PDFs, Approval Evidence)
- Uploads hit dedicated Next.js Route Handlers (`multipart/form-data`) rather than direct client-to-GCS uploads.
- **Validation checks on server:**
  1. Authenticated `ClinicContext` (active clinic + owner check).
  2. File size cap (e.g., max 2 MB for clinic logos; max 15 MB for Final Verified PDF & supporting evidence).
  3. Content-Type header **AND** magic-byte inspection (`%PDF-` for PDFs; PNG/JPEG/WebP signatures for logos; never trusting extension alone).
  4. Server-generated UUID object key under `clinics/{clinicId}/...` (never using client filenames in Storage paths).

### 4.2 Draft PDF Generation & Separate Final PDF Pipeline
- **Draft PDF Generation (`/api/reports/draft`):**
  1. Verify test order belongs to `clinicId` and at least one test has entered results.
  2. Run pure-Node `pdfkit` / `pdf-lib` generator producing a clean, non-diagnostic Draft PDF with diagonal/header **`DRAFT — PENDING VERIFICATION`** notices on every page.
  3. Store in `clinics/{clinicId}/reports/drafts/{orderId}/{reportId}.pdf`.
  4. Write `reports` document (`kind: 'draft'`), update `testOrders` `verificationStatus = 'pending_verification'`, and append `auditLogs` entry.
- **Final Verified Upload (`/api/reports/verify`):**
  1. Validate multipart form (`finalPdf`, optional `evidenceFile`, `reviewerName`, `reviewerQualification`, `verifiedAt`, `notes`).
  2. Run Firestore transaction: confirm order is not cancelled, upload files to `clinics/{clinicId}/reports/verified/{orderId}/{reportId}.pdf`, supersede any prior verified reports on the order, revoke any active share tokens for superseded reports, mark `reports` doc `kind: 'verified'`, update `testOrders` status to `'verified'`, and append `verificationHistory` + `auditLogs`.

### 4.3 Secure Short-Lived Report Sharing (Without Patient Portal)
- Owner clicks **Share via WhatsApp** on a verified report.
- Server generates a cryptographically random 32-byte URL-safe token (`rawToken`), stores **only its SHA-256 hash** in `reportShareTokens/{tokenId}` with `clinicId`, `reportId`, `orderId`, `expiresAt` (default 72 hours, configurable up to 7 days), and `revokedAt: null`.
- Returns URL `https://<app-domain>/r/<rawToken>` and prefilled `https://wa.me/...` link.
- When the patient opens `/r/<rawToken>`, the server:
  1. Hashes `rawToken`, queries `reportShareTokens`, verifies `!revokedAt`, `now < expiresAt`, `clinic.status === 'active'`, and `report.status === 'verified'` (not superseded).
  2. Renders a minimal, bright Liquid Crystal verified-report page with an explicit **"Download Verified PDF"** button pointing to `/api/r/[token]/pdf` (which streams the PDF with `Cache-Control: no-store`, `X-Robots-Tag: noindex`, `Content-Disposition: inline`).
  - Zero public Firebase Storage URLs are exposed; revoking or editing results instantly kills the share link.

### 4.4 Complete Data Export Architecture
- **Route:** `POST /api/export` triggers export creation; `GET /api/export/[exportId]` streams or redirects to short-lived download.
- **Vercel Serverless Compatibility:**
  - For MVP clinic data volumes (hundreds/low thousands of records + PDFs), the server queries all clinic subcollections in parallel, formats JSON + CSV (escaping CSV formula prefixes `=`, `+`, `-`, `@` to prevent Excel CSV injection), fetches original Draft & Verified PDFs from Firebase Storage, bundles via `jszip` / `archiver`, uploads the generated ZIP to `clinics/{clinicId}/exports/{exportId}.zip` (with short TTL lifecycle / auto-cleanup), records export status in `clinics/{clinicId}/dataExports/{exportId}`, and returns a signed/authenticated download endpoint.
  - UI polls or awaits completion cleanly with clear status (`generating` -> `ready` -> `downloaded` / `failed`).

### 4.5 Error Handling, Reliability & Logging
- **Transactions (`db.runTransaction`):** Mandatory whenever multiple documents/balances update together:
  - Onboarding (`clinics`, `clinicMembers`, `userAccounts`, `sequences`)
  - Appointment -> Test Order conversion (`appointments`, `visits`, `testOrders`)
  - Result edit after draft/verification (`testOrders`, `reports`, `reportShareTokens`, `auditLogs`)
  - Final Verification upload (`testOrders`, `reports`, `auditLogs`)
  - Recording Payment (`invoices`, `payments`, `auditLogs`)
  - Inventory stock adjustment (`inventoryItems`, `stockAdjustments`)
- **Structured Logging:** JSON server logs with `requestId`, `clinicId` (never raw PHI/patient names in logs), `userId`, `route`, `errorCode`, and sanitized messages returned to the client.
