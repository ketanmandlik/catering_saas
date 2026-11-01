## Approved Product Branding — Caterly (Mandatory)

**Official Product Name:** Caterly

**Product Description:** A mobile-first, multi-tenant Catering Management SaaS platform.

**Branding across applications:**
- Caterer Mobile App: **Caterly**
- Public Booking Pages: **Caterly Booking**
- Super Admin Web Panel: **Caterly Admin**
- SaaS Platform: **Caterly**

**Tagline:** Your Catering Business, Simplified.

### Branding Requirements

1. Use **Caterly** consistently in the mobile app name, splash screen, onboarding, login, navigation, and application metadata.
2. Use Caterly branding on the public booking portal and Super Admin Panel.
3. Use `Caterly` as the user-facing application name. Keep internal monorepo folders such as `apps/mobile`, `apps/api`, `apps/portal`, and `apps/admin`.
4. Configure appropriate Android application labels and iOS display names.
5. Use a consistent design system across all applications.
6. Maintain English, Marathi, and Hindi localization support. The brand name **Caterly** must remain untranslated.
7. Use temporary app icons until the final Caterly logo and branding assets are approved.
8. Do not rename existing source files or packages unnecessarily.
9. Do not assume a domain name, trademark, or app-store listing is available without verification.

These branding requirements apply to every development phase, starting from Phase 0.

# Caterly SaaS — Phase-wise Development Master Plan and AI Coding Prompts

**Scope:** Mobile-first multi-tenant catering management platform, public booking pages, and SaaS super-admin portal.

**Non-negotiable stack**
- Caterer Mobile App: **React Native Community CLI (bare React Native), TypeScript**. **NO Expo-managed app, Expo Router, or Expo Go**. Individual Expo libraries may be used only if compatible with bare RN and justified.
- Public booking pages: **Next.js (App Router), TypeScript**.
- Super Admin: **React + Vite, TypeScript**.
- Backend: **NestJS + PostgreSQL + TypeORM**. Use TypeORM repositories/query builder for ordinary CRUD and straightforward joins; use parameterized raw SQL for genuinely complex queries and reporting. Keep raw SQL in dedicated repositories and test it.
- Monorepo: **pnpm workspaces + Turborepo**; shared contracts and validation schemas.

## 1. Product boundaries and ownership

| Surface | Who uses it | Responsibilities |
|---|---|---|
| Caterer mobile app | Caterer owner, manager, staff | Customer CRM, inquiries, bookings, menu packages, quotations, payments, event calendar, checklists, staff assignments, business settings, public-page configuration and QR sharing |
| Public booking pages | Customers, no login required for inquiry | Branded caterer profile, menus, pricing visibility toggle, event inquiry form, WhatsApp contact, source attribution |
| Super-admin web | SaaS owner/platform support | Caterer onboarding, plans, feature entitlements, trials, subscriptions, tenant status, aggregate platform analytics, audited support access |
| NestJS API | All surfaces | Auth, RBAC, tenant isolation, validation, workflows, PDFs, subscription enforcement, audit logs, notifications |

**Two ways to create work:** A customer submits an **inquiry** on a public page; a caterer can also create an inquiry/booking from the mobile app after a phone call, WhatsApp chat, or walk-in. Public submissions never auto-confirm a booking.

**Booking flow:** `NEW_INQUIRY → QUOTATION_SENT → NEGOTIATION → AWAITING_CONFIRMATION → CONFIRMED → IN_PROGRESS → COMPLETED`, plus `CANCELLED` with authorized transitions. Separate lead/inquiry status from operational event status where implementation benefits clarity.

## 2. Which coding assistant / CLI should you use?

### Primary recommendation: Antigravity IDE as the single implementation orchestrator

Because you already subscribe to Antigravity and want to conserve other limited coding credits, **use Antigravity for planning, scaffolding, implementation, test fixes, and reviews**. Avoid running Antigravity, Claude Code, Codex, and other agents concurrently against the same working tree: overlapping edits and conflicting architectural assumptions are the main source of chaos.

Use the built-in terminal for **ordinary commands** (`pnpm`, `git`, React Native CLI, CocoaPods, `psql`) and use Antigravity's coding agent for changes. You do **not** need to install another paid coding CLI for this project.

**Optional:** Use a second assistant only for read-only code review of a specific commit/diff, never for simultaneous implementation. If Antigravity offers planning vs execution modes, use planning first and approve the plan before edits.

### Local CLI commands (these are build tools, not competing AI agents)

```bash
# Verify tooling
node --version
corepack --version
pnpm --version
git --version
psql --version

# At repository root, install workspace dependencies
pnpm install

# Initialize bare React Native in a temporary directory or target apps/mobile
# Use the current documented React Native Community CLI command/version
npx @react-native-community/cli@latest init CatererMobile

# Run backend/web from monorepo (once scripts exist)
pnpm --filter api dev
pnpm --filter admin dev
pnpm --filter portal dev

# Bare RN Android/iOS (after native setup)
pnpm --filter mobile android
pnpm --filter mobile ios
```

> **Important:** React Native initialization flags and template support change. Check the currently installed Community CLI help before scaffolding, then integrate the generated bare project into `apps/mobile`. Do not let an agent silently replace it with Expo. On macOS, iOS builds require Xcode and CocoaPods; Android builds require Android Studio/SDK/JDK. Use `npx react-native doctor` from the mobile project to validate native prerequisites.

### Suggested project structure

```text
catering-saas/
├── apps/
│   ├── api/             # NestJS
│   ├── mobile/          # bare React Native CLI
│   ├── portal/          # Next.js public booking pages
│   └── admin/           # React + Vite super-admin
├── packages/
│   ├── contracts/       # shared TS types, Zod schemas, API DTO contracts
│   ├── config/          # lint, prettier, tsconfig
│   └── ui-tokens/       # color, spacing, typography tokens; not web components in RN
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API-CONTRACTS.md
│   ├── DB-SCHEMA.md
│   ├── FEATURE-MATRIX.md
│   ├── PHASE-STATUS.md
│   ├── DECISIONS.md
│   └── TEST-PLAN.md
├── pnpm-workspace.yaml
├── turbo.json
├── .env.example
└── README.md
```

## 3. Operating rules: how to avoid a messy codebase

1. **One phase, one branch, one agent, one acceptance review.** Do not ask an AI to build all apps and all modules in one giant execution.
2. Before each phase, ask Antigravity to inspect the repository, propose file changes and migrations, and stop for approval. Then paste the relevant implementation prompt below.
3. Require a **plan and changed-file list** before code edits. Do not permit unrequested dependency, architecture, package-manager, or database changes.
4. Maintain `docs/PHASE-STATUS.md` with completed work, outstanding bugs, commands run, screenshots and next steps.
5. After every phase: run typecheck, lint, tests, relevant app builds, API smoke tests, and manual happy-path checks. Commit only after passing.
6. Never use mock/local-only data as the final implementation. Temporary fixtures are permitted in isolated tests and Storybook-like previews, but every shipped screen must use real API data and meaningful loading/empty/error states.
7. **No destructive migrations** without explicit approval; TypeORM `synchronize: false` in all shared environments; use versioned migrations and seed scripts.
8. Secrets stay in environment variables, never in the mobile bundle or source control. All tenancy/plan checks happen server-side.
9. For any new endpoint, add request validation, authentication/authorization, tenant-scoping, tests, and API documentation.
10. Use concise pull-request-sized phases. If an agent cannot finish a phase in one session, ask for a checkpoint, not a sweeping rewrite.

### Standard pre-flight prompt — paste before every phase

```text
You are the lead engineer on an existing multi-tenant Catering SaaS monorepo. First inspect README.md, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/PHASE-STATUS.md, package.json, pnpm-workspace.yaml, and relevant code. Do not assume files exist. Summarize the current state, list dependencies and exact files to change, identify risks, and propose a small ordered implementation plan. STOP and wait for my approval before editing files. Preserve existing working functionality. Never initialize Expo or replace bare React Native CLI. Do not use mock data as the final source of truth. After approval implement only the requested phase, run relevant checks, update docs/PHASE-STATUS.md, and report changed files, commands/results, unresolved issues, and manual validation steps. If any required tool or permission is unavailable, say so rather than claiming success.
```

## 4. Product design direction

**Design theme:** **CRISP BURGUNDY & PURE WHITE**  
Attractive, modern, highly legible, restrained, and optimized for busy catering operators. Avoid flashy gradients, cramped cards, tiny fonts, unnecessary animations, and complex multi-step forms. No green brand colors (semantic status colors may be used where appropriate).

**Official color palette:**
- Primary Burgundy: `#452829`
- Primary Hover: `#382124`
- Muted Wine: `#80565B`
- Main Background: `#FFFFFF`
- Alternate Background: `#F8F9FA`
- Subtle Surface: `#F1F3F5`
- Primary Text: `#202124`
- Secondary Text: `#57595B`
- Border: `#E5E7EB`
- Dark Sidebar: `#29292B`

**Design priorities by surface:**
- **Caterly Mobile:** Highest priority for UI quality. Extremely crisp, attractive, modern, native-feeling interface. White-first design with minimal burgundy accents. Compact dashboard cards, clear navigation, consistent typography, spacing, and outline icons. Trilingual support (English, Marathi, Hindi).
- **Caterly Customer Website (Portal):** Highest priority for UI quality. Crisp, premium, mobile-first booking experience with pure white backgrounds, beautiful food imagery, responsive layouts, and prominent inquiry CTAs.
- **Caterly Super Admin:** Professional, clean, desktop-first dashboard with dark charcoal sidebar (`#29292B`), pure white cards, tables, and content surfaces with compact layouts.

**Shared design standards:**
- Typography: Inter for English/Latin text; Noto Sans Devanagari for Marathi and Hindi.
- 8px spacing system with smaller increments (2px, 4px) where appropriate.
- Card radius: 12–14px; Button radius: 10–12px.
- Subtle borders (`#E5E7EB`) instead of heavy drop shadows.
- Consistent outline icon style.
- Accessible contrast and comfortable touch targets (at least 44–48px).
- Robust states: loading skeletons, clean empty states, clear error messages, and disabled states.
- Money formatted in INR (`₹`), dates/times formatted in Indian locale by default, timestamps stored in UTC.

**UX principle:** One-tap means *one tap to start a task or execute a safe action*—not skipping review for price changes, customer messaging, or payments. Require confirmation for consequential actions.

## 5. Phase map and dependency order

| Phase | Primary surface | Deliverable | Gate to move on |
|---|---|---|---|
| 0 | All | Product requirements, workflows, feature matrix, architecture | Docs reviewed |
| 1 | Monorepo | Workspace, CI, lint/typecheck, env templates | All skeletons build |
| 2 | API | PostgreSQL, tenant model, migrations, auth/RBAC | Tenant isolation tests pass |
| 3 | API + Admin | Plans, entitlements, caterer lifecycle | Feature gating tests pass |
| 4 | Mobile | Bare RN setup, navigation, design system, auth | iOS/Android builds and login work |
| 5 | API + Mobile | Business profile, customers, menu/packages | CRUD end-to-end verified |
| 6 | API + Mobile | Inquiries, bookings, event calendar | State machine and conflicts tested |
| 7 | API + Mobile | Pricing, quotations, PDF, share | Quote calculation tests pass |
| 8 | API + Mobile | Manual payments, event checklist, staff | End-to-end event walkthrough passes |
| 9 | Portal + API | Public branded pages, inquiry, QR/WhatsApp | Public inquiry reaches correct tenant |
| 10 | Admin | Full super-admin operational dashboard | Admin actions audited and authorized |
| 11 | All | Notifications, polish, security, observability | Production readiness checklist |
| 12 | All | Pilot launch, feedback, release | 2–3 pilot caterers validated |

The ordering intentionally delivers the backend and a usable caterer app before the public portal. It also establishes subscriptions early, so plan restrictions are enforced from the start.

---

# 6. Copy-paste Antigravity prompts — phase by phase

## Phase 0 — Product requirements and architecture (NO CODE)

```text
Act as a principal product engineer and solution architect. Prepare the implementation blueprint for a mobile-first, multi-tenant Catering Management SaaS. Surfaces: bare React Native CLI caterer app; Next.js App Router public booking pages; React+Vite super-admin; NestJS API + PostgreSQL. Scope includes mobile OTP onboarding, owner/team invitations, one-month trial, super-admin subscription overrides, business profile, customers, menus/packages, manual and public inquiries, booking lifecycle, event calendar, quotations/PDF, manual payment tracking, event checklists, staff assignments, QR and WhatsApp sharing, subscription plans and feature gates.

Create docs/ARCHITECTURE.md, docs/DB-SCHEMA.md, docs/API-CONTRACTS.md, docs/FEATURE-MATRIX.md, docs/DECISIONS.md, docs/TEST-PLAN.md and docs/PHASE-STATUS.md. Define roles and permissions, tenant isolation, plan entitlements, inquiry-to-booking states, data retention, consent and customer contact data handling, financial terminology, and source attribution. Include a screen inventory for each app and a module dependency graph. Explicitly distinguish an inquiry from a confirmed booking. Do not write application code. Flag decisions that need product-owner approval.
```

**Accept when:** workflows, schema, roles, screen inventory and MVP boundaries are documented and approved.

## Phase 1 — Monorepo and tooling

```text
Set up pnpm workspaces and Turborepo with apps/api (NestJS), apps/mobile (strict bare React Native Community CLI), apps/portal (Next.js App Router), apps/admin (React+Vite), packages/contracts, packages/config and packages/ui-tokens. TypeScript strict mode, ESLint, Prettier, env examples, consistent scripts, gitignore, basic CI. The mobile app MUST have android/ and ios/ native folders and must NOT be initialized with create-expo-app, Expo Router, or Expo Go. If using Expo modules later, verify compatibility with the bare project first. Make all four app skeletons run independently. Add exact macOS setup/run commands to README. Do not build product features in this phase.
```

**Accept when:** dependency installation, lint/typecheck, API startup, both web dev servers and native build checks work.

## Phase 2 — Database, tenants, authentication and authorization

```text
Implement NestJS PostgreSQL persistence using TypeORM, versioned migrations (synchronize:false), config validation, structured errors, Swagger/OpenAPI and health endpoint. Model tenants/caterers, users, verified phone identities, invitations, memberships, roles/permissions, business profiles, audit logs, and soft-delete/status as appropriate. Add mobile-number OTP authentication as the primary login method, secure OTP challenge lifecycle (hashed OTPs, expiry, resend cooldown, attempt limits, abuse prevention), JWT access/refresh token strategy, secure token rotation, tenant context derived from authenticated membership (never trust a tenant_id supplied by an ordinary client), RBAC guards, ownership checks and tenant-scoped repositories. Public endpoints will later resolve tenant by validated slug. TypeORM repositories/query builder for simple CRUD; parameterized raw SQL only when query complexity warrants it. Write automated cross-tenant access tests, authorization tests and migration/seed scripts. No global data leaks.
```

**Accept when:** Tenant A cannot access Tenant B’s records through any tested endpoint.

## Phase 3 — Plans, subscriptions and feature entitlements

```text
Implement SaaS plan definitions, plan features/limits, tenant subscriptions, trial/active/past_due/expired/cancelled states, tenant suspension as a separate business status, subscription events, trial history, admin access overrides and admin-only entitlement changes. Each newly registered eligible tenant gets one calendar month of Professional trial (calendar-month date arithmetic in a defined timezone); joining users do not start new trials. Provide super-admin force-enable/force-disable, trial extension, plan change and complimentary access, with actor/reason/timestamp audit trails. Preserve tenant data and read/renewal access after expiry; block premium mutations at API level. Resolve effective access from tenant status, subscription dates/status, override and plan entitlements, rather than one boolean. Starter: customers, bookings, menus, quotations, manual payments, calendar. Professional adds checklists, staff, expense/profit reporting later. Business reserves advanced inventory/AI for future versions (do not implement these modules). Design entitlement checks as backend guards/services and return explicit errors. Build minimal admin APIs and seed example plans; billing may start with admin-managed/manual subscription status, but clearly mark it as such—do not claim payment-gateway billing exists. Add tests for upgrades, expiry, grace periods and feature gating.
```

**Accept when:** backend denies unauthorized premium features regardless of hidden UI.

## Phase 4 — Caterer mobile app foundation (bare React Native)

```text
In apps/mobile implement a polished, accessible React Native CLI app in TypeScript. Verify native android/ and ios/ projects exist; do NOT create an Expo-managed app or use Expo Router. Use React Navigation, a maintained state/query library (e.g. TanStack Query), secure token storage, API client, form validation, loading/empty/error states and role-aware navigation. Screens: splash/session restore, login, mobile OTP login, new-business registration vs invitation acceptance, onboarding, home dashboard, events, inquiries, customers, more/settings. Build reusable mobile-native components: buttons, fields, cards, bottom sheets, status badges, confirmation dialogs, toasts and skeletons. Use the design tokens in this document. No hardcoded mock business data in production screens. Wire login/session to real NestJS endpoints and test on simulator/device.
```

**Accept when:** user can authenticate, restore session, log out and navigate real empty states on iOS/Android.

## Phase 5 — Business profile, customers, menus and packages

```text
Implement end-to-end caterer business profile (name, logo, phone, service areas, address, business description, optional WhatsApp number), customer CRM, menu categories/items, menu packages, per-plate pricing, optional add-ons and pricing visibility setting. Add TypeORM entities/migrations, tenant-scoped APIs, validation, tests and React Native screens. Caterers must create/edit/search customers, configure menus/packages and see saved records after restarting the app. Use secure file upload for images with size/type checks and storage abstraction. Keep forms short and usable on small phones. Add sensible empty states and confirmation for destructive actions.
```

**Accept when:** all records persist in PostgreSQL and are isolated by tenant.

## Phase 6 — Inquiries, bookings and event calendar

```text
Build tenant-scoped inquiry and booking modules and mobile screens. Caterers can create inquiries for customers from phone/WhatsApp/walk-in/referral, convert accepted inquiries to bookings, attach event date/time, venue, guest count, selected menu and notes. Implement documented status transitions, event list/calendar, filters, duplicate/conflict warnings and source attribution. Public inquiries will be added in Phase 9 but must use the same canonical inquiry service. Do not auto-confirm public inquiries. Handle cancellations and edits with audit events. Test state transitions, double submission, authorization and date/time-zone edge cases.
```

**Accept when:** caterer can manually create, quote/confirm and track an event through valid statuses.

## Phase 7 — Quotation calculator, PDF and WhatsApp share

```text
Implement server-side deterministic quotation calculations: guests × unit price, selected package, add-ons, service/transport charges, discounts, taxes when configured, and explicit rounding. Persist immutable quotation versions/snapshots so historical quotes do not change when menu prices change. Generate a clean branded PDF with caterer identity, itemized charges, total, validity and terms. Build mobile quote preview, revise, download and share actions using native sharing; WhatsApp share must not imply automated WhatsApp Business API messaging. Add unit tests for arithmetic, currency precision, discount/tax order and PDF generation; enforce tenant permissions. Keep complex reporting SQL separate and parameterized.
```

**Accept when:** quotation is accurate, revision-safe, branded and shareable from the phone.

## Phase 8 — Manual payment tracking, checklists and staff

```text
Implement event payment ledger (advance/partial/final), payment method (cash/UPI/bank transfer), references, refunds/adjustments with audit history, and remaining-balance calculations. Do not claim bank-verified payment unless a gateway is integrated. Add event checklist templates and task completion, staff directory, availability and event assignments with basic overlap warnings. Build one-tap quick actions on mobile: record payment, call/WhatsApp customer, open venue in maps, assign staff, mark task complete. Apply RBAC and subscription gating. Test ledger invariants, edits, negative amounts, concurrent updates and assignment conflicts.
```

**Accept when:** complete a sample event from inquiry to quote to advance payment to checklist/staff to completion.

## Phase 9 — Public booking pages + QR + WhatsApp link

```text
Build apps/portal using Next.js App Router, TypeScript, responsive mobile-first design, accessible forms and SEO metadata. Public route /c/[slug] loads only the published caterer business profile, gallery, services, packages and public price visibility. Include Request Quotation CTA, event inquiry form (name, contact, date, guest count, event type, menu preference, notes), consent notice and confirmation state. The form calls a rate-limited, spam-protected NestJS public inquiry endpoint; resolve tenant from validated slug, never a client-provided tenant_id. Inquiries appear immediately in the correct caterer's mobile inbox. Caterer app can copy public URL, share to WhatsApp, and download/share a branded QR image for that URL. Support optional tracking source parameters for QR/event/WhatsApp with safe validation. Provide a friendly unpublished/invalid-page state. Never expose private customer data, internal admin endpoints or private menu costs. Optimize mobile loading, image sizes, accessibility and search preview.
```

**Accept when:** scanning a printed QR and clicking a WhatsApp link open the correct public page; a submitted inquiry reaches only that caterer.

## Phase 10 — Complete Super Admin web panel

```text
In apps/admin build a clean React+Vite TypeScript Super Admin Panel, desktop-first but responsive. Use secure admin authentication and privileged backend endpoints. Pages: overview KPIs, caterer directory/detail, onboarding/status, subscription plans/features, tenant subscription management, trial/renewal status, support/audit history and basic platform metrics. Implement search, filters, pagination, confirmation dialogs and clear empty/error states. Super admin may suspend/reactivate tenants and assign plans; every privileged mutation must be audited. Avoid unrestricted browsing of caterer customer details by default; any support access must be explicit, authorized, scoped and logged. Use real APIs, not static sample arrays.
```

**Accept when:** super admin can onboard a tenant, change plan, and observe entitlement effects on the mobile app.

## Phase 11 — Hardening, notifications and production readiness

```text
Harden all four apps. Add mobile push notifications where practical, or reliable in-app notifications first; public inquiry alerts, quote follow-ups, event reminders and payment-due reminders must respect customer consent and messaging policy. Implement API rate limits, input sanitization, request size limits, secure uploads, refresh-token revocation, logs/monitoring, error reporting, DB backups/restore rehearsal, indexes, pagination, accessibility checks, and production environment configuration. Add API integration tests and a small end-to-end journey covering public inquiry → mobile review → quote → booking → payment → completion. Run dependency/security checks. Document privacy, deletion/export procedures, and operational runbooks. Do not mark production-ready until release criteria pass.
```

**Accept when:** documented security, performance, backup and end-to-end checks pass.

## Phase 12 — Pilot release and feedback

```text
Prepare a limited pilot with 2–3 real caterers. Provide onboarding checklist, sample menus, test QR standee, app distribution steps (Android internal testing; iOS TestFlight if needed), feedback form, support process, metrics and a prioritized issue tracker. Measure time to create inquiry, time to share quote, inquiry-to-confirmation conversion, app crashes and support requests. Fix critical defects before adding more modules. Produce a release readiness report and a phase-2 roadmap based on observed usage, not assumptions.
```

**Accept when:** pilot users can independently perform core workflows and critical issues are resolved.

---

# 7. Recommended feature plan matrix (initial proposal)

| Feature | Starter | Professional | Business |
|---|---|---|---|
| Business profile / public booking page / QR | ✓ | ✓ | ✓ |
| Customers, inquiries, manual bookings | ✓ | ✓ | ✓ |
| Menu/packages, quotation PDF, WhatsApp share | ✓ | ✓ | ✓ |
| Manual payment ledger, event calendar | ✓ | ✓ | ✓ |
| Event checklists | — | ✓ | ✓ |
| Staff assignments | — | ✓ | ✓ |
| Advanced reporting | — | Later | Later |
| Inventory, AI assistant | — | — | Future (not MVP) |

**Pricing:** configure in Super Admin; do not hardcode prices into app binaries. Test pricing with pilot users before publishing a final rate card.

# 8. Data model starter checklist

Minimum entities (final naming decided in Phase 0): `tenants`, `business_profiles`, `users`, `user_phone_numbers`, `otp_challenges`, `tenant_invitations`, `tenant_memberships`, `roles`, `permissions`, `plans`, `plan_features`, `subscriptions`, `subscription_overrides`, `subscription_events`, `tenant_trial_history`, `customers`, `menu_categories`, `menu_items`, `menu_packages`, `package_items`, `inquiries`, `bookings`, `events`, `quotation_versions`, `quotation_lines`, `payment_entries`, `event_checklist_items`, `staff_profiles`, `staff_assignments`, `public_page_settings`, `lead_sources`, `audit_logs`.

Use UUID IDs where appropriate, `tenant_id` on tenant-owned tables, foreign keys, unique constraints, created/updated timestamps and indexes aligned with actual query patterns. Financial values should use exact decimal types or integer minor units, not JavaScript floating-point arithmetic.

# 9. API endpoint sketch (adjust after architecture review)

```text
POST   /auth/login
POST   /auth/refresh
GET    /me
GET    /business/profile
PATCH  /business/profile
GET    /customers
POST   /customers
GET    /menus/packages
POST   /menus/packages
GET    /inquiries
POST   /inquiries
POST   /inquiries/:id/convert
GET    /bookings
POST   /bookings
PATCH  /bookings/:id/status
POST   /bookings/:id/quotations
GET    /bookings/:id/quotations/:quoteId/pdf
POST   /bookings/:id/payments
GET    /events
GET    /events/:id/checklist
POST   /events/:id/staff-assignments
GET    /public/caterers/:slug
POST   /public/caterers/:slug/inquiries
GET    /admin/tenants
PATCH  /admin/tenants/:id/status
GET    /admin/plans
PATCH  /admin/tenants/:id/subscription
```

All authenticated tenant APIs require membership and permissions. Public endpoints require separate validation, rate limiting, privacy filtering and spam protection.

# 10. Daily Antigravity workflow

1. Open **only** the `catering-saas` repository workspace in Antigravity.
2. Create a branch: `git switch -c phase-04-mobile-foundation` (adjust phase number).
3. Paste the **standard pre-flight prompt** and the selected **phase prompt**.
4. Review the proposed plan and dependencies; explicitly approve edits.
5. Let the agent implement a small chunk; ask it to run lint, typecheck, tests and the relevant app build.
6. Launch the app yourself, test the documented scenario, and attach screenshots/errors to the next prompt if needed.
7. Ask the agent to update `docs/PHASE-STATUS.md`, list exact changed files and outstanding issues.
8. Commit: `git add . && git commit -m "feat: complete phase 04 mobile foundation"`.
9. Start the next phase only when the previous acceptance gate passes.

### If the agent gets stuck — recovery prompt

```text
Stop feature development. Inspect the current git diff and docs/PHASE-STATUS.md. Identify the first failing command or test, explain the root cause with evidence, and propose the smallest safe fix. Do not refactor unrelated modules, do not add new packages without approval, and do not replace React Native CLI with Expo. Apply only the approved fix, rerun the failed checks, and report what remains unresolved.
```

### If you have limited coding credits — efficiency prompt

```text
Minimize token and tool usage. Inspect only the files relevant to this phase. First give a concise plan; then implement one cohesive feature at a time. Reuse existing components and patterns. Do not regenerate files that already work. Do not run all-app builds repeatedly; run targeted checks during development and the full gate once at phase end. Keep status updates brief and actionable.
```

# 11. Launch checklist

- [ ] Bare RN native Android and iOS projects compile; no Expo-managed workflow.
- [ ] All screens use real API-backed state; loading/empty/error states are present.
- [ ] Tenant A cannot view or modify Tenant B’s data.
- [ ] Backend subscription entitlements are enforced.
- [ ] Public page works without login and shows only published fields.
- [ ] QR and WhatsApp links resolve to the correct tenant.
- [ ] Public form is protected against abuse and stores customer consent where needed.
- [ ] Inquiry does not auto-confirm a booking.
- [ ] Caterer can manually create bookings for customers.
- [ ] Quotations use versioned snapshots and correct decimal arithmetic.
- [ ] Payment tracking is clearly manual unless verified by payment integration.
- [ ] Super-admin changes are authorized and audited.
- [ ] Backups, monitoring, privacy processes and incident response are documented.
- [ ] Pilot caterers can complete the full booking workflow on mobile.

**Next action:** Start with **Phase 0** in Antigravity. Approve the architecture and feature matrix before any scaffolding. Then implement Phases 1–3 as the shared foundation, Phase 4 onward for the caterer app, and Phase 9 for the public pages.

---

# 12. Flexible Development Workflow — Resume Anytime (No Fixed Day Deadline)

> **This section supersedes any time-boxed or 7-day sprint guidance.** Development is phase-based, not calendar-based. Work whenever time is available, and never skip a validation gate to meet an arbitrary deadline.

## 12.1 Which file is the Master Development Plan?

- **Master Development Plan:** `Catering_SaaS_Development_Master_Plan.md` (this file). It is the source of truth for product scope, technology decisions, architecture, development phases, and acceptance criteria.
- **Phase Status:** `docs/PHASE-STATUS.md`. It is the source of truth for verified implementation progress, blockers, changed files, and the exact next action.
- The previous `Catering_SaaS_7_Day_Sprint_Plan.md` is **optional and not required**. Do not use its calendar deadlines to decide what to implement next.

Keep both required files in the **same project repository**. Suggested layout:

```text
catering-saas/
├── Catering_SaaS_Development_Master_Plan.md
├── docs/
│   └── PHASE-STATUS.md
├── apps/
├── packages/
└── ...
```

If `docs/PHASE-STATUS.md` does not exist on the first session, create it after inspecting the repository and master plan. Do **not** mark work complete without evidence.

## 12.2 Daily startup prompt — copy into Antigravity whenever you resume

```text
You are continuing an EXISTING Catering Management SaaS project. This is a flexible, phase-based project with NO fixed daily or weekly deadline.

Before changing any code:
1. Read the complete `Catering_SaaS_Development_Master_Plan.md` at the repository root. Treat it as the product, architecture, technology, and scope source of truth.
2. Read `docs/PHASE-STATUS.md` to understand completed, in-progress, blocked, and pending phases. If missing, inspect the codebase and create an evidence-based initial status file.
3. Inspect `git status`, recent commits, and only the relevant existing code, configuration, migrations, and tests. Cross-check the status file against actual implementation; do not assume claims in the status file are correct.
4. Summarize concisely: (a) verified completed work, (b) current phase and its remaining tasks, (c) blockers or failing checks, (d) the SINGLE next logical task, and (e) exact files likely to change.
5. Present a short implementation plan and WAIT for my approval before editing code.

Once I approve:
6. Continue the current incomplete phase; do not jump ahead or recreate completed functionality.
7. Preserve all mandatory technology constraints: bare React Native Community CLI with android/ios native folders (NO Expo-managed app); Next.js public pages; React + Vite super admin; NestJS + PostgreSQL + TypeORM for straightforward queries and parameterized raw SQL for complex queries.
8. Preserve tenant isolation, RBAC, backend subscription feature guards, public inquiry vs confirmed booking separation, and existing API contracts.
9. Implement the smallest coherent next task. Reuse existing patterns. Do not overwrite files or make unrelated refactors; ask before significant architectural changes or adding major dependencies.
10. Run targeted lint/typecheck/tests and relevant functional verification. Clearly distinguish verified behavior from untested work.
11. Update `docs/PHASE-STATUS.md` with evidence, changed files, commands/results, remaining tasks, blockers, and the exact next action. Do not mark a phase COMPLETE until its acceptance criteria pass.
12. Show me a concise summary and a suggested Git commit message. Do not commit or push unless I approve.

IMPORTANT: No mocks in completed end-to-end flows, no Expo-managed workflow, no cross-tenant data leakage, and no starting another phase until the current phase's acceptance gate passes.
```

## 12.3 End-of-session prompt — copy before you stop for the day

```text
I am stopping development for now. Do not start a new feature.
1. Check `git status` and summarize modified/untracked files.
2. Run the practical targeted checks for the work completed in this session.
3. Update `docs/PHASE-STATUS.md` with: current phase, completed and verified tasks, unfinished tasks, known bugs/blockers, exact commands and test results, files changed, and the FIRST task to resume next time.
4. Record any required environment setup or manual verification steps without storing secrets.
5. Give me a short restart summary and suggested commit message. Ask before committing or pushing.
```

## 12.4 Required `docs/PHASE-STATUS.md` format

```markdown
# Catering SaaS — Phase Status
Last updated: YYYY-MM-DD
Current phase: Phase N — <name>
Overall state: NOT STARTED | IN PROGRESS | BLOCKED | VERIFIED COMPLETE

## Phase checklist
- [ ] Phase 0 — ...
- [ ] Phase 1 — ...
<!-- Include ALL phases exactly as named in the Master Development Plan. -->

## Current phase acceptance criteria
- [ ] Criterion 1 — evidence / command
- [ ] Criterion 2 — evidence / command

## Verified completed work
- Feature — files — test/verification evidence

## In progress / pending
- Task — exact next step

## Known issues and blockers
- Issue — reproduction — impact — proposed fix

## Checks executed
- `command` — PASS/FAIL/NOT RUN — relevant output

## Changed files
- `path` — reason

## Decisions and constraints
- Decisions made this session, with reasons

## Resume here next session
1. First action: ...
2. Relevant files: ...
3. Verification command: ...
```

## 12.5 Practical rules for uninterrupted, low-credit development

1. Keep the master plan stable; change it only when scope or architecture is deliberately revised. Update phase status at the end of **every** working session.
2. One Antigravity coding agent at a time; do not run multiple agents modifying the same repository concurrently.
3. Ask for a plan before code changes; implement one small coherent task at a time.
4. Prefer inspecting existing files over regenerating components; avoid unnecessary large-context scans.
5. Use Git commits after verified milestones. Never rely solely on agent chat history as the record of progress.
6. If a phase is blocked, document the blocker and fix it before advancing, unless an explicitly approved independent task can proceed safely.
7. If the agent loses context, start a new conversation and paste the **Daily startup prompt**; the repository and phase status should be sufficient to resume.
8. A feature is COMPLETE only when it works against the real API/database where applicable and its acceptance checks pass.

**Recommended daily routine:** Open project → paste Daily startup prompt → review plan → approve one task → test → paste End-of-session prompt → review status → commit verified work.


# 13. Approved Authentication, Multi-Number, Trial and Subscription Requirements (MANDATORY)

> **Implementation authority:** This section clarifies and supersedes any vague or conflicting wording in earlier phases. Antigravity must implement these requirements in the relevant existing phases (especially 0, 2, 3, 4 and 10), not as a separate final-phase afterthought. Keep `docs/PHASE-STATUS.md` aligned. No fixed-day deadline.

## 13.1 Product rules and decisions

| Topic | Required behavior |
|---|---|
| Primary caterer login | Verified Indian mobile number + SMS OTP; no password required for caterer app MVP |
| Identity versus business | `user` is a person/login identity; `tenant` is a catering business; `tenant_membership` connects them |
| Two numbers for one caterer | Two independently verified user identities can be invited to **one** existing tenant; do not create a second tenant or subscription |
| One user in several businesses | After OTP login, present tenant picker if multiple active memberships exist |
| New-business onboarding | OTP verification → choose **Register New Business** or **Join Existing Business** → create tenant/owner membership only for new registration |
| Staff onboarding | Owner/admin invites phone number with role; invited user verifies number and accepts a single-use, expiring invitation |
| Roles | OWNER, ADMIN, MANAGER, STAFF with explicit per-module permissions; never treat all tenant users as owners |
| Trial duration | One **calendar month** per eligible newly created tenant, with UTC timestamps and explicitly defined billing timezone/date arithmetic |
| Trial plan | Professional; trial starts only when a new tenant is successfully created, not on every login or invited membership |
| Trial abuse | Store immutable trial-grant history; flag suspicious repeat registrations for review, avoid unreliable automatic merges |
| Expiry | Keep data and basic account/renewal access; restrict premium write actions and show upgrade state |
| Subscription management | Super Admin can assign plan, activate/deactivate access, extend trial, grant complimentary access and suspend/reactivate business |
| Overrides | `NONE`, `FORCE_ENABLE`, `FORCE_DISABLE` with optional expiration, reason, actor and audit record; explicit precedence rules |
| Payment collection | MVP supports manual subscription activation/recording; do not claim automatic recurring billing exists |
| Security | Backend enforces tenant membership, role permissions, subscription entitlement and tenant status for every protected route |

## 13.2 Detailed mobile OTP flows

**New owner:** enter mobile → send OTP → verify OTP → choose register new business → enter business name/details → create tenant + OWNER membership in a transaction → grant eligible one-month Professional trial exactly once → open dashboard.

**Returning user:** enter mobile → verify OTP → fetch memberships → choose business if needed → validate tenant status and entitlements → open appropriate role-based dashboard. Expired subscription must not prevent access to account/renewal screens.

**Additional owner/admin/staff:** existing OWNER/authorized ADMIN opens Team → Invite Member → enters phone and role → backend creates time-limited single-use invitation → invited user verifies ownership of that phone number → accepts invitation → joins same tenant. Joining must **never** generate a new tenant or new trial. If number is already registered, add membership to existing identity after verification and authorization.

**Security:** normalize phones to E.164; unique verified phone identity; SMS provider abstraction; store OTP hash (never plaintext); short expiry; max verification attempts; resend cooldown; per-phone/IP/device rate limits; generic responses to avoid enumeration; safe retry/idempotency; short-lived access token, refresh rotation/revocation; secure native token storage; logout-all-sessions option. SMS delivery failures must be handled without bypassing verification. Provide a strictly development-only OTP provider that cannot run in production. Do not log OTPs or secrets.

## 13.3 Suggested persistence and integrity constraints

- `users`: stable user ID and profile; no business-specific data here.
- `user_phone_numbers`: user_id, E.164 phone, verified_at, primary flag; unique verified phone across active identities; MVP may limit one number per user.
- `otp_challenges`: phone, hashed code, expires_at, attempts, resend and verification metadata, consumed_at; retention policy.
- `tenants`: business details and independent `business_status` (`ACTIVE`, `SUSPENDED`).
- `tenant_memberships`: tenant_id, user_id, role, status, invited_by, joined_at; unique `(tenant_id,user_id)`.
- `tenant_invitations`: tenant_id, target phone, role, hashed single-use token, expires_at, accepted_at, inviter.
- `plans`, `plan_features`: features/limits and effective entitlements.
- `subscriptions`: tenant_id, plan_id, status, starts_at, trial_ends_at, current_period_ends_at, cancelled_at; clear subscription lifecycle.
- `tenant_trial_history`: tenant_id, grant date, source and eligibility decision; enforce only one automatic trial grant per tenant.
- `subscription_overrides`: tenant_id, type, granted_plan_id where applicable, reason, actor_user_id, starts_at, expires_at, revoked_at.
- `subscription_events` / `audit_logs`: immutable actor, tenant, before/after state, timestamp, reason.

Use TypeORM entities and migrations for normal persistence; use parameterized raw SQL only for genuinely complex reporting queries. Set `synchronize: false` outside throwaway development environments. Use transactions for onboarding, invitations and plan mutations; handle concurrent submissions and unique constraint failures.

## 13.4 Effective access evaluation and admin controls

Define a centralized `EntitlementService` and guard rather than relying on UI locks or one `is_subscription_active` field:

1. Verify authenticated user and current tenant membership/role.
2. Deny operational access for `SUSPENDED` tenant, while permitting explicitly authorized support/account flows.
3. Evaluate non-expired `FORCE_DISABLE` first; deny premium actions.
4. Evaluate non-expired `FORCE_ENABLE` and its explicit plan scope (do not silently grant all future features).
5. Otherwise evaluate trial/paid status **and** time bounds, then plan features and limits.
6. Return machine-readable entitlement result and stable error code; expose upgrade screen to mobile.
7. Record all Super Admin changes with actor, reason, previous value, new value and timestamps.

Super Admin web UI must include: tenant detail, current plan/status, trial start/end, effective access, subscription enable/disable, trial extension, plan change, complimentary access with optional expiry, business suspension/reactivation, and audit timeline. Require confirmation for destructive/restrictive actions and protect these endpoints with platform-admin authorization. Manual paid activations must record a payment reference or documented complimentary reason; do not misrepresent offline payments as gateway-verified.

## 13.5 API contracts to finalize in Phase 0

```text
POST   /auth/otp/request
POST   /auth/otp/verify
POST   /auth/refresh
POST   /auth/logout
GET    /me/tenants
POST   /tenants/register
POST   /tenants/:tenantId/invitations
POST   /tenants/invitations/accept
GET    /tenants/:tenantId/team
GET    /tenants/:tenantId/entitlements
GET    /admin/tenants/:tenantId/subscription
PATCH  /admin/tenants/:tenantId/subscription
POST   /admin/tenants/:tenantId/trial/extend
POST   /admin/tenants/:tenantId/access-overrides
DELETE /admin/tenants/:tenantId/access-overrides/:overrideId
PATCH  /admin/tenants/:tenantId/business-status
GET    /admin/tenants/:tenantId/subscription-audit
```

These are proposed contracts; consolidate with earlier API routes rather than creating duplicates. Use validated DTOs, authenticated tenant context, idempotent mutation semantics, and documented response/error shapes. Public booking inquiry submission remains unauthenticated but separately rate-limited and spam-protected.

## 13.6 Mandatory acceptance tests

- [ ] New verified mobile creates a user, and new business registration creates exactly one tenant, OWNER membership and one trial.
- [ ] Second number invited to existing business accesses same customers/bookings, without another tenant/trial.
- [ ] User with memberships in two businesses selects tenant; no cross-tenant reads or writes.
- [ ] Uninvited verified phone cannot join another tenant just by entering its name or ID.
- [ ] Trial is one calendar month according to documented timezone behavior, including end-of-month dates.
- [ ] Trial expiry blocks gated mutations but preserves data and renewal/account access.
- [ ] Super Admin can extend trial, switch plan, force-enable/force-disable, and suspend/reactivate with audited reason.
- [ ] Override precedence and override expiration are tested.
- [ ] Staff without billing privileges cannot alter subscriptions or invite owners.
- [ ] OTP expiry, wrong attempts, resend limits, SMS failure, concurrent verification and token rotation are tested.
- [ ] Mobile feature hiding is backed by API enforcement, including direct API calls.
- [ ] Manual subscription payment records are not labeled as payment-gateway verified.

## 13.7 Copy-paste Antigravity change-request prompt

```text
Read Catering_SaaS_Development_Master_Plan.md in full, especially Section 13, and read docs/PHASE-STATUS.md. Inspect existing auth, tenant, subscription, mobile onboarding and super-admin code before proposing changes. Treat Section 13 as approved requirements, integrated into existing phases rather than an optional future enhancement. Identify gaps without rewriting verified modules. Show the smallest ordered implementation plan and wait for my approval. After approval, implement one coherent task, write migrations and targeted tests, run checks, update docs/PHASE-STATUS.md with evidence and exact next action. Never create an Expo-managed app; keep React Native Community CLI. Do not mark incomplete integrations as finished.
```


---

# 14. Mandatory Multilingual Caterer Mobile App — English, Marathi and Hindi

> **Approved scope update:** The bare React Native CLI caterer app must support **English (`en`), Marathi (`mr`), and Hindi (`hi`)** from the MVP. This requirement supersedes the earlier suggestion to postpone localization. Integrate into existing phases, particularly Phase 0 (contracts), Phase 4 (app foundation), and Phases 5–8 (every screen). No separate Expo-managed project.

## 14.1 User experience and language selection

- First launch: present a clear **Choose Language / भाषा चुनें / भाषा निवडा** screen before or during onboarding, with **English**, **मराठी**, and **हिन्दी** shown in their own scripts. Default to the device's supported language when detectable, otherwise English; always allow manual override.
- Settings → **Language / भाषा** allows changing language at any time without logging out or restarting. Apply the change immediately across navigation, forms, validation, dialogs, empty states, error messages and notifications rendered in-app.
- Persist preference locally for guest/onboarding flows and on the user profile after login, so it survives relaunch and can follow the same user across devices. Resolve conflicts with the most recently explicitly selected preference; avoid switching it unexpectedly when the device locale changes.
- Language is a **per-user preference**, not a per-tenant setting. Two staff members in one catering business may use different languages simultaneously.
- Provide language options even when no network is available; bundle translation dictionaries with the app. Do not use online translation at runtime for essential UI.
- Format INR amounts, dates, times and numbers with locale-aware utilities; retain numerical precision and store timestamps in UTC. Preserve customer-entered names, business names, addresses and menu titles exactly as entered unless the business explicitly supplies translated variants.

## 14.2 Implementation requirements (strict React Native CLI)

- Use **i18next + react-i18next** with bundled, typed JSON/TypeScript translation resources for `en`, `mr`, and `hi`. Integrate in the existing bare React Native CLI app. A compatible locale-detection library may be used after verifying native setup; no Expo Router, Expo Go, or create-expo-app.
- Suggested structure:

```text
apps/mobile/src/
  i18n/
    index.ts
    locales/
      en.json
      mr.json
      hi.json
    formatters.ts
  screens/settings/LanguageScreen.tsx
  components/LanguageSelector.tsx
```

- Use semantic translation keys (`booking.create`, `quotation.share`, `errors.network`) and interpolation/pluralization for variable text. Never concatenate translated sentence fragments. Provide English fallback and missing-key warnings in development.
- Translate **all user-facing app-owned strings**: authentication/OTP, onboarding, dashboard, business profile, customers, menus, inquiries, bookings, quotations, payment ledger, event checklist, staff assignments, QR sharing, settings, subscription/upgrade screens, buttons, validation errors, confirmations, accessibility labels, and status labels.
- Backend should return stable machine-readable error codes, not require parsing English messages. The mobile app maps these codes to localized messages. Persist workflow statuses as stable enums in the database, translating labels only in UI.
- Use fonts with proper **Devanagari glyph coverage** and verify actual rendering on Android and iOS. Ensure text wraps, scales with accessibility font size, and does not clip on smaller devices. Avoid hardcoded button widths and all-caps labels.
- For PDF quotations and customer-facing WhatsApp messages, keep the MVP's existing business-approved language/template behavior unless separately specified; do not assume translating the app automatically translates legally or commercially significant documents. Provide a later extension point for business-selected document language.
- The **public Next.js booking pages** and **React + Vite Super Admin** remain English-first in this scope. Structure them for future localization but do not expand the MVP to translate them without explicit approval.

## 14.3 Persistence and API contracts

- Add `preferred_language` to the user profile (`en` | `mr` | `hi`, default `en`) with a versioned TypeORM migration and validated DTO; avoid storing this as a tenant-wide property.
- Provide an authenticated endpoint such as `PATCH /me/preferences` with `{ "preferredLanguage": "mr" }`, and return it through `GET /me`. Keep existing API contracts consistent; do not create duplicate preference endpoints.
- Store a local preference securely and sync it to the backend when signed in. Handle offline updates and subsequent sync without blocking UI.
- Use a single shared list of supported language codes for client validation and API contracts.

## 14.4 Phase integration and acceptance criteria

| Phase | Required multilingual work |
|---|---|
| Phase 0 | Document language behavior, fallback, translation scope, data model and testing plan |
| Phase 2 | Add user preferred-language persistence and preference API |
| Phase 4 | Install i18n, language picker, immediate switching, persistence, fonts, and localized auth/onboarding/navigation |
| Phases 5–8 | Localize each newly built mobile feature and its errors as part of the phase's acceptance criteria |
| Phase 9 | Public portal remains English-first; do not unintentionally translate customer-provided data |
| Phase 10 | Super Admin remains English-first; admin can view user language preference if appropriate |
| Phase 11 | Complete linguistic QA and Android/iOS accessibility/regression testing |

**Mandatory acceptance tests:**

- [ ] User can select English, मराठी, or हिन्दी on first launch and change it later from Settings.
- [ ] Switching languages updates visible text immediately without logout or restart.
- [ ] Preference survives app restart and syncs to the user's profile after login.
- [ ] Two users of the same caterer can use different languages without changing each other's preference.
- [ ] All shipped mobile screens, errors, form validations, status labels and accessibility labels have translations in all three languages.
- [ ] Devanagari text renders correctly on real/simulated Android and iOS devices, including long labels and larger font sizes.
- [ ] No missing-key output appears in release builds; fallback to English is deterministic.
- [ ] INR/date/number formatting is verified; business/customer-entered text is not silently translated.
- [ ] Tests cover language switching, persistence, offline behavior, API validation and localization regressions.
- [ ] `docs/PHASE-STATUS.md` records localization work, checks, gaps, and exact next steps at the end of each session.

## 14.5 Copy-paste Antigravity instruction for this change

```text
Read Catering_SaaS_Development_Master_Plan.md completely, especially Section 14, and read docs/PHASE-STATUS.md. The Caterer Mobile App must support English, Marathi, and Hindi from MVP, using i18next/react-i18next in strict bare React Native Community CLI. Inspect the existing app and user-profile API first. Identify localization gaps in the active phase; propose a small safe implementation plan and wait for approval. Implement localized screens and messages, per-user persistent language preference, immediate switching, Devanagari-safe UI, and tests without introducing an Expo-managed app. Do not unnecessarily translate the Next.js public portal or React+Vite Super Admin in this scope. After implementation run targeted checks and MANDATORILY update docs/PHASE-STATUS.md with completed work, test evidence, pending translations and next action.
```
