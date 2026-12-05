# Redesign status · 5 December 2026

## Royal Indian Celebrations implementation

The royal-theme frontend is implemented across the three applications and verified locally. Native Android, physical-device integrations and assistive-technology sign-off remain open.

| Area | Implementation and verification |
|---|---|
| Public Next.js storefront | Tenant photography fills an ornamental arch above the inquiry CTA. The About layout can use a second published photo. Packages, gallery, inquiry and contact each have a distinct composition. An original lotus and repeating textile ornament carry the design when media is unavailable. The public projection supplies no structured service or festive categories, so the storefront displays the tenant’s supplied description and packages. All pictured food in the QA captures comes from the existing synthetic fixture. |
| Mobile React Native CLI | Shared native navigation and controls carry the design across the existing routes. Updated the sign-in and business mastheads, reminders, calendar, record cards, selectors, status indicators and press feedback. Two passing iPhone simulator walkthroughs covered onboarding, register/join, OTP, Home, calendar, booking, customers, menus, profile, team, staff, inquiries and form/detail, settings, business switching screen, Marathi/Hindi and staff assigned events. |
| Super Admin | Dark wine navigation, revised sign-in and management surfaces, and animated count bars driven by the four existing metrics. Chromium and WebKit exercised sign-in, real pagination, tenant details, conditional subscription edits, audit refresh, focus restoration and session expiry. |
| Accessibility and responsive refinements | Compacted the phone header after screenshot review. Section navigation closes on selection or Escape. Fixed 200% text overflow on admin sign-in. Both browser engines passed at 320 CSS pixels with doubled root text size on the storefront and admin sign-in. Motion follows platform preferences. |
| Regression | Workspace lint, type checking, production builds, token parity and four isolated PostgreSQL tests passed. Android production JS bundling passed. Both browser engines covered five viewport widths, successful inquiry submission, validation, failed media, retry keys, duplicate-submit prevention, package/source links and receipt focus. Native release simulator build and both iOS walkthroughs ran locally. |

**Evidence.** [Desktop storefront](evidence/royal/storefront-1440.png) · [Tablet](evidence/royal/storefront-768.png) · [Phone](evidence/royal/storefront-390.png) · [iOS Home](evidence/royal/ios-home.png) · [iOS calendar](evidence/royal/ios-calendar.png) · [Super Admin](evidence/royal/admin-overview-chromium-1440.png) · [All captures](evidence/royal/)

**Files in this iteration.** Shared palette and generated CSS in `packages/ui-tokens/src/`. Storefront layout and section menu in `apps/portal/src/app/c/[slug]/`, directory styling in `portal.css`, and decorative SVGs in `apps/portal/public/ornaments/`. Native changes in `App.tsx`, `ui.tsx` and the auth, bookings, operations-ui and workspace screen modules. Admin changes in `apps/admin/src/App.tsx` and `admin.css`.

**Remaining release checks.** Build and exercise the native Android app on a host with a JDK, Android SDK and emulator or device. Verify VoiceOver, TalkBack, physical-device media/share flows and the full role-by-locale matrix. Field performance requires a deployed environment.

## Previous checkpoint · 3 December 2026

**Resumed. Local redesign verification passed with device and release checks open.** The redesign source for all three apps is in the working tree against recovery commit `ac6033e4273fc2ff54b1dd9f0669a3ee1e482253`. [Local verification record](evidence/final.md) · [Session handover](SESSION-HANDOVER.md)

| Phase | Status | Completed and still open |
|---|---|---|
| 0 · Audit and baseline | Local baseline captured; Android gap open | Captured the clean recovery revision, PostgreSQL integration results, Chromium and WebKit screenshots, and signed iOS language picker and Home. The native Android baseline could not run on this machine. [Baseline](evidence/baseline.md) |
| 1 · Foundations | Implemented and locally checked | Generated web CSS custom properties from shared TS tokens. Added type roles, semantic colors, timing tokens, and native controls and loading states. Token generation check, lint, typecheck and builds passed. |
| 2 · Public site | Implemented and locally verified | Chromium and WebKit passed the final rich/minimal storefront, failed-media fallback, source/package combinations, disabled pending submission, retry and receipt checks. Both engines completed a real synthetic inquiry and rendered the receipt. |
| 3 · Mobile Home and navigation | Implemented; cross-device checks open | Reworked Home and navigation presentation and added OS Reduce Motion handling. Final signed iOS run passed Home and relaunch. Earlier API checks exercised role gates and tenant switching. Physical-device and native Android checks remain open. |
| 4 · Remaining mobile routes | Implemented, cross-device checks open | iOS passed inquiry, settled Booking, largest-text Marathi/Hindi Settings, business-switch navigation, QR and PDF sharing, and photo-picker cancellation. Full role-by-locale coverage, media upload and physical-device integrations remain open. |
| 5 · Super Admin | Implemented and locally verified | Corrected keyboard focus on dismissal and save. Both engines passed real pagination, PAST_DUE/EXPIRED/CANCELLED payloads, audit refetch, Escape and 401 UI recovery. Earlier Chromium run had all six dialog variants across seven audited actions. Screen-reader coverage remains open. |
| 6 · Motion, accessibility, responsiveness | Implemented; release QA open | Verified web reduced motion, five viewport widths from 320 to 1440 CSS px, and a 200% root text-size override at 320 CSS px on portal and sign-in. iOS passed Settings at the largest accessibility size. VoiceOver, TalkBack, low-end Android and production field measurements remain open. |
| 7 · Regression sign-off | Local checks passed; release sign-off pending | Lint, typecheck, builds, token check, four database-backed tests, Android JS bundle and iOS simulator passed. Browser QR-to-settlement and admin access workflows ran against the real API. Final native Android and physical-device gates remain open. [Verification record](evidence/final.md) |

## Evidence and scope

- **Public:** [Desktop storefront](evidence/after/portal-rich-chromium-1440.png) · [Phone storefront](evidence/after/portal-rich-webkit-390.png) · [Failed media](evidence/after/portal-missing-media-webkit-390.png) · [Inquiry receipt](evidence/after/portal-receipt-chromium-1440.png).
- **Mobile:** [Home](evidence/after/ios-home-en.png) · [Inquiry form](evidence/after/ios-inquiry-form.png) · [Booking](evidence/after/ios-booking.png) · [Marathi Settings](evidence/after/ios-settings-mr.png) · [Hindi Settings](evidence/after/ios-settings-hi.png).
- **Admin:** [Overview](evidence/after/admin-overview-chromium-1440.png) · [Directory](evidence/after/admin-directory-webkit-1440.png) · [Audit](evidence/after/admin-audit-chromium-1440.png).
- The public API supplies profile content, packages, photos and contact details. Standalone services and festive sections need supported content. The store displays available information in About and Menu. Existing package selection still replaces the source query. [Public plan](04-PUBLIC-WEBSITE-UI-PLAN.md)

**Remaining release gate:** run the native Android build on a JDK and Android SDK host, then complete physical-device sharing, picker and camera checks plus VoiceOver and TalkBack. Record device, OS and build in the regression checklist. No physical iPhone was attached to the QA host. [Regression checklist](08-FUNCTIONAL-REGRESSION-CHECKLIST.md)
