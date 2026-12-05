# Caterly redesign · session handover

The evening session resumed and completed the pending web replay. This file preserves the earlier checkpoint and local setup commands. Use the current phase status and verification record for completed tests and remaining release gates. [Phase status](09-PHASE-STATUS.md) · [Verification record](evidence/final.md)

## Current state

Paused on 3 December 2026 at the user's request. Frontend edits and evidence remain in the workspace at `/Users/ketanmandlik/Projects/catering_saas`. The committed baseline is `ac6033e4273fc2ff54b1dd9f0669a3ee1e482253`; the worktree was clean before Phase 0. Treat all current tracked changes and untracked files listed below as work to preserve. The temporary loopback API, Next, admin, Metro and PostgreSQL processes were stopped. Their test data, scripts and logs remain in `/private/tmp/caterly-phase0.MagrAB`. The dedicated simulator may remain booted and its synthetic session is reusable.

The prior implementation instruction authorizes continuing through all redesign phases on resume. Use the approved [master plan](01-UI-UX-MASTER-PLAN.md), [design system](02-DESIGN-SYSTEM.md), [roadmap](07-IMPLEMENTATION-ROADMAP.md) and [regression checklist](08-FUNCTIONAL-REGRESSION-CHECKLIST.md). Redesign scope is frontend presentation and a data-backed public single-page storefront. API behavior, data, session/storage, permissions, query keys, forms, validators, route names, financial math, provider integrations and deployment configuration remain the scope boundaries.

## Platform progress

| Area | Implemented | Partial or pending |
|---|---|---|
| Shared tokens | Shared burgundy/ivory palette, semantic variants, touch and radius scale, typography and timing. TS is canonical; the checked-in CSS mirrors it. RN uses platform fonts; web uses the designed local fallback stack. | Check large text and real-device type rendering. Run `node packages/ui-tokens/scripts/emit-css.mjs --check` if tokens change. |
| Public portal | Caterer nav and hero, optional profile About, public packages, published media gallery, inquiry fieldsets and focused receipt, contact/footer, optional image fallback, directory/404, CSS motion and reduced motion. Retained `/c/[slug]`, `source`, `pkg`, `#photos`, `#packages`, and `#quote`. | First resume task is validating the newest cached/before-hydration image-failure path. Recheck final browser candidate and refresh evidence. Structured services, festive categories and extra social links are unavailable in current public projection. Keep those sections data-dependent. |
| Caterer mobile | All 17 route registrations remain in the original native stack. Shared accessible controls, skeleton/empty states, reduced-motion handling, Home hierarchy, language and auth screens, tenant settings, team and business profile, catalog records/editors, inquiries/quote/confirm, calendar, Booking balance/payment/staff/checklist and Assigned are in source. | Latest iOS run validates Home, inquiry form, Booking, relaunch, Marathi and Hindi Settings. Pending broader role-by-locale UI matrix, real sharing and picker integrations, keyboard/Dynamic Type, hardware back and physical Android. Short choice controls use existing inline interaction. |
| Super Admin | Existing SPA state, collapsible rail and phone menu, live count cards, responsive directory, status labels, detail/audit panels, semantic dialogs, Escape and post-save focus. All request handlers remain on original API. | Full accessibility and zoom pass, larger directory pagination, and conditional subscription paths including PAST_DUE, EXPIRED and CANCELLED on the redesigned UI. Counts are independent live totals. There is no trend API. |

## Executed verification

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `git diff --check` passed on the newest source after the public fallback patch. Shared CSS generation check passed earlier and the tokens did not change afterward. Next 15.5.29 reported 108 kB first-load JS for the slug page. Vite built production assets.
- `pnpm test` against isolated PostgreSQL `phase0_test` passed **4 tests, 0 failures, 0 skips** after the redesign edits. Separate baseline smoke covered Owner/Admin/Manager/Staff membership, Staff scope and the overlap 409 plus explicit override retry.
- Chromium and WebKit passed a prior candidate against the real isolated API. Chromium submitted an inquiry from a QR URL, verified idempotent replays and cross-tenant isolation, then completed quotation revisions/PDF, conversion with advance, assignment/checklist, completion and settlement via HTTP. Chromium exercised Super Admin's six dialog variants and seven audit transitions. The later Chromium run also exercised real HTTP 422 and retained the draft for retry. It timed out in a simulated asset failure before the last image fix. The final browser replay has not been run.
- Latest iOS simulator UI test passed with zero failures using a locally ad hoc signed build, iPhone 17e iOS 26.5 and Metro from the workspace. It restored the QA session, opened Home, new inquiry and settled Booking, and switched to Marathi and Hindi. The baseline separately exercised OTP sign-in. Latest native screenshot files reflect the passing run.
- Android production-mode Metro bundle passed after the final mobile edits. Native Gradle stopped before building because the machine has no configured JDK or Android SDK. Both physical platforms, screen readers, the full error/empty/loading matrix, native share/picker, staging and field performance remain pending. [Baseline evidence](evidence/baseline.md) · [Phase status and after evidence](09-PHASE-STATUS.md)

## Exact first task on resume

Verify that the final public page discards failed logo, hero and gallery images even when the failure predates hydration. In each of Chromium and WebKit, open an existing published rich QA profile, abort browser media requests matching `**/media/**`, and assert that the hero image and wrapper disappear, the gallery fallback text appears, and the form/CTA stay usable. Run with reduced motion and verify computed scroll behavior is `auto`. Then replay the rich/minimal, package/source, 422 retry and receipt paths against the final build. Finish broader regression only after this check. Avoid restoring or checking out the recovery commit over the working changes.

### Restart the isolated QA stack

Run the following from the repository root in separate terminals. These commands target the local temporary cluster and synthetic data. If the temporary directory is absent, recreate the fixtures through existing APIs using the [baseline recipe](evidence/baseline.md).

```sh
pg_ctl -D /private/tmp/caterly-phase0.MagrAB/pg \
  -l /private/tmp/caterly-phase0.MagrAB/postgres.log \
  -o '-h 127.0.0.1 -p 55448 -k /private/tmp/caterly-phase0.MagrAB' -w start

DATABASE_URL=postgres://caterly_phase0@127.0.0.1:55448/phase0_ui DATABASE_SSL=false \
  NODE_ENV=test OTP_PROVIDER=development OTP_DEV_CODE=<test-otp> HOST=127.0.0.1 PORT=4000 \
  PUBLIC_PORTAL_URL=http://localhost:3000 CORS_ORIGINS=http://localhost:3000,http://localhost:5173 \
  node apps/api/dist/main.js

pnpm --filter @caterly/portal exec next start -H localhost -p 3000
pnpm --filter @caterly/admin exec vite preview --host localhost --port 5173 --strictPort
pnpm --filter @caterly/mobile start --host 127.0.0.1 --port 8081
```

Replace `<test-otp>` with a local synthetic code before running. The current scratch replay scripts have their own development fixture values. `browser-redesign-final.cjs` in the scratch directory contains the last Playwright scenario, including the media-abort assertion. Before rerunning the full script, use fresh tenant names and fixture phones or a fresh isolated UI database. The real OTP endpoint limits requests from one IP within five minutes. The previous failed media run already created its tenants. For the targeted media smoke, reuse its published rich slug from `GET /api/v1/public/caterers` and skip fixture creation. Browser packages were borrowed from an existing local Playwright installation. No dependency was installed in Caterly.

## Modified-file inventory

Paths are repository relative. The evidence folders contain QA screenshots from running apps.

| Area | Files |
|---|---|
| Shared design tokens | `packages/ui-tokens/src/colors.ts`, `packages/ui-tokens/src/index.ts`, `packages/ui-tokens/src/spacing.ts`, `packages/ui-tokens/src/typography.ts`, new `packages/ui-tokens/src/motion.ts`, new `packages/ui-tokens/src/theme.css`, new `packages/ui-tokens/scripts/emit-css.mjs` |
| Mobile app and shared UI | `apps/mobile/src/App.tsx`, `apps/mobile/src/ui.tsx`, `apps/mobile/src/operation-translations.ts` |
| Mobile screens | `apps/mobile/src/screens/auth.tsx`, `apps/mobile/src/screens/bookings.tsx`, `apps/mobile/src/screens/catalog.tsx`, `apps/mobile/src/screens/inquiries.tsx`, `apps/mobile/src/screens/operations-ui.tsx`, `apps/mobile/src/screens/workspace.tsx` |
| Public portal | `apps/portal/src/app/layout.tsx`, `apps/portal/src/app/page.tsx`, `apps/portal/src/app/portal.css`, `apps/portal/src/app/c/[slug]/page.tsx`, `apps/portal/src/app/c/[slug]/booking-form.tsx`, `apps/portal/src/app/c/[slug]/booking.css`, `apps/portal/src/app/c/[slug]/not-found.tsx`, new `apps/portal/src/app/c/[slug]/caterer-image.tsx` |
| Super Admin | `apps/admin/index.html`, `apps/admin/src/App.tsx`, `apps/admin/src/admin.css`, `apps/admin/src/main.tsx` |
| Status and evidence | `docs/ui-redesign/09-PHASE-STATUS.md`, new `docs/ui-redesign/SESSION-HANDOVER.md`, new `docs/ui-redesign/evidence/baseline.md`, QA screenshots indexed below |

### Screenshot inventory

- `docs/ui-redesign/evidence/screenshots/` and `docs/ui-redesign/evidence/after/` each contain these web captures:

  - `admin-audit-chromium-1440.png`, `admin-dialog-chromium-1440.png`, `admin-directory-chromium-1440.png`, `admin-directory-webkit-1440.png`, `admin-overview-chromium-1440.png`, `admin-overview-webkit-1440.png`, `admin-sign-in-chromium-1440.png`
  - `portal-directory-chromium-1440.png`, `portal-minimal-chromium-390.png`, `portal-minimal-webkit-390.png`, `portal-receipt-chromium-1440.png`, `portal-rich-chromium-1440.png`, `portal-rich-chromium-390.png`, `portal-rich-webkit-390.png`, `portal-unavailable-chromium-390.png`, `portal-unavailable-webkit-390.png`

- `docs/ui-redesign/evidence/screenshots/` also contains `ios-language.png` and `ios-home-en.png`.
- `docs/ui-redesign/evidence/after/` also contains `ios-booking.png`, `ios-home-en.png`, `ios-inquiry-form.png`, `ios-settings-hi.png` and `ios-settings-mr.png`.

For an exact worktree listing on resume use `git status --short --untracked-files=all`.
