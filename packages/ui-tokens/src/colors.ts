/**
 * Caterly Design System — Color Tokens
 * Official Palette: CRISP BURGUNDY & PURE WHITE
 */
export const colors = {
  // Brand Palette
  primary: '#452829', // Primary Burgundy
  primaryHover: '#382124', // Primary Hover
  mutedWine: '#80565B', // Muted Wine
  primaryLight: '#F7EDEE', // Subtle Burgundy Tint (for active chips/badges)
  primarySubtle: '#FAF2F3',

  // Backgrounds & Surfaces
  background: '#FFFFFF', // Main Background (Pure White)
  backgroundAlt: '#F8F9FA', // Alternate Background (Light Gray)
  surface: '#FFFFFF', // Card & Container Surface
  surfaceSubtle: '#F1F3F5', // Subtle Surface (Input backgrounds, table headers)
  darkSidebar: '#29292B', // Dark Charcoal Sidebar (Super Admin)

  // Borders & Dividers
  border: '#E5E7EB', // Subtle Border
  borderStrong: '#D1D5DB', // Active / Focused Border

  // Typography Hierarchy
  textPrimary: '#202124', // Primary Text (Near Black)
  textSecondary: '#57595B', // Secondary Text (Muted Gray)
  textTertiary: '#80868B', // Placeholder / Tertiary Text
  textInverse: '#FFFFFF', // White text on dark/burgundy backgrounds

  // Semantic Status (Functional only — No brand green)
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#D97706',
  warningLight: '#FEF3C7',
  error: '#B91C1C',
  errorLight: '#FEE2E2',
  info: '#1D4ED8',
  infoLight: '#DBEAFE',
} as const;

export type ColorToken = keyof typeof colors;
