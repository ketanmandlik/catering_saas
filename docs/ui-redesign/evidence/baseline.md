# Phase 0 baseline · 3 December 2026

## Recovery point and environment

- Source revision `ac6033e4273fc2ff54b1dd9f0669a3ee1e482253` (`Core implementation - done`). Before Phase 0, `git status --porcelain=v1` returned no entries. This commit contains the functional files and the approved planning pack. Keep it as the recoverable before-redesign version.
- Lockfile SHA-256 `520b1fcff003054038acd3bff395a5f4f8ca45e1287f77fd663889caa9e328db`. macOS arm64 27.2.1, Node 26.7.0, pnpm 11.22.0, PostgreSQL 18.6, Xcode 27.2. The CI workflow uses PostgreSQL 16 and Node 24.
- Phase-scoped loopback QA used a temporary PostgreSQL cluster with two databases, `phase0_test` and `phase0_ui`. The API used the existing development SMS provider. Live SMS, existing app accounts and production data were outside this run. Browser credentials, OTPs, phone payloads, bearer tokens and idempotency UUIDs are omitted from this report.
- Fixtures included published businesses with and without packages/media, unpublished profiles, distinct tenant contexts, Professional trial, Starter paid, complimentary access, forced pause and suspended state. The existing test suite also staged expiry and accepted a Staff invitation. The rich profile used the concept photograph as a synthetic QA media file.
- Browser capture used locally available Playwright 1.65.1 with Chromium and WebKit, existing production builds, India timezone for the admin checks and screenshots at 1440×1000 or 390×844 before full-page expansion. The phone figure is the browser viewport in CSS pixels. Existing native test coverage is recorded separately below.

### Reproduce the baseline

1. Use the recovery commit and create separate disposable PostgreSQL databases. Pass the integration DB only as process-local `TEST_DATABASE_URL` to `pnpm test`. Run `pnpm lint`, `pnpm typecheck` and `pnpm build` from root.
2. For UI fixtures run `pnpm --filter @caterly/api migration:run`, then `node apps/api/dist/main.js` with the separate UI database URL, local HTTP host/CORS and portal URL, and `OTP_PROVIDER=development` plus a local test OTP. Bootstrap a QA admin with the existing `pnpm --filter @caterly/api admin:create` command. Pass fixture options per process. The captured ports were API 4000, portal 3000 and admin 5173 on loopback.
3. Launch `pnpm --filter @caterly/portal exec next start -H localhost -p 3000` and `pnpm --filter @caterly/admin exec vite preview --host localhost --port 5173 --strictPort`. Provision fresh trial owners with OTP and registration, publish rich and minimal profiles, then apply the scenarios below. Synthetic accounts can trigger the normal shared-IP OTP rate limit when a test is replayed immediately. This run aged only consumed challenges in the disposable fixture DB between retries.
4. Run `pnpm --filter @caterly/mobile start --host 127.0.0.1 --port 8081`. Build `apps/mobile/ios/Caterly.xcworkspace` / scheme `Caterly`, Debug, destination `generic/platform=iOS Simulator`, using local simulator ad hoc signing to enable Keychain. Install on a dedicated test simulator. For Android JS evidence, run from `apps/mobile` the command `pnpm exec react-native bundle --platform android --dev false --entry-file index.js --bundle-output <scratch>/caterly.android.bundle --assets-dest <scratch>/android-assets`.

## Checks and capture index

| Check | Result |
|---|---|
| ESLint and TypeScript | Passed. Initial monorepo Turbo run reused valid cache entries. |
| Next.js, Vite and API builds | Passed. Portal and admin were served from the generated production output. Next's build reported 108 kB first-load JS for the slug, 106 kB for the directory. Vite reported 50.60 kB gzip for its JS entry. These are build statistics. |
| Existing tests with TEST_DATABASE_URL | **4 passed, 0 failed, 0 skipped.** Health, IST trial calendar, PostgreSQL tenant profile isolation, live HTTP workflow and admin/OTP/session checks. |
| Public Chromium + WebKit | Published rich/minimal and unavailable slug rendered in both engines. At 320, 390, 768 and 1440 CSS px the rich storefront had no document overflow. In Chromium, directory search empty/clear, published media, package selection, submission and receipt were exercised. |
| Super Admin Chromium + WebKit | Real sign-in, four metrics, directory search/empty/clear, and tenant details opened in both engines. All six mutation variants and seven transitions were submitted in Chromium. The audit diff opened and Escape dismissed a fresh dialog. |
| iOS Debug native build | Passed on Xcode 27.2. Runtime evidence is listed below. |
| Android | Production-mode Metro JS bundle passed. Native Gradle could not start because the machine has no JDK. Android SDK/device were unavailable. |

- Public desktop [directory](screenshots/portal-directory-chromium-1440.png), [rich storefront and form](screenshots/portal-rich-chromium-1440.png), [receipt](screenshots/portal-receipt-chromium-1440.png).
- Public phone Chromium [rich](screenshots/portal-rich-chromium-390.png), [minimal](screenshots/portal-minimal-chromium-390.png), [unavailable](screenshots/portal-unavailable-chromium-390.png). WebKit [rich](screenshots/portal-rich-webkit-390.png), [minimal](screenshots/portal-minimal-webkit-390.png), [unavailable](screenshots/portal-unavailable-webkit-390.png).
- Admin Chromium [sign-in](screenshots/admin-sign-in-chromium-1440.png), [overview](screenshots/admin-overview-chromium-1440.png), [directory](screenshots/admin-directory-chromium-1440.png), [audit](screenshots/admin-audit-chromium-1440.png), [mutation dialog](screenshots/admin-dialog-chromium-1440.png). WebKit [overview](screenshots/admin-overview-webkit-1440.png), [directory](screenshots/admin-directory-webkit-1440.png).

## J1 · Guest inquiry to settlement

Chromium loaded the URL returned by `business/qr`. With an explicit package query, the form submitted consent, the chosen package, numeric guest count and `source: QR`. Replaying the same body and key through the API returned one inquiry under the correct tenant. The second tenant could not see the inquiry, PDF or booking. The fixture then proceeded through two quotation versions and PDF generation, keyed conversion and conversion retry, calendar lookup, staff assignment, checklist completion, event completion and final payment. Booking and payment operations in this run used the real HTTP API. The iOS terminal views are a separate capture.

| Synthetic result | Value |
|---|---|
| Inquiry | `30be3ea6-a6dd-4a6e-9ce0-f70f8587d292` |
| Quotation versions 1 and 2 | `9bc44cd0-8c1e-47d6-a07f-33e15e8f7b28` · `b1956b40-e6f7-4fab-afe0-f0b19f8ad1e7` |
| Booking | `97813399-608c-401a-8588-dda0d2b6f265` |
| Ledger after advance and final payment | `b4f27e12-e493-421a-8b2a-7bc944c6b3b9` · `cded2fd2-e88e-48ef-9331-2f9b4e5ff0b0` |
| Balance on completion → settlement | 2,600,000 paise → 0. Conversion retry retained one advance. |

| HTTP request | Observed baseline |
|---|---|
| POST public/caterers/:slug/inquiries | 201. Body keys name, phone, eventDate, eventType, guestCount, packageId, venue, notes, consent, website, source. Content-Type JSON and Idempotency-Key. |
| POST inquiries/:id/quotations × 2 | 201 each. Fixture packageId, guestCount, validUntil. Active quote versions and valid PDF bytes. |
| POST inquiries/:id/convert twice | 201 each. quoteId and advance. Same idempotency key, same booking ID, one ledger row for advance. |
| PATCH bookings/:id/status | 200 each. status moved through IN_PROGRESS and COMPLETED. |
| POST bookings/:id/payments | 201. amountPaise, method, paymentType and Idempotency-Key. Two ledger rows after settlement. |

## J2 · Platform admin to effective access

Chromium drove the existing dialogs. After saving, the tenant detail/audit refreshed. The run inspected the latest before/after state and checked tenant-side entitlement after each action. Suspending the business hid its page with HTTP 404. Reactivation restored the page. Existing API suite independently checks the audit actor and manual payment metadata.

| HTTP request | Body keys, outcome |
|---|---|
| POST trial/extend | reason, trialEndsAt → 200, ENTITLED |
| PATCH subscription | currentPeriodEndsAt, paymentReference, planCode, reason, status → 200, ENTITLED with STARTER |
| POST access-overrides · grant | planCode, reason, type → 201, FORCE_ENABLED with PROFESSIONAL |
| POST access-overrides · pause | reason, type → 201, FORCE_DISABLED |
| DELETE access-overrides/:id | reason → 200, FORCE_ENABLED with PROFESSIONAL |
| PATCH business-status · suspend, reactivate | businessStatus, reason → 200 each, TENANT_SUSPENDED then FORCE_ENABLED |

## Pre-existing findings and comparison boundaries

- Selecting a package from a QR page dropped `source` from the query and kept the selected `pkg`. Direct `source=qr&pkg=…` gave QR attribution. These are the baseline expectations until any separately approved change.
- Legacy color, label, layout and storefront verification issues are tracked in the [source audit](../00-EXISTING-UI-AUDIT.md). Existing screenshots are the before images; the first after images belong to the applicable redesign phase.
- Browser automation covers the scenarios documented here. Phone-camera QR scanning, full screen-reader and text scaling matrices, physical-device picking/sharing and final Stage/Pilot checks remain open. Qualify any future comparison by engine, device and viewport.
