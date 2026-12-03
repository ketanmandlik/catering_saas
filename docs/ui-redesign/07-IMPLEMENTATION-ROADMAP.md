# Implementation roadmap · execution handoff

**Start here in a fresh session.** Read [phase status](09-PHASE-STATUS.md) for approval, then [audit](00-EXISTING-UI-AUDIT.md), [system](02-DESIGN-SYSTEM.md), the relevant platform sheet and [test IDs](08-FUNCTIONAL-REGRESSION-CHECKLIST.md). Check the current working tree before assuming it matches December 3. The functional implementation includes untracked files. A checkout of ec09d1f alone is an incomplete baseline. Keep unrelated local work intact.

Paths below are relative to repository root. Braces enumerate files, directories in square brackets such as `c/[slug]` are literal. “New” marks proposed artifacts after approval. Each phase should be separately reviewable/revertible. Estimates are provisional focused engineering days for one experienced developer with an accessible test environment, excluding review waits, procurement and device provisioning. Product pilot phases in `docs/PHASE-STATUS.md` are a different schedule.

## Phase 0 · Establish the baseline · medium, 2–3 days

- **Inputs and files.** This planning pack supplies the source audit. Inspect `apps/mobile/src/{App.tsx,ui.tsx,api.ts,auth/session.tsx}` and its five route modules plus `screens/operations-ui.tsx`; `apps/portal/src/app/{layout.tsx,page.tsx,c/[slug]/page.tsx,c/[slug]/booking-form.tsx,c/[slug]/not-found.tsx}`; `apps/admin/src/{App.tsx,admin-api.ts}`; `.github/workflows/ci.yml`; `apps/api/test/{health,trial-date,tenant-isolation,authentication}.test.cjs`. Record evidence in `docs/ui-redesign/09-PHASE-STATUS.md`; new capture manifest `docs/ui-redesign/evidence/baseline.md`.
- **Tasks.** After explicit redesign approval, capture a recoverable snapshot of tracked and relevant untracked work, excluding secrets/builds. Record revision/patch identity, lockfile, OS/device versions and exact startup commands. Run lint/typecheck/build and DB-enabled tests against an isolated test database. Populate synthetic tenants through existing flows: minimal/rich public profiles, different roles and plans, trial/suspended/closed/overlap cases. Record redacted request shapes and visible outcomes for checklist IDs. Capture the seven primary screens and high-risk states on both native OSes and two web engines. Record pre-existing discrepancies.
- **Deliverable / gate.** Dated baseline manifest, screenshots by state/viewport and verified critical journey with inquiry, quote, booking and ledger identifiers linked in test evidence. Four API test files execute with both database suites enabled. Document any platform that could not run; its dependent release gate stays open. Product owner accepts visual direction.
- **Rollback.** Discard test fixtures only in the dedicated environment. Restore nothing over the user's original working tree. No production rollout in this phase.

## Phase 1 · Shared foundations · medium, 2–4 days

- **Depends on** Phase 0 functional baseline and approved palette. **Files:** `packages/ui-tokens/src/{colors,spacing,typography,index}.ts`; new `src/motion.ts`, `src/tokens.css`, `scripts/emit-css.mjs` under that package if using deterministic generation; `packages/ui-tokens/package.json` for stylesheet export/check; `apps/mobile/src/{ui.tsx,screens/operations-ui.tsx}`; `apps/portal/src/app/portal.css`; `apps/admin/src/admin.css`; `docs/DESIGN-SYSTEM.md` only once the owner approves replacing the canonical palette.
- **Tasks.** Add semantic aliases and platform ramps, generate scoped CSS variables, map current controls to theme roles. Produce samples for CTA, field, selection, status, ledger row, dialog and empty/error/loading states. Establish fonts and Indic fallback with locally available licensed assets or system type. Keep old exported tokens and primitive signatures valid. Verify module import in Metro, Next SSR and Vite.
- **Deliverable / gate.** One token source and native/web samples with checked contrast, 320px layout, large text and equivalent TS/CSS values. Typecheck/lint/build; sample presses, disabled guards, screen-reader labels and initial bundle size. Retain focus styling in forced colors.
- **Rollback.** Restore each app's old theme binding independently. Keep additive exports until all consumers are reverted, then revert the package change.

## Phase 2 · Public website and enquiry · high, 4–6 days

- **Depends on** 0–1. **Files:** `apps/portal/src/app/{layout.tsx,page.tsx,portal.css}`, `apps/portal/src/app/c/[slug]/{page.tsx,booking-form.tsx,booking.css,not-found.tsx}`; new optional server section module `apps/portal/src/app/c/[slug]/storefront-sections.tsx`.
- **Tasks.** Build factual directory shell/copy, minimal slug storefront first, then photo-rich hero, About, packages, gallery, quote and contact. Use one available-section list for nav and content, with exact legacy anchors and href behavior. Preserve SSR metadata, media visibility and form lifecycle. Style native input/error/receipt elements, add keyboard/focus handling and responsive anchors. Apply [section publication rules](04-PUBLIC-WEBSITE-UI-PLAN.md).
- **Deliverable / gate.** Review minimal and rich storefront screenshots at 320/390/768/1440, receipt and unavailable page. Pass P1–P5, including package ID/source permutations and price omission, 429/422, repeat submit key, directory branches, keyboard and no image. Compare POST with baseline and verify exactly one inquiry under the expected tenant. Benchmark LCP, CLS and incremental JS.
- **Rollback.** Revert the portal-only template/style commit or redeploy the previous portal artifact. Same links and server contracts must work in both releases.

## Phase 3 · Mobile navigation and dashboard · medium, 3–4 days

- **Depends on** foundation and scoped session fixtures. **Files:** `apps/mobile/src/{App.tsx,ui.tsx,screens/workspace.tsx,locale.ts,operation-translations.ts}`. Inspect `auth/session.tsx`, `formatters.ts`, `screens/auth.tsx` as behavioral references.
- **Tasks.** Align status bar/insets and native headers, remove redundant visual title where accessible name remains. Recompose Home account, entitlements, reminder links and destinations. Adapt grid to large text, gated Staff/Assigned and suspended states. Keep scope navigationKey and stack history. Translate new role/action labels in all three locales.
- **Deliverable / gate.** Owner/Staff/suspended boards from live app, visible role and plan, same destinations and query cadence, cross-tenant switch clears old data. Pass M1–M3 across iOS/Android including hardware Back, reload and language change. No invented metric or fallback zero.
- **Rollback.** Revert Home/header presentation only; existing route names, session keys, navigation and tenant records permit the previous mobile build.

## Phase 4 · Remaining mobile workflows · high, 6–9 days

- **Depends on** 1 and 3. **Files:** `apps/mobile/src/screens/{auth,workspace,catalog,inquiries,bookings,operations-ui}.tsx`, `apps/mobile/src/{ui.tsx,locale.ts,operation-translations.ts}`. Read-only dependencies `api.ts`, `auth/session.tsx`, `formatters.ts`, `request-key.ts` and contract/service sources.
- **Tasks.** Deliver three reviewable slices: (a) language/OTP/setup/register/join/switch/settings/team, (b) business media, native sharing and five catalog editor modes, (c) enquiry/quote/convert, calendar/booking/assigned. Add record rows and field sections, preserve existing per-action guards and state lifetimes, native confirmations, query invalidation, formatter fallbacks and financial idempotency. Cover partial query and permission states. Verify inline editing/keyboard before considering an option sheet.
- **Deliverable / gate.** All 17 registered routes and startup/recovery accounted for across Phases 3–4. Pass M1–M8 and journey J1 with real API and two tenant contexts. Obtain iOS/Android evidence for picker, PDF/PNG share, clipboard, phone/WhatsApp/maps, staff overlap and completed balance settlement. Dynamic Type, Hindi and Marathi checks on the longest forms.
- **Rollback.** Revert individual screen slices in reverse order on a compatible token release. Keep persisted session format, request keys and server data compatible. Use the prior build in internal distribution when testing physical devices.

## Phase 5 · Super Admin · medium/high, 3–5 days

- **Depends on** 0–1 and admin fixtures. **Files:** `apps/admin/src/{App.tsx,admin.css}`, `apps/admin/index.html` for conflicting entry styles/favicon; existing `src/admin-api.ts` as read-only contract. Optional new presentational `apps/admin/src/admin-ui.tsx` for genuinely repeated elements.
- **Tasks.** Style sign-in; build responsive two-destination shell with collapse; implement KPI strip and semantic table/compact records. Align facts, overrides and audit, distinguish all six dialog variants, preserve status-dependent fields, busy behavior and submit dates. Remove the scaffold favicon reference or supply an approved existing brand mark. Preserve form/query/local-state lifecycle.
- **Deliverable / gate.** All four views and dialog variants available via existing navigation. Pass A1–A4, real admin GET/mutation/refetch, audit actor/reason/before/after, directory search/pager and 401 reset. Verify with keyboard, reduced viewport and long JSON.
- **Rollback.** Revert the admin shell/views/CSS as one increment, independent of tenant app, portal or persisted subscriptions.

## Phase 6 · Motion, accessibility and responsive refinement · medium, 2–4 days

- **Depends on** completed platform slices. **Files:** `packages/ui-tokens/src/{motion.ts,tokens.css}` and its generator if selected; `apps/mobile/src/{App.tsx,ui.tsx,screens/operations-ui.tsx,screens/workspace.tsx,screens/bookings.tsx}`; `apps/portal/src/app/{portal.css,c/[slug]/booking.css,c/[slug]/booking-form.tsx}`; `apps/admin/src/{App.tsx,admin.css}`. Change individual route components in Phase 4's file list only for observed defects.
- **Tasks.** Apply the trigger matrix, reduced-motion preferences, focus return, spoken selected/error/success states, Indic wrapping and local reflow. Profile on a slower Android handset and a throttled browser. Check no animation replays on refetch, blocks a submit or delays access decisions.
- **Deliverable / gate.** Pass Q1–Q4, contrast table, zoom/screen reader evidence, motion-off equivalence and performance comparison per [motion plan](06-MOTION-DESIGN-SYSTEM.md). Report measured issues separately from proposed budgets.
- **Rollback.** Remove motion styles/wrappers or revert individual changes. Preserve static readable content and semantic/focus improvements wherever independently verified.

## Phase 7 · Visual and functional sign-off · high, 3–5 days

- **Depends on** 0–6. **Files:** `docs/ui-redesign/{08-FUNCTIONAL-REGRESSION-CHECKLIST,09-PHASE-STATUS}.md`; proposed `docs/ui-redesign/evidence/final.md`. Existing API tests and CI workflow remain the baseline. If automating missing web coverage, proposed test-only `tests/ui/playwright.config.ts` and `tests/ui/{portal,admin}.spec.ts`, root dev test configuration in `package.json` / `pnpm-lock.yaml` and `.github/workflows/ci.yml`. Review the test tooling choice in Phase 0. Native capture may be manual with recorded builds.
- **Tasks.** Compare baseline vs release request shapes, roles, statuses and navigation. Capture fixed-data visual diffs in both web engines and native OSes, plus screen-reader and OS integration journeys. Exercise slow/offline/retry, iOS/Android native builds, real API journey J1 and admin access journey J2. Review every diff by intention; record remaining risks, owner and reproduction steps.
- **Deliverable / gate.** Signed checklist mapped to evidence, clean lint/typecheck/build, four non-skipped API tests, screen/viewport evidence, consent/source/amount/audit parity, accessible UI, zero unresolved critical journey/permission/financial regressions. Physical-device or hosted checks without evidence remain pending. This is redesign sign-off; hosted pilot has its own runbook.
- **Rollback.** Retain previous web deploy artifacts and mobile build. Revert only redesign slices, in reverse dependency order; keep database and API untouched. Re-run J1/J2 and smoke prior UI against same backend.

**Total estimate: 25–40 focused engineering days.** Biggest variability is reproducing device/locale combinations and collecting reliable baseline evidence. Advance `09-PHASE-STATUS.md` only with links to evidence, the delivered revision and the next specific task.
