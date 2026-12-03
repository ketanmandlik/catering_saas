# Caterly design system · proposed visual specification

## Brand and color

Current typography tokens name Inter and Noto Sans Devanagari, spacing follows a 4/8 rhythm, radii are 12/14 for buttons/cards, and the approved palette is #452829 on white. The Android C icon uses that brown-burgundy explicitly. Carry its silhouette forward. A slightly redder primary, warmer canvas and editorial display face distinguish the public experience. Changes to shipped icons/launch assets are a separate handoff if the owner wants them recolored. [Current brand guide](../DESIGN-SYSTEM.md)

| Role | Proposed values | Assignment |
|---|---|---|
| Primary / pressed / tint | #651D32 / #3D1021 / #F7EDEE | Primary button, selected navigation, inline link. Underline links within prose. Tint carries dark primary text. |
| Accent / antique gold | #E6A038 / #795013 | Fine rules, small motif, subdued accent backgrounds. Antique gold for readable text on ivory. |
| Canvas / surface / quiet | #FFF8EE / #FFFFFF / #F7F5F4 | Public canvas, work surfaces, grouping and table headings. |
| Text / secondary / inverse | #241F23 / #655D62 / #FFFFFF | Main content, labels/hints, filled primary controls respectively. Admin rail uses charcoal. |
| Divider / control edge / focus | #E4DDDC / #84777B / #651D32 | Hairlines for passive separation. Stronger edge when necessary to find a control. On a dark rail use an ivory focus ring. |
| Success / warning / danger / info | #276245 on #E8F4EC · #795013 on #FFF0CF · #A2333D on #FAEAEB · #2D537D on #E8F1FA | Text and semantic tint, always pair with status name or actionable message. |

Computed relative-luminance ratios rounded to two decimals. White on primary **11.83:1**, ivory on rich wine **15.38:1**, charcoal on ivory **15.37:1**, secondary on white **6.37:1** and on ivory **6.04:1**. Charcoal on saffron **7.30:1**; white on saffron **2.22:1** fails for text. Control edge on white **4.28:1**, on ivory **4.06:1**, suitable for boundaries. The four semantic pairs above yield **6.37, 6.27, 5.86 and 6.95:1**. Verify actual composites including hover/focus/backdrop. Standard text target ≥4.5:1, large text ≥3:1, meaningful control boundaries and indicators ≥3:1. Check forced colors and keyboard-visible focus at 200% zoom. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Type and grid

| Role | Native size/line in logical units | Public web size/line in px at default zoom | Admin web |
|---|---|---|---|
| Display | Tenant title 28/36 semibold | Baskervville regular 40/46 small → 68/74 wide. Georgia/serif fallback. | Overview value 40/48 semibold |
| Page / section | 24/32, 20/28 | 36/44, 26/34 serif; secondary labels sans | 30/38, 20/28 sans |
| Body / form | 16/24, 16/24 | 17/27 prose, 16/24 inputs | 15/23 body, 16/24 inputs |
| Control / caption | 15/22 semibold, 13/20 regular | 15/22, 14/21 | 14/20, 13/20 |
| Numeric values | 28/36, 18/26 for ledger totals | Sans with tabular figures for prices | Tabular numerals aligned right where comparable |

Use Inter or system sans on web. Use platform sans on native, with actual platform Devanagari fallback, or verified locally bundled Noto Sans Devanagari. Font names in the token file are specifications, not installed app fonts. Use per-platform family names on RN. For tenant names in Indic scripts prefer a tested Indic fallback even in serif headings. At Marathi/Hindi body sizes start at 1.6× line height, keep natural letter spacing, title case and expansion. Verify matras above/below, actual INR glyph, multiline buttons, Dynamic Type and 200% text. Web sizes expressed in rem/clamp at implementation. Self-host only licensed font subsets/weights, use swap; default to system faces when assets/budget are unavailable.

Spacing scale **2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64**. Add 80/96 only for editorial section spacing. Native gutters 16 compact / 24 regular, max reading column 580. Public 16/24/48 gutters, max canvas 1200, prose 60–68ch, forms up to 720. Admin gutter 16 compact / 32 regular, max content 1440. Use content reflow before clipping. Native 320–359dp, 360–599dp, and 600dp+; web 320–639px, 640–1023px, 1024px+. Admin table can switch earlier if translations, zoom or data need space.

## Components and states

| Component | Anatomy and interaction |
|---|---|
| Buttons and links | One filled primary per decision area, secondary outlined or quiet underlined text, danger identified by verb. Native ≥48dp preferred, web touch 44–48px, regular desktop controls 40px minimum with space. Text wraps, min-height grows. Press shifts tint, busy keeps label/width and original disabled guard. |
| Fields, selectors, switches | Persistent label, field, optional hint, inline error. Single-column reading order, correct keyboard/autocomplete, no placeholder-only labels. 1px control edge, 2px focus ring plus 2px offset on web. Radio semantics for exclusive choices, checked state for toggles, readable names on icon actions. Native pickers/selectors must return existing values including empty/null. |
| Panels and rows | 8px controls, 6px badges, 10–12px standalone panels, ≤16px editorial image corners. Prefer horizontal rules between sibling rows. Flat sections for long forms. Radius full reserved for compact status/identity marks. |
| Navigation | Native stack header consumes top inset once. Clear Back, full accessible title. Public nav renders existing sections and a prominent #quote link, plus directory escape. Admin rail width 224px expanded / 72px collapsed, accessible toggle and current item, compact top bar on narrow widths. |
| Status | Inquiry new = info, negotiation/awaiting = warning, sent = brand, confirmed = success, cancelled = neutral with explicit label. Booking in progress = info, completed = success. Suspended/forced off = danger. Read balance separately from operational state. Never collapse distinct server statuses into the same text. |
| Data table | Caption/heading and scoped headers. Name+slug, city, business status, Manage. Visible list/row structure on narrow screens includes all four values. Focus order follows visible reading order. No whole-row click alongside an independently actionable nested button. |
| Dialog, bottom sheet | Admin native dialog, descriptive title, body/required reason, Cancel and action-specific confirm, error stays in dialog, safe internal scroll. Native destructive prompts use current Alert. Optional short selection sheet wraps existing Choice handler, labeled close/back, focus return, safe bottom inset; lengthy editors stay on-screen. |
| Empty/error/success | Show the failed operation and its existing recovery action. Distinguish empty, filtered-empty and lack of entitlement. Screen-level errors persist. Form receipt is a dedicated state. Transient copy/link success may use a polite status/toast, with equivalent readable inline confirmation and no action available only within a timeout. |
| Loading, notifications | Reserve the eventual component's footprint; static bone color #E4DDDC over quiet canvas. One accessible loading label, descendants hidden. Preserve existing spinner for first session/submit when appropriate. Home reminders are four API counts, no alarm, inbox or push behavior. |
| Icons | 20/24 grid, 1.75–2 stroke, rounded caps, consistent optical alignment; 16px only with text. Native back uses system symbol. Reuse admin SVG renderer. Directional, action or status meaning only. Hide purely decorative icons from assistive tech. |
| Elevation | Level 0 flat. Level 1 floating navigation only, web 0 2px 8px at 8% charcoal; native elevation 2 / iOS y2 radius4 opacity .08. Level 2 modal/drawer, y8 radius24 opacity .14, native elevation 6. Use a 42% charcoal scrim; overlay text lives on an opaque surface. |

## Token delivery

Keep `packages/ui-tokens/src/index.ts` as the entry. Add semantic aliases, platform type ramps and named timing values there via small leaf modules. Emit a checked-in CSS custom-property sheet from the same scalar source via a deterministic token-only build/check, or use a build-time mapping if existing packaging permits. Test TS and CSS equivalents. RN receives numeric spacing/type/animation values. Web receives rem/ms/custom properties. Reuse existing `Button`, `Field`, `Pill` and native navigation. Do not expose CSS strings as RN font families. Adopt tokens per platform under a scoped theme so that a partial rollout can be reverted independently. [Motion tokens](06-MOTION-DESIGN-SYSTEM.md)
