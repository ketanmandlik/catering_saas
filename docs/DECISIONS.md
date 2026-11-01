# Caterly — Architecture Decision Records (ADRs)

---

## ADR-001: Bare React Native Community CLI for Caterer Mobile App

### Context
Caterly's Caterer Mobile App is the core daily driver for business owners, kitchen managers, and staff operating on iOS and Android devices. It requires dependable native performance, camera integration, background tasks, native sharing, and long-term upgrade control.

### Decision
Use **strict bare React Native Community CLI** (`react-native init`) with TypeScript and explicit `android/` and `ios/` projects.  
**Strictly Prohibit:**
- Expo-managed workflow (`create-expo-app`)
- Expo Router
- Expo Go

### Consequences
- **Positive:** Full direct access to native iOS (CocoaPods/Xcode) and Android (Gradle/Android Studio) toolchains, zero black-box runtime dependencies, custom native module compatibility, unconstrained optimization.
- **Negative:** Requires local native tooling (Xcode, Android SDK) during build and testing.

---

## ADR-002: Monorepo Orchestration with pnpm Workspaces & Turborepo

### Context
The SaaS platform comprises four applications (`mobile`, `portal`, `admin`, `api`) and shared libraries (`contracts`, `config`, `ui-tokens`). Maintaining separate repositories introduces version drift and contract fragmentation.

### Decision
Use **pnpm workspaces** combined with **Turborepo** for build pipelining and intelligent cache invalidation.

### Consequences
- **Positive:** Type-safe DTOs and validation schemas shared seamlessly across backend and frontend clients; atomic PRs; rapid local builds via Turbo cache.
- **Negative:** Workspace dependency management requires strict adherence to `workspace:*` protocols.

---

## ADR-003: NestJS + TypeORM with Parameterized SQL for Complex Queries

### Context
The backend requires robust modularity, standard dependency injection, automated OpenAPI generation, and performant relational queries across PostgreSQL.

### Decision
Use **NestJS** as the core backend framework and **TypeORM** for object-relational mapping:
- Standard CRUD and straightforward relations use TypeORM repositories and QueryBuilder.
- High-performance reporting, analytics aggregations, and financial audits use **dedicated repository methods with parameterized raw SQL**.
- Database migrations are strictly version-controlled (`synchronize: false`).

### Consequences
- **Positive:** Accelerated standard CRUD development while guaranteeing zero performance ceiling or ORM bloat for heavy reporting queries.
- **Negative:** Developers must maintain disciplined repository boundaries and write unit tests for custom raw SQL queries.

---

## ADR-004: Shared Database Multi-Tenancy with Row-Level Scoping

### Context
The platform caters to hundreds or thousands of catering businesses with varying inquiry volumes. Database-per-tenant introduces severe operational overhead, whereas separate schemas increase connection pool complexity.

### Decision
Implement a **pooled PostgreSQL database** where all tenant-owned entities include a non-nullable `tenant_id UUID REFERENCES tenants(id)`.
- Tenant context is extracted exclusively from the authenticated user's active membership JWT (`req.user.tenantId`).
- Client-supplied `tenant_id` parameters in mutation payloads are strictly ignored.
- Custom repository wrappers automatically inject `WHERE tenant_id = :tenantId`.

### Consequences
- **Positive:** Cost-effective infrastructure scaling, simplified schema migrations, straightforward aggregate platform reporting.
- **Negative:** Stringent test coverage required to prevent cross-tenant data leakage.

---

## ADR-005: Mobile OTP Authentication & Separate User Identity vs. Business Tenancy

### Context
Indian caterers and field managers predominantly operate via mobile devices and expect instant, frictionless phone-number-based login without complex passwords. Catering organizations also often have multiple phone numbers (e.g. owner and manager) or consultants operating across multiple businesses.

### Decision
1. Authenticate users via **verified mobile number + 6-digit SMS OTP**.
2. Decouple `users` (natural persons) from `tenants` (catering businesses) via `tenant_memberships`.
3. Allow inviting multiple phone numbers into a single business without spawning redundant tenants or trials.
4. Allow a single phone number to participate in multiple catering businesses via a tenant switcher.

### Consequences
- **Positive:** Passwordless UX tailored to Indian market reality; clean data architecture accommodating real-world staffing dynamics.
- **Negative:** Requires SMS provider abstraction and secure OTP rate-limiting / hash-storage lifecycle.

---

## ADR-006: One Calendar Month Professional Trial & Centralized Entitlements

### Context
To encourage platform adoption, caterers need immediate access to premium features (checklists, staff coordination) before committing to a paid plan. Trial abuse must be systematically prevented.

### Decision
1. Automatically grant a **1-calendar-month Professional trial** upon tenant registration, tracked immutably in `tenant_trial_history`.
2. Evaluate date boundaries using `Asia/Kolkata` timezone with proper end-of-month handling.
3. Enforce feature gates centrally via backend `EntitlementService` and guards, not just client-side UI hiding.
4. Provide Super Admin overrides (`FORCE_ENABLE`, `FORCE_DISABLE`) with required audit logging.

### Consequences
- **Positive:** Frictionless onboarding; airtight feature enforcement at the API level; audit-backed support controls.
- **Negative:** Requires backend guards on every protected route.

---

## ADR-007: Trilingual Localization (English, Marathi, Hindi) with i18next

### Context
Per **Section 14**, catering owners and kitchen staff in Maharashtra and across India frequently converse and work in Marathi and Hindi. Language accessibility is a decisive competitive moat.

### Decision
1. Implement trilingual support (`en`, `mr`, `hi`) in `apps/mobile` from MVP using `i18next` and bundled translation dictionaries.
2. Persist language choice per-user (`users.preferred_language`), enabling different staff members in one business to use different languages.
3. The brand name **Caterly** remains untranslated.
4. Customer-entered names, dishes, and notes are never machine-translated.
5. Devanagari typography uses native font stacks with adequate line-height spacing.

### Consequences
- **Positive:** Superior market penetration and usability among local catering businesses.
- **Negative:** All mobile screens, forms, dialogs, and errors must maintain synchronous translations across 3 language catalogs.

---

## ADR-008: Immutable Quotation Versions & Paired Financial Arithmetic

### Context
Menu item prices fluctuate over time. Changing a dish price in the master menu must never retroactively alter a past quotation sent to a customer. Financial calculations must be free of floating-point inaccuracies.

### Decision
1. Store currency as PostgreSQL `NUMERIC(12,2)` or integer minor units (paise).
2. Generate immutable quotation snapshots (`quotation_versions`) containing full serialized JSON snapshots of items, taxes, discounts, and calculations.
3. Once accepted or confirmed, quotation versions are permanently locked. Revisions produce incremented version snapshots (v1, v2, v3).

### Consequences
- **Positive:** Absolute audit reliability; legal and commercial defensibility for caterers.
- **Negative:** Additional JSON storage footprint per quotation version.

---

## ADR-009: Decoupling of Inquiries from Confirmed Bookings

### Context
Customers frequently request quotes on public pages or via WhatsApp. Automatically entering these as confirmed bookings creates calendar chaos and false revenue projections.

### Decision
Implement two decoupled state machines:
1. **Inquiry Lifecycle:** `NEW_INQUIRY` → `QUOTATION_SENT` → `NEGOTIATION` → `AWAITING_CONFIRMATION` → `CONFIRMED` / `CANCELLED`.
2. **Booking Lifecycle:** `CONFIRMED` → `IN_PROGRESS` → `COMPLETED` / `CANCELLED`.
3. Inquiries only graduate to Bookings upon explicit caterer action or recorded advance deposit.

### Consequences
- **Positive:** Clean operational calendar; high fidelity in conversion analytics.
- **Negative:** Caterers must perform an explicit conversion step to activate operational event tools (checklists, staff).

---

## ADR-010: Next.js App Router for Public Booking Pages (`/c/[slug]`)

### Context
Public booking pages require high-speed mobile loading, SEO indexing for local catering searches, rich social sharing cards (Open Graph preview on WhatsApp), and resilience against spam inquiries.

### Decision
Build `apps/portal` using **Next.js App Router** with Incremental Static Regeneration (ISR) and Server-Side Rendering (SSR) for `/c/[slug]`. Form submissions call a rate-limited, anti-spam protected NestJS public endpoint that resolves the caterer via validated slug.

### Consequences
- **Positive:** Fast page loads, SEO discovery for caterers, rich WhatsApp previews.
- **Negative:** Requires running a Next.js web application host alongside the NestJS API.

---

## ADR-011: Official Design System — Crisp Burgundy & Pure White

### Context
Caterly required an authoritative, unified visual identity across its mobile app, public booking website, and super admin panel. Earlier proposals suggested generic deep teal tones; however, culinary SaaS platforms benefit from a distinguished, appetite-stimulating, premium visual character that remains clean and legible during high-stress operations.

### Decision
Adopt **CRISP BURGUNDY & PURE WHITE** as the canonical design theme:
1. **Palette Standard:** Primary Burgundy (`#452829`), Primary Hover (`#382124`), Muted Wine (`#80565B`), Pure White (`#FFFFFF`), Alternate Gray (`#F8F9FA`), Subtle Surface (`#F1F3F5`), Primary Text (`#202124`), Secondary Text (`#57595B`), Border (`#E5E7EB`), Dark Sidebar (`#29292B`).
2. **Surface Hierarchy:**
   - **Mobile App:** White-first layout with minimal burgundy accents, compact cards, outline icons, and comfortable touch targets (48px).
   - **Customer Portal:** Pure white backgrounds, prominent inquiry CTAs, beautiful food photography, and responsive layouts.
   - **Super Admin:** Dark charcoal sidebar (`#29292B`), pure white cards and tables, compact layouts.
3. **No Green Brand Colors:** Green is reserved strictly for functional, semantic status indicators (`#15803D`).
4. **Typography & Spatial Standards:** Inter for Latin text; Noto Sans Devanagari for Marathi and Hindi (with 1.6 line height multiplier). Card radius: 12–14px; Button radius: 10–12px; subtle borders (`#E5E7EB`) instead of heavy drop shadows.

### Consequences
- **Positive:** Distinctive brand identity, exceptional legibility, high contrast (15.6:1), seamless trilingual rendering, and strict consistency across all web and mobile platforms.
- **Negative:** Requires strict discipline across developers to avoid introducing arbitrary colors or gradients outside the design system tokens.

