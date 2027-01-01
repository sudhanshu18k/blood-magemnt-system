# LabSync — Authentication, Authorization & Tenant Isolation Rules

**Security Posture:** Zero-Trust Client, Server-Verified Membership, Strict Tenant Isolation, Default-Deny Firebase Rules

---

## 1. Authentication Architecture (Clerk + Next.js App Router)

1. **Identity Provider:** Clerk (`@clerk/nextjs`) manages authentication (email/password, OTP/passkey, session cookies, CSRF protection).
2. **Route Protection (`src/proxy.ts`):**
   - Uses `clerkMiddleware()` to protect all clinic routes (`/dashboard`, `/patients`, `/appointments`, `/orders`, `/billing`, `/inventory`, `/settings`, `/onboarding`) and admin routes (`/admin`) plus private `/api/*` endpoints.
   - Public routes explicitly matched and exempted:
     - `/` (Landing / redirect page)
     - `/sign-in(.*)`, `/sign-up(.*)`
     - `/r/(.*)` and `/api/r/(.*)` (Revocable short-lived patient report share viewer/stream — protected by cryptographic token validation, NOT Clerk session)
     - `/api/health`
3. **Never Rely on Middleware Alone:** Every Server Component, Server Action, and API Route Handler MUST independently call `await auth()` and validate tenant/admin authorization on the server.

---

## 2. Strict Tenant Isolation Rules

### Rule 1: Never Trust Client-Supplied `clinicId`
- API payloads, query strings, and form bodies for clinic operations **do not dictate** which clinic is queried or mutated.
- Instead, every server request resolves the authenticated user's clinic context via `requireClinicContext()`:

```ts
// Conceptual flow of requireClinicContext()
1. const { userId } = await auth();
   if (!userId) throw UnauthorizedError();

2. Read /userAccounts/{userId} via Firebase Admin SDK.
   if (!account || !account.activeClinicId) redirect('/onboarding') / throw ClinicOnboardingRequiredError();

3. const clinicId = account.activeClinicId;
4. Read /clinics/{clinicId}/members/{userId} AND /clinics/{clinicId}.
   Verify:
     - member exists && member.status === 'active'
     - member.role === 'owner' (extensible later)
     - clinic exists
     - clinic.status === 'active'
       (if 'pending' -> redirect to /onboarding/pending or 403 CLINIC_PENDING)
       (if 'suspended' -> redirect to /clinic-suspended or 403 CLINIC_SUSPENDED)
       (if 'deactivated' -> redirect to /clinic-deactivated or 403 CLINIC_DEACTIVATED)

5. Return immutable { userId, clinicId, role, clinic }.
```

### Rule 2: Path-Anchored Queries
- Every clinic Firestore query MUST start from `adminDb.collection('clinics').doc(ctx.clinicId).collection(...)`.
- Never query a root-level collection by document ID without validating `doc.clinicId === ctx.clinicId`.
- Every Storage object path MUST be constructed server-side as `clinics/${ctx.clinicId}/...` using sanitized server-generated IDs — never user-supplied path segments (preventing `../` traversal).

### Rule 3: Cross-Entity Ownership Validation Inside Transactions
When an entity references another entity (e.g., creating a `testOrder` for `patientId`, recording a `payment` against `invoiceId`, generating a draft report for `orderId`):
- All referenced IDs MUST be read from `/clinics/${ctx.clinicId}/...` inside the same server service/transaction.
- If `patient.id` or `invoice.id` does not exist inside `ctx.clinicId`, reject with `404 Not Found` (never leaking whether the ID exists in another clinic).

### Rule 4: Suspended / Deactivated / Pending Clinic Enforcement
- If a Super Admin suspends or deactivates a clinic:
  - Immediately on the very next server request (no stale JWT wait!), `requireClinicContext()` sees `clinic.status !== 'active'`, blocks all clinical reads/writes, blocks new share link generation, and blocks public `/r/[token]` share access for that clinic (`403` / clinic unavailable message).
  - Exception: Clinic owner retains access to **Complete Data Export** if explicitly permitted, or sees a clear status banner explaining the clinic state and support contact. *(Default recommendation: allow read-only Data Export for `suspended` clinics if policy desires, or block operations completely while showing support contact; enforce strictly in `requireClinicContext({ allowExportWhenSuspended?: boolean })` — document exact choice during Phase 1).*

---

## 3. Super Admin Authorization Rules

Super Admin access is strictly separated from clinic-owner access:

1. **Multi-Factor Server Verification (`requireSuperAdmin()`):**
   - Step 1: `const { userId } = await auth()` — verify valid Clerk session.
   - Step 2: Check `/platformAdmins/{userId}` in Firestore (`status === 'active'`) **OR** bootstrap allowlist environment variable `SUPER_ADMIN_CLERK_USER_IDS` (comma-separated Clerk User IDs configured in Vercel encrypted environment variables, synced/checked server-side).
   - **Never** rely on client-side checks, URL params, localStorage, or editable user metadata alone.
2. **Separation of Concerns:**
   - `/admin/*` and `/api/admin/*` NEVER execute clinic owner operational workflows or display individual patient clinical records / test results / PDFs.
   - Super Admin sees clinic metadata, counts, status, subscription status, support requests, and high-level platform audit logs only.
3. **Immutability of Audit Records:**
   - Every Super Admin lifecycle action (`activate`, `suspend`, `deactivate`, `support.updated`) writes an immutable entry to `/platformAuditLogs`.

---

## 4. Firebase Security Rules (Default-Deny)

Because all database and storage operations occur via **Firebase Admin SDK** on the Vercel/Next.js server (which authenticates via service account credentials and bypasses client rules), client SDK rules act as a strict security firewall ensuring zero unauthorized client access.

### 4.1 `firestore.rules`
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // All reads and writes go through Next.js server routes using Firebase Admin SDK
    // after Clerk session and clinic membership verification.
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 4.2 `storage.rules`
```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Private bucket: zero direct client reads or writes.
    // All uploads are validated server-side; all downloads stream through
    // authorized server endpoints or short-lived Admin SDK signed URLs.
    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}
```

---

## 5. Secure File Access & Short-Lived Links

### 5.1 Internal Clinic Access (Draft PDFs, Verified PDFs, Clinic Logo)
- Endpoint: `GET /api/reports/[reportId]/download` (or `?disposition=inline` for in-browser preview).
- Server verifies `requireClinicContext()`, checks `/clinics/{clinicId}/reports/{reportId}` exists, and streams bytes from Firebase Storage with:
  - `Content-Type: application/pdf`
  - `Cache-Control: private, no-store, max-age=0`
  - `X-Content-Type-Options: nosniff`
- Clinic logo endpoint: `GET /api/settings/logo` (serves authorized clinic's logo with short private cache) and for Draft PDFs/A4 invoices reads logo bytes directly via Admin SDK.

### 5.2 Patient Share Access (WhatsApp Verified Report Link)
- Only `kind === 'verified'` and `status === 'verified'` reports can generate a share token.
- Token generation creates a 256-bit random token (`crypto.randomBytes(32).toString('base64url')`), stores only `sha256(token)` in `/reportShareTokens/{tokenHash}`, and sets `expiresAt = now + 72 hours`.
- Public route `/r/[token]` and `/api/r/[token]/pdf`:
  - Rejects expired, revoked, or missing tokens (`410 Gone` / `404 Not Found`).
  - Re-verifies `/clinics/{clinicId}` is `active` AND `/clinics/{clinicId}/reports/{reportId}` is still `verified` (not `superseded`).
  - Increments `accessCount` & `lastAccessedAt` safely.
  - Serves with `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`.

---

## 6. Upload Validation & Sanitization Rules

| Upload Type | Allowed MIME Types | Magic Bytes Verified | Max File Size | Server Destination |
|---|---|---|---|---|
| Clinic Logo | `image/png`, `image/jpeg`, `image/webp` | PNG (`89 50 4E 47`), JPEG (`FF D8 FF`), WebP (`RIFF....WEBP`) | 2 MB | `clinics/{clinicId}/branding/logo-{uuid}.{ext}` |
| Signed Final PDF | `application/pdf` | `%PDF-` (`25 50 44 46 2D`) | 15 MB | `clinics/{clinicId}/reports/verified/{orderId}/{reportId}.pdf` |
| Approval Evidence *(optional)* | `application/pdf`, `image/png`, `image/jpeg` | PDF / PNG / JPEG signatures | 10 MB | `clinics/{clinicId}/reports/evidence/{orderId}/{reportId}.{ext}` |

---

## 7. Input Validation & Financial/Clinical Safety Invariants

1. **Zod Validation:** Every API route & Server Action parses inputs with `.strict()` or explicit Zod schemas before touching Firestore.
2. **Integer Paise Enforcement:** Currency schemas accept integer paise (`z.number().int().nonnegative().max(100_000_000)`) and reject floats/NaN/negatives.
3. **Immutable Audit & Payment Ledgers:**
   - `payments` documents have no `PATCH`/`DELETE` routes.
   - `auditLogs` and `stockAdjustments` are append-only.
4. **Re-Verification Enforcement:** Any server mutation to `testOrders.tests[].parameters` or `testComment` checks if `overallVerificationStatus` was `pending_verification` or `verified`; if so, inside a Firestore transaction it increments `resultRevision`, sets verification status to `reverification_required`, marks existing draft/verified `reports` docs on that order as `superseded`, revokes active `reportShareTokens`, and logs `order.result_edited_reverification_required`.
