# Caterly UI audit · 3 December 2026

**Evidence boundary.** Source inspection of the working tree based on `ec09d1f`, including its uncommitted and untracked application files. HEAD alone omits functional screens. Findings below are observable code paths or risks inferred from layout. Physical-device behavior, assistive-technology usability and current visual baselines need capture in implementation Phase 0. Earlier checks are recorded in [project phase status](../PHASE-STATUS.md).

## Architecture and ownership

| Platform | Entry, versions resolved in pnpm-lock.yaml | Presentation and state |
|---|---|---|
| Caterer | `apps/mobile/index.js` → `src/App.tsx`. React Native CLI 0.74.1, React 18.3.1, Navigation 6.1.18 / native-stack 6.11.0, Screens 3.35.0 | Single native stack, authenticated group keyed by active tenant. React Query 5.66.11, 30s stale time, retries off. Session provider, Keychain, i18next 23 + react-i18next 14, app-level safe areas and Hermes-specific formatters. |
| Public | `apps/portal/src/app/layout.tsx`, Next 15.5.29 App Router, React/DOM 19.3.1 | Two dynamic server pages fetch uncached public data. Slug fetch uses React cache for the request/metadata. Local client state and native form submission event in BookingForm. English chrome, tenant-provided content can use any script. |
| Platform admin | `apps/admin/index.html` → `src/main.tsx` → `App.tsx`, Vite 5.4.21, React/DOM 18.3.1 | SPA root. Two authenticated navigation choices. Selected tenant and view are local state. Separate in-memory admin bearer session, English interface. |
| Shared | `packages/ui-tokens/src/{colors,spacing,typography,index}.ts`, `packages/contracts/src/`; NestJS controllers and services in `apps/api/src/` | RN consumes shared colors/spacing. Two web stylesheets define separate token sets, slug stylesheet hardcodes many values. Existing approved brand is Crisp Burgundy & Pure White. |

## Mobile route inventory

The running code's entry points and data projections are the audit trail. [Native route registrations](../../apps/mobile/src/App.tsx) · [Session and scope changes](../../apps/mobile/src/auth/session.tsx) · [Portal directory](../../apps/portal/src/app/page.tsx) · [Tenant storefront](../../apps/portal/src/app/c/%5Bslug%5D/page.tsx) · [Public projection and submission](../../apps/api/src/operations/public-booking.service.ts) · [Platform admin views](../../apps/admin/src/App.tsx) · [Admin metric definitions](../../apps/api/src/admin/admin-subscriptions.service.ts)

Names match `Stack.Screen` registrations. API paths in this pack are relative to `/api/v1/` unless stated. Source files below are under `apps/mobile/src/screens/`. Each row is an existing route. Nested editors are local states. [Route design sheets](03-MOBILE-APP-UI-PLAN.md) specify layout, actions, motion and acceptance for each.

| Route / source | Current UI, data and states | Main design issue |
|---|---|---|
| Login · auth.tsx | First-use language card → phone → six-digit challenge, timed resend/change number. Request/verify, save language, recover/sign in. Busy, validation and API errors. | All language choices and secondary actions look alike. OTP recovery competes with verification. |
| Setup · auth.tsx | `me/tenants` then memberships or register/join choices, sign out. Loading, retry, empty via onboarding. | Equal buttons obscure difference between opening and creating a business. |
| Register · auth.tsx | Five business/owner fields, keyed registration, spinner/error, successful scope change. | Repeated fields obscure business vs contact and state fallback. |
| Join · auth.tsx | Invitation token, accept after 43 trimmed characters, busy/error and scope change. | Long token needs legible entry and keyboard-safe placement. |
| Businesses · auth.tsx | Membership list, active disabled, switch/pop to top, register/join. Retry/error. | Disabled style is the main cue for current business. |
| Home · workspace.tsx | Tenant/user/role, entitlement/plan/trial, four reminder counts, gated operations, Team/Settings or Assigned. Entitlement load/retry, reminders render only when data exists. | Two primary tiles and a long uniform action stack compete. 48.5% widths plus gaps are brittle at narrow widths. |
| Settings · workspace.tsx | Language selection, local preference with pending sync message, switch business, logout here/everywhere, errors. | Sign-out scope has weak hierarchy. |
| Team · workspace.tsx | Members, role pills, phone/role invitation. Owner/admin role choices differ. Load/retry/empty/invited/error. | Invitation and membership rows need clearer grouping. |
| BusinessProfile · catalog.tsx | Profile fields, permissions, publish/show prices, save, URL copy/share, QR fetch/share, logo/gallery picker and delete alert. Query, edit, empty, notice and permission/failure states. | Identity, public visibility, media and distribution are one long form. Media list has role/ordinal labels. |
| Customers · catalog.tsx | Search, add/edit/archive, phone/email/notes. Shared CatalogEditor, inline mode, confirm archive, query states. | Card and Edit button repeat for every result. |
| Menu · catalog.tsx | Categories/items/packages modes, each with search and add/edit/archive. Category, diet, add-on, pricing, package items and visibility controls. | Button grids and switches overflow the visual hierarchy on large menus. |
| Staff · catalog.tsx | Staff directory, contact/role/availability editor and archive. Gated Home entry, scoped API. | Visually little distinction between staff records and user memberships. |
| Inquiries · inquiries.tsx | Status filter, page of 15, manual entry and customer lookup, navigate to detail. Empty/retry, create/cancel/errors. | Long filter grid displaces the queue. |
| Inquiry · inquiries.tsx | ID detail, inline edit, status actions, cancel alert, independent quote history/PDF share, quote composer and conversion with or without a quote. | Versions, status actions and financial decisions have similar weight. |
| Calendar · bookings.tsx | Month grid, month/day filter, paged agenda (20), event links. Query/empty/retry. | 43-high cells, seven fixed percentage widths, ambiguous narrow weekday initials without context. |
| Booking · bookings.tsx | ID detail, total/received/balance, conflict, contact/maps, status alerts, manual ledger, feature-gated tasks/templates and staffing, overlap retry. | Contact actions, lifecycle decisions and ledger editor compete. |
| Assigned · bookings.tsx | Staff-only landing from Home. Scoped events with date/slot/status/venue and task toggles, empty/retry/error. | Rows lack hierarchy between event context and actionable tasks. |

Before the stack, startup renders a standalone spinner or recovery error and Retry. `ui.tsx` supplies Screen (scroll, safe area, keyboard), Heading, SectionTitle, Copy, Card, Pill, Button, Field, Problem and Spinner. `operations-ui.tsx` supplies Choice, Tick, QueryState and scoped queries/money helpers. LanguageSelection/useAction, MetricTile/ActionTile, Catalog/Editor, BusinessEditor/Media, NewInquiry, QuoteEditor, Confirmation, BookingEditor and PaymentEditor carry existing behavior. Native Alert, OS share sheet, image picker and external links are actual overlays. There is no custom bottom sheet or tab navigator. Native header plus a repeated body heading, uppercase labels and nested bordered cards are recurring issues.

## Web inventory

| Route or view · owner | What the user can do and see today | States and findings |
|---|---|---|
| Public shell · `apps/portal/src/app/layout.tsx` | Caterly brand links to directory, tagline, global footer and metadata | Shared header risks competing with the caterer's identity. Existing copy implies verification. |
| `/` · `page.tsx` | GET search form, Clear, count and cards linking to slugs. Public directory searches name/city/service area, 24 returned at most. | Published-empty and search-empty differ. API 404/outdated and other failure/unreachable branches show operator-facing instructions. No explicit loading UI. Count is returned rows. |
| `/c/[slug]` · `c/[slug]/page.tsx` | Metadata, location, logo/initial, optional tagline/description/areas, WhatsApp or phone, photos, package selection, quote anchor. | Optional sections already conditional. Hardcoded “Verified Caterer” has no supporting field. Equal boxed hero and sections, ordinal alt text, little hierarchy. 404 and non-404 failures differ. |
| Inquiry form · `c/[slug]/booking-form.tsx` | One form at `#quote`, optional package from `pkg`; tracked source, idempotency, honeypot, consent. | Browser validation, sending lock, receipt/send another, 429/422/other HTTP/network failures. Two-column → one at 38rem. Field focus rules suppress outline. No page transition should remount the form by accident. |
| Slug unavailable · `c/[slug]/not-found.tsx` | Link back to directory | Invalid format, unknown or unpublished slug flows to notFound. Non-404 service failures throw; no custom route error/loading file. |
| Admin sign-in · `apps/admin/src/App.tsx: SignIn` | Email/password, pending, status alert, success mounts overview | Generic centered card. HTML entry references /vite.svg and sets inline body styles. |
| Overview · Overview | Four live counts and Manage caterers action | Loading text/error/zero/data. No series, reporting screen or date filters. |
| Caterers · Directory | Submitted search by name/slug, clear, result rows, Manage, previous/next. | Initial load, empty, errors, stale prior rows during refresh. Table minimum width 34rem. Search input is uncontrolled; Clear resets query/page and can leave the typed text visible. |
| Tenant detail · TenantDetail | Back, six subscription/access facts, mutations, overrides with revoke, audit timeline with expandable before/after JSON | Concurrent detail/history load, each reloaded on save. Error, null subscription, zero overrides/audit; many actions in one row. Audit displays default first page only. |
| Mutation dialog · MutationDialog | Native dialog for subscription, trial, grant, pause, business status, revoke. Conditional fields, required reason, busy/error/saved. | Real modal/Escape handling exists. Focus restoration needs checking on save when a triggering action disappears. |

Super Admin components also include Icon (inline SVG), Status (alert), semantic tables, definition lists and native details/summary. `admin-api.ts` owns request envelopes. `booking.css`, `portal.css` and `admin.css` each style controls. No chart library, Tailwind, commercial component kit, Motion, Reanimated, browser E2E or snapshot suite is declared by these applications.

## Priority findings and evidence to capture

1. **Truth and privacy.** Relabel verification/trust/instant claims in shell, metadata and directory. Public projection contains no item categories, social profiles beyond WhatsApp, or verification. Exercise a minimally populated tenant and a fully populated one.
2. **Fragile navigation.** Package link is `?pkg=…#quote` and replaces the existing source query. Freeze that behavior as a baseline and review a tracking fix separately. Scope changes already remount the native stack. Remounting editors or changing back behavior risks loss of input/idempotency keys.
3. **Legibility and interaction.** Current tertiary #80868B on white is 3.68:1, warning #D97706 on #FEF3C7 is 2.86:1. Test usage in context. Choices communicate selection largely by button style; read-only task switches can appear actionable. Portal input focus relies on a border. Audit screen readers on each OS, text enlargement with Devanagari, keyboard/return focus, narrow table scroll and dialog viewport.
4. **Loading and errors.** Several mobile optional queries render only when data exists, including reminder counts and editor selections. Directory can retain old admin data on a failed refresh. Preserve these query semantics. Identify omissions clearly in the design and avoid showing fake zeroes. Current animation is mostly press/hover color, native transitions, and OS-controlled overlays.
5. **Existing regression evidence.** Four Node API files under `apps/api/test/` cover health, IST trial dates, tenant profile isolation and a broad PostgreSQL-backed HTTP journey. Two database suites can skip without TEST_DATABASE_URL. iOS XCTest only checks root-view-controller presence. `.github/workflows/ci.yml` defines build jobs for both platforms and PostgreSQL CI. Prior local, simulator and JS bundle evidence is distinct from production-device or redesign validation. See [functional checklist](08-FUNCTIONAL-REGRESSION-CHECKLIST.md).
