# Caterly phase status

Last updated December 3, 2026
Current phase 11 — Production readiness and pilot preparation
Overall state Core application implemented and locally verified. Hosted pilot pending.

## Phase checklist

| Phase | Status and evidence |
| --- | --- |
| 0 — Product and architecture | Reviewed. The approved plan allows operational completion with a collectible balance. One Professional calendar-month trial is provisioned in the new business transaction. |
| 1 — Monorepo and tooling | ESLint, an HTTP health test, PostgreSQL-backed CI, the Xcode project, and the Gradle wrapper are in the working tree. The iOS app compiled and launched. Android JavaScript bundled. Its native job remains unverified. |
| 2 — Database and identity | Versioned migrations, OTP, verified phones, session rotation and replay revocation, tenant switching, membership roles, invitations, and profile language are implemented. Local PostgreSQL tests cover the HTTP and repository isolation paths. |
| 3 — Plans and entitlements | Starter and Professional are seeded. Registration is idempotent, and trial history, access checks, manual paid activation, business status, and overrides are audited. Local tests cover date boundaries, access changes, and admin isolation. |
| 4 — Mobile foundation | Bare iOS/Android app is wired to real auth APIs with secure storage, tenant selection, navigation, and English, Marathi, and Hindi. The language picker rendered in the iOS simulator. Auth on both physical platforms remains open. |
| 5 — Business setup | Business profile, media, customers, menu categories, items, and packages use the tenant-scoped API. The pilot media implementation uses bounded PostgreSQL storage. Device and hosted upload checks are open. |
| 6 — Inquiries, bookings, and calendar | Manual and public inquiry intake, explicit booking conversion, a month calendar with date filters, date/time conflict hints, and audited edits and transitions are implemented. Local HTTP journey passed. |
| 7 — Quote and share | Server-side paise arithmetic, immutable revisions, branded PDF including Devanagari, and native PDF sharing are implemented. The API quote, revision, and PDF check passed. Device share sheet verification is open. |
| 8 — Event operations | Manual payment ledger, balances, staff assignment, reusable checklist templates, and event completion with a balance due are implemented. The local journey verified a retried advance creates one ledger entry and a later payment settles a completed event. |
| 9 — Booking portal | Published pages, tenant-scoped photo serving, public forms, consent, source tracking, QR export, and WhatsApp sharing are implemented. Test the HTTPS portal and printed QR on a second device in staging. |
| 10 — Super Admin | Sign-in, tenant directory, metrics, subscription and trial changes, overrides, and audit history use the platform-only API. Local server smoke passed. Staging browser acceptance is open. |
| 11 — Production readiness | Readiness probe, structured request logs, in-app reminders, bounded uploads, CI, and a deployment and restore runbook are in place. The PostgreSQL restore and the live local portal smoke passed. Hosted monitoring, real SMS, device QA, and dependency review remain open. |
| 12 — Pilot | The pilot runbook includes release steps, sample data, acceptance walkthrough, support triage, and exit criteria. Participant onboarding awaits staging and distribution access. |

## Current phase acceptance criteria

- Typecheck, lint, web/API builds, and the PostgreSQL integration suite pass locally.
- The inquiry-to-settlement and OTP-to-admin journeys run against staging. Physical iOS and Android checks include sharing, uploads, OTP, accessibility, and the three languages.
- Monitoring, database restore, deployment recovery, and pilot support are verified using the hosted environment.

## Verified completed work

- The PostgreSQL suite exercised public inquiry consent and publication, quote revisions and PDF generation, tenant isolation, booking and calendar filters, payment retries, staff/checklists, and post-event settlement.
- The API readiness endpoint, server-rendered public booking page, and Super Admin build were served locally. PostgreSQL restore used a separate temporary database.
- A simulator-signed iOS build launched. An Android production JavaScript bundle contained the configured HTTPS API endpoint.
- Fixed Hermes `RangeError: Incorrect timeZone information provided` crash in mobile formatting (`apps/mobile/src/formatters.ts`) with pure-JS IST/UTC/INR fallbacks, added `KeyboardAvoidingView` and Crisp Burgundy & Pure White dashboard cards/tiles.
- Added public published-caterer directory endpoint (`GET /api/v1/public/caterers`) and upgraded `apps/portal` (`/` directory + `/c/[slug]`) and `apps/admin` UIs to the Crisp Burgundy & Pure White design system.

## In progress and pending

- Hosted deployments, real OTP delivery, mobile distribution and device acceptance, monitoring, and pilot onboarding.
- Dependency audit review. Critical findings were addressed by upgrading the portal and API dependencies. The latest review still showed high findings in legacy mobile tooling and navigation dependencies.

## Known issues and blockers

- The local machine lacks the JDK and Android SDK needed for native Android verification. The repository includes Android and iOS CI build jobs. A remote is required to run them.
- The pilot requires hosting and domain access, a live SMS sender, signing or internal distribution, and two or three confirmed caterers.

## Checks executed

- `pnpm lint`, `pnpm typecheck`, `pnpm build` — PASS across all workspaces (`@caterly/api`, `@caterly/admin`, `@caterly/portal`, `@caterly/mobile`, `@caterly/contracts`, `@caterly/ui-tokens`).
- `pnpm --filter @caterly/api test` (without `TEST_DATABASE_URL`) — 2 passed (`health.test.cjs`, `trial-date.test.cjs`), 2 skipped (PostgreSQL suites require `TEST_DATABASE_URL`).
- Hermes `Intl` fallback unit check on `apps/mobile/src/formatters.ts` — PASS.
- Prior verification: `pnpm test` with isolated PostgreSQL, CocoaPods, Xcode simulator build/launch, Metro Android release bundle, local web/API smoke, and PostgreSQL dump/restore.

## Changed files

- `apps/api` and `packages/contracts` hold the workflow, migration, security, and integration test changes.
- `apps/mobile`, `apps/portal`, and `apps/admin` hold the application screens and native projects.
- `.github/workflows/ci.yml`, `README.md`, and `docs/PILOT-RUNBOOK.md` hold verification and release instructions.

## Decisions and constraints

- The iOS minimum is 15 to support the installed simulator SDK. Mobile remains bare React Native.
- Pilot images are stored in bounded PostgreSQL rows. Alerts are implemented as in-app reminders.
- An event may close with a balance due. A follow-up manual payment settles the original booking.

## Resume here next session

1. Re-run `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Run `pnpm test` with a dedicated `TEST_DATABASE_URL`.
2. Verify the latest iOS build and run the Android native build with JDK 17 and Android SDK 34. Exercise the mobile quote, QR, and payment flows on both devices.
3. Use the [pilot runbook](PILOT-RUNBOOK.md) to provision staging, test the live SMS sender and hosting, rehearse restore, and start the participant walkthrough.
