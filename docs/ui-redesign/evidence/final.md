# Local redesign verification · 3 December 2026

The recovery commit is `ac6033e4273fc2ff54b1dd9f0669a3ee1e482253`. Results cover the current uncommitted redesign with synthetic records in loopback PostgreSQL. The app servers used the existing production web builds. Chromium and Playwright WebKit were used on macOS. WebKit coverage here is the Playwright engine.

| Checks | Verified result |
|---|---|
| Build and contracts | `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check` and shared CSS token generation check passed. Existing API suite passed four tests with zero failures or skips. The working tree has no API, schema, contract, dependency-lock or environment-file edits. |
| P1–P2 · Public rendering | Verified the directory, rich and sparse pages, a missing slug, published images and failed media in both engines. With media requests aborted, failed logo/hero/gallery images disappear, the gallery message appears and the quote form stays usable. Browser document reflow passed at 320, 390, 768, 1024 and 1440 CSS pixels. |
| P3–P5 · Inquiry flow | Both engines passed seven source/package combinations, the existing package Select URL behavior, query persistence on section anchors, consent and guest boundaries, and a double click while sending. Tested live 422 and successful receipt responses, controlled 429/503/network failures, draft and request-key reuse, a new key for changed input, receipt focus and Send another reset. |
| A1–A4 · Admin | Both engines passed invalid and valid login, server-backed pagination past 25 rows, conditional PAST_DUE/EXPIRED/CANCELLED payloads, audit refresh, Escape and post-save focus, and reset after a controlled 401. The earlier real API pass also exercised all six dialog variants and seven audited transitions. |
| iOS | The earlier signed iPhone 17e simulator run passed Home, inquiry, settled Booking, relaunch and language switching. A new run passed Marathi and Hindi Settings and business switching navigation at the largest iOS accessibility text size. After restoring normal text size, the app acknowledged Copy link, opened and dismissed the native QR and PDF share sheets, and opened and cancelled the system photo picker. The PDF run also verified the QR source on the inquiry. |
| Android | Production JavaScript bundling passed at the previous checkpoint. Native Android remains unverified. The host has no configured JDK, Android SDK or attached Android device. |
| Web accessibility and performance | Chromium keyboard skip-link and admin dialog focus passed. At 320 CSS px and a 200% root text-size override, no horizontal page overflow appeared on the rich storefront or admin sign-in in either engine. Three cold loopback Chromium samples at 390×844, 4× CPU slowdown, 80 ms latency and 200 kB/s down observed LCP entries of 580, 572 and 572 ms and CLS of 0 during the sample. These local readings do not measure production LCP, CLS or INP. |

## Workflow parity

- **J1.** In the earlier browser-to-API run, a QR-attributed inquiry with consent reached the correct tenant, while the other tenant could not read it. The inquiry produced two quote versions, a PDF, one booking and two ledger entries. A keyed conversion replay reused the booking. Balance at event completion was 2,600,000 paise and fell to zero after settlement. The mobile simulator separately opened the settled Booking.
- **J2.** The admin flow preserved reason, plan, status and conditional date fields, as well as the audit before/after state. A suspend/reactivate round trip changed and restored public visibility using the existing API. The new status checks verified that PAST_DUE sent the grace deadline as an ISO timestamp, and EXPIRED/CANCELLED omitted date and payment-reference fields.

## QA evidence

| Area | Screenshots |
|---|---|
| Portal | [Desktop](after/portal-rich-chromium-1440.png) · [Mobile WebKit](after/portal-rich-webkit-390.png) · [Failed media Chromium](after/portal-missing-media-chromium-390.png) · [Failed media WebKit](after/portal-missing-media-webkit-390.png) · [Receipt](after/portal-receipt-chromium-1440.png) |
| Admin | [Overview](after/admin-overview-chromium-1440.png) · [Directory](after/admin-directory-webkit-1440.png) · [Past-due dialog](after/admin-dialog-chromium-1440.png) · [Audit](after/admin-audit-chromium-1440.png) |
| Mobile | [Home](after/ios-home-en.png) · [Inquiry](after/ios-inquiry-form.png) · [Booking](after/ios-booking.png) · [Largest Marathi text](after/ios-large-text-mr.png) · [Largest Hindi text](after/ios-large-text-hi.png) · [QR share](after/ios-qr-share.png) · [PDF share](after/ios-pdf-share.png) · [Photo picker](after/ios-photo-picker.png) |

Release sign-off still needs native Android and physical iOS/Android integration checks, VoiceOver and TalkBack, and broader role-by-locale and form coverage. Production field measurements follow deployment. [Regression checklist](../08-FUNCTIONAL-REGRESSION-CHECKLIST.md)
