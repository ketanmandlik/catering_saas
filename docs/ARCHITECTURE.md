# Caterly — Architecture Blueprint & System Design

**Official Product Name:** Caterly  
**Tagline:** Your Catering Business, Simplified.  
**Surfaces:**
- **Caterer Mobile App:** Caterly (Bare React Native Community CLI — iOS & Android)
- **Public Booking Pages:** Caterly Booking (Next.js App Router)
- **Super Admin Web Panel:** Caterly Admin (React + Vite)
- **Core SaaS Backend:** Caterly API (NestJS + TypeORM + PostgreSQL)

---

## 1. Executive Summary & Brand Identity

Caterly is an all-in-one, mobile-first, multi-tenant Catering Management SaaS platform engineered specifically for independent caterers, catering companies, and event food-service operators. The platform streamlines lead capture, client quotations, menu curation, event scheduling, staff coordination, and manual payment tracking into a single cohesive operating system.

### Brand Integrity Guidelines
- **Caterly** is the single product name across all internal and user-facing surfaces.
- In localized interfaces (Marathi: मराठी, Hindi: हिन्दी), the name **Caterly** remains untranslated in English Latin script or transliterated verbatim as approved by brand guidelines.
- Sub-brands follow strict naming conventions:
  - Caterer App: **Caterly**
  - Public Booking Engine: **Caterly Booking**
  - Platform Management: **Caterly Admin**

---

## 2. Monorepo Architecture & Directory Topology

The project is structured as a unified monorepo managed via **pnpm workspaces** and **Turborepo**, ensuring single-source-of-truth TypeScript contracts, coordinated versioning, and blazing-fast cached builds.

```text
catering-saas/
├── apps/
│   ├── api/                    # NestJS Core API (PostgreSQL + TypeORM)
│   ├── mobile/                 # Caterly Mobile App (Bare React Native Community CLI)
│   ├── portal/                 # Caterly Booking (Next.js 14+ App Router)
│   └── admin/                  # Caterly Admin (React 18 + Vite Super-Admin)
├── packages/
│   ├── contracts/              # Shared Zod schemas, DTOs, API route types, enums
│   ├── config/                 # Shared ESLint, Prettier, and TypeScript configurations
│   └── ui-tokens/              # Cross-platform design tokens (colors, spacing, typography)
├── docs/                       # System documentation & Phase status
│   ├── ARCHITECTURE.md
│   ├── DB-SCHEMA.md
│   ├── API-CONTRACTS.md
│   ├── FEATURE-MATRIX.md
│   ├── DECISIONS.md
│   ├── TEST-PLAN.md
│   └── PHASE-STATUS.md
├── pnpm-workspace.yaml
├── turbo.json
├── .env.example
└── README.md
```

### Strict Surface Guidelines
1. **`apps/mobile`:** Strict bare React Native CLI project with native `android/` and `ios/` folders. **Strictly NO Expo-managed workflow, Expo Router, or Expo Go**. Individual unbundled Expo utilities are permissible only when strictly compatible with bare React Native CLI and explicitly justified.
2. **`apps/portal`:** Next.js App Router delivering server-rendered, SEO-optimized public landing pages (`/c/[slug]`).
3. **`apps/admin`:** Lightweight, responsive React + Vite application for SaaS platform owners and support staff.
4. **`apps/api`:** NestJS modular application with TypeORM persistence, asynchronous job queues, and centralized RBAC/entitlement guards.
5. **`packages/ui-tokens`:** Design tokens exported as pure JSON/TypeScript constants (hex values, sizing units). Web DOM elements or React Native components are strictly excluded from this package to prevent cross-surface runtime pollution.

---

## 3. Module Dependency Graph

```mermaid
graph TD
    subgraph Packages
        TOKENS["packages/ui-tokens"]
        CONTRACTS["packages/contracts<br/>(Enums, DTOs, Zod Schemas)"]
        CONFIG["packages/config"]
    end

    subgraph Applications
        API["apps/api<br/>(NestJS Core)"]
        MOBILE["apps/mobile<br/>(Caterly RN CLI)"]
        PORTAL["apps/portal<br/>(Caterly Booking Next.js)"]
        ADMIN["apps/admin<br/>(Caterly Admin Vite)"]
    end

    subgraph Infrastructure
        DB[(PostgreSQL 15+)]
        SMS["SMS Gateway<br/>(Twilio / MSG91 / Console)"]
        S3["Object Storage<br/>(AWS S3 / Cloudflare R2)"]
    end

    CONTRACTS --> API
    CONTRACTS --> MOBILE
    CONTRACTS --> PORTAL
    CONTRACTS --> ADMIN

    TOKENS --> MOBILE
    TOKENS --> PORTAL
    TOKENS --> ADMIN

    CONFIG --> API
    CONFIG --> MOBILE
    CONFIG --> PORTAL
    CONFIG --> ADMIN

    API --> DB
    API --> SMS
    API --> S3

    MOBILE -.->|REST / Mobile Auth| API
    PORTAL -.->|Public REST / Slugs| API
    ADMIN -.->|Admin REST / Privileged| API
```

---

## 4. Multi-Tenancy & Security Isolation Model

Caterly employs a **pooled database with row-level discriminator columns (`tenant_id`)** across all caterer-owned tables.

```mermaid
sequenceDiagram
    autonumber
    actor User as Caterer Staff
    participant Mobile as Caterly Mobile App
    participant Guard as Auth & Tenant Guard
    participant Service as Tenant-Scoped Service
    participant DB as PostgreSQL

    User->>Mobile: Actions (e.g. View Inquiries)
    Mobile->>Guard: HTTP Request + Bearer JWT<br/>(Claims: userId, activeTenantId, role)
    Guard->>Guard: Verify JWT Signature & Expiry
    Guard->>Guard: Check Tenant Business Status (Active vs Suspended)
    Guard->>Guard: Check Entitlement (Trial / Active Subscription / Overrides)
    Guard->>Service: Inject Verified TenantContext(tenantId, userId, role)
    Service->>DB: SELECT * FROM inquiries WHERE tenant_id = :tenantId
    DB-->>Service: Tenant-isolated records
    Service-->>Mobile: Response Payload
```

### Tenancy Principles
1. **Never Trust Client-Supplied Tenant IDs:** Authenticated requests derive `tenant_id` exclusively from the cryptographically verified JWT session. Even if an API payload includes `tenantId`, it is overridden by the server-side session context.
2. **Public Endpoint Resolution:** Public booking requests resolve `tenant_id` through database lookups on the caterer's published, validated unique `slug` (e.g. `caterly.app/c/om-shree-caterers`). Public endpoints sanitize all responses to never expose internal `tenant_id` or private customer records.
3. **Database Repository Scoping:** Backend services use dedicated TypeORM tenant-aware repositories or custom query builders that enforce `WHERE tenant_id = :tenantId` on every SELECT, UPDATE, and DELETE.
4. **Tenant Membership Isolation:** Users can belong to multiple catering businesses (e.g., a consulting chef working for two caterers). Each membership represents an independent record in `tenant_memberships` with its own assigned role. Switching businesses issues a new scoped session token.

---

## 5. Inquiry vs. Confirmed Booking Operational State Machine

To prevent scheduling conflicts and protect financial data, Caterly strictly decouples **Inquiries (Leads)** from **Confirmed Bookings (Operations)**.

```mermaid
stateDiagram-v2
    [*] --> NEW_INQUIRY: Customer submits on Portal OR Caterer creates manually
    
    NEW_INQUIRY --> QUOTATION_SENT: Caterer sends Quotation v1
    QUOTATION_SENT --> NEGOTIATION: Customer requests changes / Price revised
    NEGOTIATION --> QUOTATION_SENT: Revised Quotation v(N) sent
    
    QUOTATION_SENT --> AWAITING_CONFIRMATION: Terms agreed verbally/message
    NEGOTIATION --> AWAITING_CONFIRMATION: Terms agreed
    
    AWAITING_CONFIRMATION --> CONFIRMED: Advance payment recorded OR manual confirmation
    NEW_INQUIRY --> CONFIRMED: Direct manual booking confirmation
    
    CONFIRMED --> IN_PROGRESS: Event day arrives & operations begin
    IN_PROGRESS --> COMPLETED: Event finished
    
    NEW_INQUIRY --> CANCELLED: Lead lost / Rejected
    QUOTATION_SENT --> CANCELLED: Client declined
    NEGOTIATION --> CANCELLED: Terms not met
    AWAITING_CONFIRMATION --> CANCELLED: Client cancelled
    CONFIRMED --> CANCELLED: Cancelled with refund/retention terms
    
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Event completion and settlement are independent. The payment ledger continues to show the outstanding balance after completion and accepts a later settlement.

### State Machine Rules
- **Public Inquiries Never Auto-Confirm:** Submissions via `Caterly Booking` always enter as `NEW_INQUIRY`. Caterers retain absolute control over booking approval.
- **Calendar Visibility:** `NEW_INQUIRY` items appear as "Tentative Holds" on the event calendar with soft-conflict warnings. Only `CONFIRMED` bookings trigger hard-booking alerts when scheduling overlaps occur on the same date/slot.
- **Quotation Locking:** When a booking transitions to `CONFIRMED`, the accepted quotation version snapshot is locked. Subsequent price adjustments require creating a formal quotation addendum or version revision.

---

## 6. Comprehensive Screen Inventories

### 6.1 Caterer Mobile App (`apps/mobile`)
*Targeted for single-handed use, high legibility in bright kitchen/outdoor environments.*

| Screen ID | Screen Name | Scope & Responsibilities |
|---|---|---|
| `MOB-01` | Splash / Session Restore | Check biometric/secure store JWT, verify network, restore user language, route to Home or Login. |
| `MOB-02` | Language Selection | Trilingual selector (`English`, `मराठी`, `हिन्दी`) with Devanagari script previews. Accessible during onboarding and from Settings. |
| `MOB-03` | Phone OTP Login | Mobile phone input with Indian E.164 (+91) default, request SMS OTP, resend timer (60s), abuse cooldown. |
| `MOB-04` | OTP Verification | 6-digit OTP entry, automatic paste detection, countdown timer, clear error states on failed attempts. |
| `MOB-05` | Onboarding / Business Choice | Branching screen: **Register New Business** vs **Join Existing Business (Enter Invite Token)**. |
| `MOB-06` | Business Registration | Business name, owner name, city/service area, automatic slug proposal, creates tenant + 1-month trial. |
| `MOB-07` | Business Switcher | Displayed only if user identity possesses >1 active tenant membership; switch active context. |
| `MOB-08` | Home Dashboard | Today's events summary, urgent follow-ups, pending receivables, quick-action floating action button (`+`). |
| `MOB-09` | Inquiries List | Tabbed inquiries (New, In Negotiation, Awaiting Confirmation, Cancelled), search, source tag (Portal, Call, Walk-in). |
| `MOB-10` | Inquiry Detail | Lead details, requested date/guests, menu preferences, notes, quick "Call / WhatsApp", "Create Quote" CTA. |
| `MOB-11` | Quotation Calculator | Per-plate package selector, add-on items, guest count multiplier, transport/service fee, discount, tax, live total. |
| `MOB-12` | Quotation Preview & Share | Branded PDF preview, revision selector, WhatsApp share intent, direct PDF download, mark accepted/rejected. |
| `MOB-13` | Event Calendar | Month/Week/Day agenda view, tentative vs confirmed color badges, conflict indicators for overlapping dates. |
| `MOB-14` | Booking Detail & Hub | Complete event overview: client profile, venue with Google Maps intent, menu selection, financial summary. |
| `MOB-15` | Manual Payment Ledger | Payment history (Advance, Part, Final), method badge (Cash, UPI, NEFT), balance remaining, add payment modal. |
| `MOB-16` | Event Checklist | Operational tasks (Raw materials, transport, staff uniform, cutlery setup), assignees, due dates, checkboxes. |
| `MOB-17` | Staff Directory & Assignment | List kitchen/service staff, contact details, assign staff to specific event dates with conflict warnings. |
| `MOB-18` | Customer CRM | Client list, past event history, lifetime value, notes, direct WhatsApp/Call launch. |
| `MOB-19` | Menu & Package Builder | Categories (Starters, Main Course, Desserts), items with dietary tags (Veg, Non-Veg, Jain), package bundler. |
| `MOB-20` | Business Profile & QR | Edit logo, phone, address, WhatsApp number, public portal toggle, download printable branded QR Standee. |
| `MOB-21` | Team & Invitations | View active team members and roles (Admin, Manager, Staff), invite member via phone number. |
| `MOB-22` | Subscription & Plan Status | Trial days remaining banner, active plan features, upgrade prompt, offline contact for subscription renewal. |
| `MOB-23` | App Settings | Language switcher (`en`, `mr`, `hi`), notification toggles, app version info, logout / logout-all-devices. |

---

### 6.2 Caterly Booking Public Portal (`apps/portal`)
*Mobile-first web experience; no user login required for customer leads.*

| Screen ID | Route | Scope & Responsibilities |
|---|---|---|
| `POR-01` | `/c/[slug]` | Caterer branded landing: logo, hero image, business description, service locations, contact actions. |
| `POR-02` | `/c/[slug]#menus` | Interactive menu showcase: categorized food items, dietary filters, sample packages (respecting pricing visibility toggle). |
| `POR-03` | `/c/[slug]#inquiry` | Short inquiry form: Full name, mobile number, event date, venue/city, guest count, event type, menu preference, notes. |
| `POR-04` | `/c/[slug]/confirmed` | Submission acknowledgement screen, estimated response time, direct "Chat on WhatsApp" button with pre-filled lead info. |
| `POR-05` | `/c/inactive` | Friendly fallback page for unpublished, suspended, or non-existent caterer slugs. |

---

### 6.3 Caterly Admin Web Panel (`apps/admin`)
*Desktop-optimized operations portal for SaaS platform owners.*

| Screen ID | Route | Scope & Responsibilities |
|---|---|---|
| `ADM-01` | `/login` | Secure administrator authentication with email/password and multi-factor challenge. |
| `ADM-02` | `/dashboard` | SaaS platform KPIs: total caterers, active trials, conversion rate, total active events, system health. |
| `ADM-03` | `/tenants` | Filterable caterer directory: business name, owner mobile, plan tier, status (`ACTIVE`, `SUSPENDED`), signup date. |
| `ADM-04` | `/tenants/:id` | Tenant deep-dive: subscription details, trial extension controls, plan switcher, access overrides (`FORCE_ENABLE`/`FORCE_DISABLE`). |
| `ADM-05` | `/plans` | Plan matrix viewer and configuration: Starter vs Professional feature entitlement definitions. |
| `ADM-06` | `/audit-logs` | Comprehensive security and administrative audit log viewer (who modified which tenant, timestamp, before/after values). |

---

## 7. Multilingual Architecture (English, Marathi, Hindi)

Per **Section 14**, the Caterly Mobile App incorporates trilingual support from day one across all native screens, validation messages, and system dialogs.

```mermaid
graph LR
    subgraph Mobile Client
        LOCALE_DETECT["Device Locale Detection<br/>(react-native-localize)"]
        I18N["i18next Core"]
        EN["en.json"]
        MR["mr.json"]
        HI["hi.json"]
        STORE["AsyncStorage / MMKV<br/>(User Selection)"]
    end

    subgraph Backend
        USER_PROFILE["users.preferred_language"]
        API_ERRORS["Standardized Error Codes<br/>(e.g. ERR_SEATS_EXCEEDED)"]
    end

    STORE --> I18N
    LOCALE_DETECT -.->|Default if unselected| I18N
    EN --> I18N
    MR --> I18N
    HI --> I18N

    I18N --> UI["Mobile React Native UI"]
    API_ERRORS -->|Mapped by code| I18N
    I18N -.->|Sync preference| USER_PROFILE
```

### Localization Standards
1. **Per-User Scope:** Language preference is tied to individual user profiles, not tenant businesses. A kitchen manager can use `मराठी`, while the business owner uses `English` within the same catering organization.
2. **Deterministic Fallback:** Translation lookups default to `en` if a key is missing in `mr` or `hi`. In development mode, missing keys log explicit console warnings.
3. **Immutable Customer Data:** Client-provided text (customer names, custom menu item descriptions, special instructions) is rendered verbatim as entered and is never subjected to machine translation.
4. **Devanagari Font Hierarchy:** Native font stacks specify Devanagari-compliant fonts (such as `Noto Sans Devanagari` or system standard fonts) with generous line heights (+20%) to prevent glyph clipping of vowel matras (मात्रा).
5. **Locale Formatting:**
   - Currency: Indian Rupee (₹) formatted according to Indian numbering system (e.g., ₹1,50,000 using `en-IN` / `mr-IN` / `hi-IN`).
   - Dates/Times: Input and displayed in localized formats (e.g., १२ नोव्हेंबर २०२६); stored strictly in UTC ISO-8601 in PostgreSQL.

---

## 8. Financial Engine & Immutability Rules

### Financial Terminology
- **Per-Plate Rate:** Base rate per attendee for a specific food package.
- **Add-on Charges:** Itemized supplementary charges (live counters, special desserts, service crew, transport).
- **Subtotal:** `(Guest Count × Per-Plate Rate) + Sum(Add-ons)`.
- **Discount:** Fixed amount or percentage applied to Subtotal.
- **Taxable Base:** `Subtotal - Discount`.
- **Taxes (GST):** CGST (2.5%) + SGST (2.5%) for standard 5% catering GST slab, or composite rate where applicable.
- **Total Quotation Amount:** `Taxable Base + Taxes`.
- **Advance Paid:** Amount collected during booking confirmation.
- **Balance Receivable:** `Total Quotation Amount - Sum(Valid Payment Entries)`.

### Decimal Arithmetic Rules
1. All monetary values are processed and stored as **integer minor units (paise)** or PostgreSQL `NUMERIC(12,2)`. Under no circumstances are JavaScript floating-point numbers (`Number`) used for financial calculations.
2. Quotations store an **immutable JSON snapshot** of the calculations and individual line items at the moment of quote issuance. Changes to master menu item prices never mutate previously issued quotations.
3. All payment transactions represent append-only ledger entries in `payment_entries`. Deletions are forbidden; corrections are recorded as reversing ledger adjustments.

