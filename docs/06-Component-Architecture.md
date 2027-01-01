# LabSync — Component Architecture & Liquid Crystal Glass UI System

---

## 1. Liquid Crystal Glass UI Design System

LabSync follows an airy, bright, medical-grade **Apple Glass / Liquid Crystal UI** aesthetic.  
**Strict Style Rules:** Light mode only. No dark mode. No cyberpunk neon/glow. High contrast dark-slate typography on luminous frosted surfaces so reception staff can read medical values effortlessly in bright clinic lighting.

### 1.1 Color & Surface Tokens
- **Canvas Background:** Soft airy gradient (`linear-gradient(135deg, #F4FAFF 0%, #EAF4FF 50%, #ECFEFF 100%)`) overlaid with 2–3 fixed, subtle, `pointer-events-none` abstract blurred liquid shapes (`rgba(56, 189, 248, 0.16)`, `rgba(45, 212, 191, 0.14)`, `rgba(14, 165, 233, 0.12)` with `blur-3xl`).
- **Primary Glass Card (`GlassCard`):**
  - `bg-white/72 backdrop-blur-xl`
  - `border border-white/75` (subtle specular edge)
  - `rounded-2xl`
  - `shadow-[0_8px_30px_rgba(14,116,144,0.08)]`
- **Elevated / Modal Glass (`GlassDialog`):**
  - `bg-white/88 backdrop-blur-2xl border border-white/85 rounded-2xl shadow-[0_20px_50px_rgba(15,23,42,0.12)]`
- **Navigation Glass Sidebar (`GlassSidebar`):**
  - Desktop fixed translucent column (`w-64 bg-white/65 backdrop-blur-2xl border-r border-white/70`) with pill-shaped active nav item (`bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-md shadow-sky-500/20`).
  - Mobile/Tablet: Sticky translucent top bar + slide-over glass sheet navigation.
- **Primary Accent Gradient:** Sky-to-Aqua (`from-sky-500 via-cyan-500 to-teal-400`) for primary CTAs, active indicators, and subtle progress bars.
- **Typography:** Clean geometric sans (`Inter` / `Plus Jakarta Sans` via `next/font/google`) + `tabular-nums` for INR currency (`₹1,250.00`), timestamps, and laboratory result values.
- **Status Badges (Semantic Pastel Glass Pills):**
  - `Collected` / `Scheduled` / `Open`: Sky tint (`bg-sky-100/80 text-sky-700 border-sky-200`)
  - `Processing` / `Partial` / `Pending Verification`: Amber tint (`bg-amber-100/80 text-amber-800 border-amber-200`)
  - `Completed` / `Verified` / `Paid` / `Active`: Emerald/Teal tint (`bg-emerald-100/80 text-emerald-700 border-emerald-200`)
  - `Reverification Required` / `Low Stock` / `Suspended` / `Unpaid`: Rose/Coral tint (`bg-rose-100/80 text-rose-700 border-rose-200`)
  - `Cancelled` / `Superseded` / `Deactivated`: Slate tint (`bg-slate-100/80 text-slate-600 border-slate-200`)

---

## 2. Component Hierarchy

```text
src/components/
├── glass/                           # Design system primitives
│   ├── LiquidBackdrop.tsx           # Fixed abstract blurred aqua/blue shapes behind workspace
│   ├── GlassCard.tsx                # Rounded-2xl frosted container + header/body slots
│   ├── GlassStatCard.tsx            # Dashboard KPI card with icon chip & tabular numeral
│   ├── StatusPill.tsx               # Unified semantic badge mapper across all modules
│   ├── EmptyState.tsx               # Friendly empty state with icon, guidance & primary CTA
│   ├── ConfirmDialog.tsx            # Destructive/irreversible action confirmation (e.g., result edit invalidation, clinic suspend)
│   └── PageHeader.tsx               # Consistent title, subtitle, breadcrumb & right-aligned actions
│
├── layout/
│   ├── ClinicShell.tsx              # Desktop GlassSidebar + Mobile Drawer + Top Quick Bar
│   ├── AdminShell.tsx               # Distinct Super Admin GlassSidebar (clearly badged "Platform Admin")
│   └── PrintShell.tsx               # Clean zero-glass white A4 print wrapper (@media print)
│
├── ui/                              # shadcn/ui primitives customized for Liquid Crystal Glass
│   ├── button.tsx, input.tsx, textarea.tsx, select.tsx, dialog.tsx,
│   │   sheet.tsx, table.tsx, tabs.tsx, badge.tsx, alert.tsx, skeleton.tsx, sonner.tsx
│
└── modules/
    ├── onboarding/
    │   └── OnboardingForm.tsx       # Clinic setup form + logo preview uploader
    ├── dashboard/
    │   ├── DashboardKpis.tsx        # 7 required KPI tiles
    │   ├── TodayQueueCard.tsx       # Today's appointments/walk-ins + tests in progress
    │   └── LowStockAlertBanner.tsx  # Conditional low-stock alert strip
    ├── patients/
    │   ├── PatientSearchSelect.tsx  # Debounced mobile-first patient lookup / duplicate check
    │   ├── QuickPatientDialog.tsx   # Minimal 2-field (+ optional details) registration modal
    │   ├── PatientForm.tsx          # Full edit demographics & clinical notes form
    │   └── PatientProfileTabs.tsx   # Appointments, Orders, Results, Verified Reports, Invoices, Payments
    ├── appointments/
    │   ├── AppointmentFormDialog.tsx # Scheduled / Walk-in creation
    │   ├── AppointmentCalendar.tsx  # Clean responsive week/day/month calendar view
    │   └── AppointmentList.tsx      # Filterable list + "Convert to Test Order" CTA
    ├── orders/
    │   ├── CreateOrderForm.tsx      # Dynamic multi-test array (React Hook Form useFieldArray)
    │   ├── SampleTrackerCard.tsx    # Per-test manual status stepper (Collected -> Processing -> Completed)
    │   ├── ResultEntryPanel.tsx     # Dynamic parameter table per test (no auto-diagnosis)
    │   └── OrderSummarySidebar.tsx  # Patient card, linked appointment/invoice, quick actions
    ├── reports/
    │   ├── DraftReportCard.tsx      # Generate Draft PDF + preview/download (marked Pending Verification)
    │   ├── VerificationUploadDialog.tsx # Mandatory signed Final PDF + Reviewer Name/Qual/Date/Evidence
    │   ├── VerificationHistoryList.tsx  # Timeline of drafts, verified uploads & invalidations
    │   └── WhatsAppShareDialog.tsx  # Prefilled wa.me preview + short-lived link copy + revoke button
    ├── billing/
    │   ├── CreateInvoiceDialog.tsx  # Line items / custom total + discount in ₹ (stored as paise)
    │   ├── RecordPaymentDialog.tsx  # Cash / UPI payment form (validates <= balanceDuePaise)
    │   ├── PaymentHistoryTable.tsx  # Immutable receipt rows
    │   └── A4InvoiceDocument.tsx    # Print-calibrated A4 invoice & receipt template
    ├── inventory/
    │   ├── InventoryTable.tsx       # Stock list with low-stock highlight
    │   ├── InventoryItemDialog.tsx  # Add / edit item
    │   └── StockAdjustDialog.tsx    # + / - adjustment with reason
    ├── settings/
    │   ├── ClinicProfileForm.tsx    # Clinic name, address, contact, logo upload
    │   ├── SupportRequestForm.tsx   # Submit support ticket to Super Admin
    │   └── DataExportPanel.tsx      # One-click ZIP export trigger, status indicator & download
    └── admin/
        ├── AdminStatsGrid.tsx       # Platform clinic counts
        ├── ClinicsTable.tsx         # Filterable clinic directory
        ├── ClinicLifecycleActions.tsx # Activate / Suspend / Deactivate with confirmation & reason
        └── SupportTicketsPanel.tsx  # Triage & resolve clinic support requests
```

---

## 3. State Management, Forms & UX Conventions

1. **Server Data Loading:**
   - Primary lists & detail pages load via React Server Components (`page.tsx`) using server service functions, avoiding redundant client loading waterfalls.
   - Mutations invoke Route Handlers (`/api/...`) followed by `router.refresh()` or optimistic local feedback + toast notifications (`sonner`).
2. **Forms (React Hook Form + Zod):**
   - Shared Zod validation schemas live in `src/lib/validation/*` and are imported by both client forms (`zodResolver`) and server API routes.
   - Currency inputs accept decimal rupees in the UI (`"450.00"`) and transform deterministically via `rupeesInputToPaise()` -> integer paise before Zod API submission.
3. **Zustand Policy:**
   - Do **not** wrap global server data in Zustand.
   - Only introduce a tiny Zustand store if genuinely needed for persistent cross-navigation transient UI state (e.g., mobile sidebar state or active background export progress banner). Otherwise, prefer React context / component state / URL query params (`?view=calendar&date=2027-01-01`).
4. **Destructive & Critical Confirmations (`ConfirmDialog`):**
   - Cancelling/no-show appointment
   - Editing test results after Draft or Verification exists (explicitly warns that verification will reset and patient share links will be revoked)
   - Revoking an active WhatsApp report share link
   - Voiding an unpaid invoice
   - Super Admin suspending or deactivating a clinic
5. **Accessibility & Responsiveness:**
   - Keyboard navigable dialogs, labeled inputs, minimum `44px` tap targets on mobile buttons, horizontally scrollable glass tables on narrow viewports with responsive card fallbacks for critical queues.
