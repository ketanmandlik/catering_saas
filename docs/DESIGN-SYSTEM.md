# Caterly — Official Design System & UI/UX Guidelines

**Theme Name:** Crisp Burgundy & Pure White  
**Version:** 1.0.0 (Approved)  
**Status:** Canonical Design Standard for all Caterly Applications

---

## 1. Brand Philosophy & Design Vision

Caterly is built for the energetic, fast-paced culinary service industry. The design system rejects flashy gradients, dense spreadsheets, and cluttered interfaces in favor of an **ultra-crisp, white-first aesthetic accented by sophisticated deep burgundy**.

### Core Tenets
1. **White-First Restraint:** Clean, pure white surfaces dominate every viewport. Burgundy is applied with surgical precision for primary actions, badges, active tabs, and identity anchors.
2. **Subtle Tactility over Heavy Shadows:** Structure is created using crisp, 1px subtle borders (`#E5E7EB`) and delicate surface contrasts (`#F8F9FA`, `#F1F3F5`) rather than dark drop shadows.
3. **High Legibility in Action:** Generous line heights, large tap targets (minimum 44–48px), and high-contrast typography allow caterers to read schedules and review orders one-handed in busy kitchens or outdoor event setups.
4. **No Green Brand Colors:** Green is reserved strictly for functional, semantic status indicators (e.g. payment received, completed checklist item). The brand identity never utilizes green.

---

## 2. Official Color Palette

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Brand & Accent Colors                                                 │
├──────────────────┬──────────────────┬──────────────────┬──────────────┤
│ Primary Burgundy │ Primary Hover    │ Muted Wine       │ Tint Badge   │
│ #452829          │ #382124          │ #80565B          │ #F7EDEE      │
└──────────────────┴──────────────────┴──────────────────┴──────────────┘
┌────────────────────────────────────────────────────────────────────────┐
│ Neutrals, Surfaces & Admin Sidebar                                     │
├──────────────────┬──────────────────┬──────────────────┬──────────────┤
│ Main Background  │ Alt Background   │ Subtle Surface   │ Dark Sidebar │
│ #FFFFFF          │ #F8F9FA          │ #F1F3F5          │ #29292B      │
└──────────────────┴──────────────────┴──────────────────┴──────────────┘
┌────────────────────────────────────────────────────────────────────────┐
│ Typography & Borders                                                   │
├──────────────────┬──────────────────┬──────────────────┬──────────────┤
│ Primary Text     │ Secondary Text   │ Subtle Border    │ Strong Border│
│ #202124          │ #57595B          │ #E5E7EB          │ #D1D5DB      │
└──────────────────┴──────────────────┴──────────────────┴──────────────┘
```

### Color Token Mapping
| Token Name | Hex Code | Role & Usage |
|---|---|---|
| `primary` | `#452829` | Primary CTA buttons, brand badges, active bottom navigation tabs, key heading accents |
| `primaryHover` | `#382124` | Hover and pressed state for primary buttons and interactive elements |
| `mutedWine` | `#80565B` | Secondary accents, tags, sub-category markers, subtle icons |
| `primaryLight` | `#F7EDEE` | Light background tint for active chips, selected table rows, notification pills |
| `primarySubtle` | `#FAF2F3` | Ultra-light card surface or highlight background |
| `background` | `#FFFFFF` | Main application background across mobile, portal, and admin views |
| `backgroundAlt` | `#F8F9FA` | Light gray alternate background for contrast sections, page backdrops |
| `surface` | `#FFFFFF` | Elevated cards, dialogs, bottom sheets, form input fields |
| `surfaceSubtle` | `#F1F3F5` | Table headers, secondary buttons, search bar backgrounds |
| `darkSidebar` | `#29292B` | Dark charcoal sidebar for Caterly Super Admin desktop portal |
| `border` | `#E5E7EB` | Standard 1px divider and card container borders |
| `borderStrong` | `#D1D5DB` | Focused input border, selected card border |
| `textPrimary` | `#202124` | Primary high-contrast text for headings, numbers, and titles |
| `textSecondary` | `#57595B` | Supporting labels, timestamps, venue details, descriptions |
| `textTertiary` | `#80868B` | Form placeholders, disabled labels |
| `textInverse` | `#FFFFFF` | Text on primary burgundy buttons and dark admin sidebar |

### Semantic Functional Status Colors (Non-Brand)
*Used solely for operational state indication:*
- **Success:** `#15803D` (Background: `#DCFCE7`) — Paid in full, completed event, confirmed booking.
- **Warning:** `#D97706` (Background: `#FEF3C7`) — Awaiting payment, tentative hold, upcoming deadline.
- **Error:** `#B91C1C` (Background: `#FEE2E2`) — Overdue payment, scheduling conflict, cancelled event.
- **Info:** `#1D4ED8` (Background: `#DBEAFE`) — Informational alert, system update.

---

## 3. Surface Design Priorities

### 3.1 Caterly Mobile (`apps/mobile`)
*Target: Bare React Native CLI on iOS and Android. Highest design priority.*
- **Aesthetic:** Crisp, modern, native feel that feels at home on high-DPI iOS and Android screens.
- **Layout:** Pure white card surfaces (`#FFFFFF`) on subtle background (`#F8F9FA`).
- **Accent Weight:** Strict restraint. Primary burgundy `#452829` is reserved for the active bottom tab icon, primary submit button, and unread badge.
- **Navigation:** Bottom navigation bar (Home, Events, Inquiries, Customers, More) with comfortable 48px touch targets and clear outline icons.
- **Dashboard:** Compact cards with prominent figures (today's headcount, pending balance) without feeling crowded.
- **Multilingual UI:** Complete support for English, Marathi (मराठी), and Hindi (हिन्दी) with seamless runtime switching.

### 3.2 Caterly Customer Website (`apps/portal`)
*Target: Next.js 14+ App Router (`/c/[slug]`). Highest design priority.*
- **Aesthetic:** Premium, appetizing, mobile-first booking experience.
- **Hero & Profile:** Crisp white hero, prominent caterer logo, verified caterer badge, direct WhatsApp CTA.
- **Menu Showcase:** High-resolution food photography cards with clean dietary badges (Veg, Non-Veg, Jain).
- **Quotation Form:** Short, accessible single-column form with prominent Burgundy "Request Quotation" button.

### 3.3 Caterly Super Admin (`apps/admin`)
*Target: React 18 + Vite desktop dashboard.*
- **Aesthetic:** Professional, authoritative, clean SaaS control center.
- **Sidebar:** Dark charcoal `#29292B` sidebar with white/muted icons and active item highlight.
- **Workspace:** Clean white content background, dense data tables with clear typography, search filters, and status badges.

---

## 4. Typography & Font Stacks

### Font Families
- **English & Latin Script:** `Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Marathi & Hindi (Devanagari Script):** `Noto Sans Devanagari, system-ui, sans-serif`

### Type Scale & Hierarchy
| Style | Size | Weight | Line Height | Devanagari Line Height | Usage |
|---|---|---|---|---|---|
| **Display** | 30–32px | Bold (700) | 1.25 | 1.5 | Hero headers, splash title |
| **Heading 1** | 24px | Bold (700) | 1.3 | 1.55 | Screen titles, caterer business name |
| **Heading 2** | 20px | SemiBold (600) | 1.35 | 1.6 | Section headers, card titles |
| **Subheading** | 16–18px | Medium (500) | 1.4 | 1.6 | Price display, event type labels |
| **Body** | 14–15px | Regular (400) | 1.5 | 1.65 | General content, menu descriptions |
| **Caption** | 12–13px | Regular (400) / Medium (500) | 1.4 | 1.6 | Status badges, timestamps, helper text |

> [!IMPORTANT]
> **Devanagari Clipping Prevention:** Devanagari vowel diacritics (matras: ि, ी, ु, ू, े, ै, ो, ौ) require a minimum **line-height multiplier of 1.6** on native mobile components to prevent vertical clipping.

---

## 5. Spatial System, Borders & Radii

### 8px Spacing Grid
All padding, margin, and positioning values adhere to the 8px baseline with fractional increments for tight groupings:
- `xxs`: 2px
- `xs`: 4px
- `sm`: 8px
- `md`: 12px
- `base`: 16px
- `lg`: 20px
- `xl`: 24px
- `2xl`: 32px
- `3xl`: 40px
- `4xl`: 48px

### Shape & Radii Standards
- **Cards & Containers:** `12–14px` (`radii.card = 14`).
- **Action Buttons & Inputs:** `10–12px` (`radii.button = 12`).
- **Badges, Chips & Pills:** `9999px` (`radii.full`).
- **Modal Dialogs & Bottom Sheets:** `20px` top corner radius.

### Border Standard
- **Subtle Outline:** `1px solid #E5E7EB` applied to all cards, dividers, and default input borders.
- **Focus / Selection Outline:** `1.5px solid #452829` (or `#D1D5DB` for secondary focus).

---

## 6. Component States Specification

Every interactive UI element must provide explicit visual feedback across all four lifecycle states:

```text
┌─────────────────┬────────────────────────────────────────────────────────┐
│ State           │ Visual Treatment                                      │
├─────────────────┼────────────────────────────────────────────────────────┤
│ 1. Loading      │ Shimmer skeleton pulse with #F1F3F5 to #E5E7EB;        │
│                 │ Buttons show centered spinner and retain width.        │
├─────────────────┼────────────────────────────────────────────────────────┤
│ 2. Empty        │ Centered outline icon (mutedWine), clear 16px heading, │
│                 │ 14px explanation, single prominent primary CTA.        │
├─────────────────┼────────────────────────────────────────────────────────┤
│ 3. Error        │ Input border turns #B91C1C with 12px red helper text;  │
│                 │ Banner alert with #FEE2E2 background and red icon.     │
├─────────────────┼────────────────────────────────────────────────────────┤
│ 4. Disabled     │ Opacity reduced to 50%, background #F1F3F5,            │
│                 │ border #E5E7EB, pointerEvents: 'none'.                 │
└─────────────────┴────────────────────────────────────────────────────────┘
```

---

## 7. Touch Targets & Accessibility

- **Minimum Touch Target:** 44 × 44 dp/px.
- **Comfortable Default:** 48 × 48 dp/px for primary buttons and floating action buttons (`+`).
- **Contrast Ratios:** Text `#202124` on `#FFFFFF` achieves a **15.6:1** contrast ratio (exceeding WCAG AAA). Primary Burgundy `#452829` on `#FFFFFF` achieves **10.8:1**.

