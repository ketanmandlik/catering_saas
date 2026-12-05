/**
 * Caterly Design System — Color Tokens
 * Burgundy, ivory and white
 */
export const colors = {
  // Brand Palette
  primary: '#650D24', // Primary Burgundy
  primaryHover: '#350B19', // Primary Hover
  mutedWine: '#650D24', // Muted Wine
  primaryLight: '#F7EDEE', // Subtle Burgundy Tint (for active chips/badges)
  primarySubtle: '#FAF2F3',

  ivory: '#FFF5E4',
  saffron: '#F4A340',
  terracotta: '#B84E35',
  antiqueGold: '#C9A45C',

  // Backgrounds & Surfaces
  background: '#FFFFFF', // Main Background (Pure White)
  backgroundAlt: '#F6F2EB', // Alternate Background (Light Gray)
  surface: '#FFFFFF', // Card & Container Surface
  surfaceSubtle: '#F6F2EB', // Subtle Surface (Input backgrounds, table headers)
  darkSidebar: '#350B19', // Dark Charcoal Sidebar (Super Admin)

  // Borders & Dividers
  border: '#E4DDDC', // Subtle Border
  borderStrong: '#84777B', // Active / Focused Border

  // Typography Hierarchy
  textPrimary: '#241F23', // Primary Text (Near Black)
  textSecondary: '#655D62', // Secondary Text (Muted Gray)
  textTertiary: '#655D62', // Placeholder / Tertiary Text
  textInverse: '#FFFFFF', // White text on dark/burgundy backgrounds

  // Semantic Status (Functional only — No brand green)
  success: '#276245',
  successLight: '#E8F4EC',
  warning: '#795013',
  warningLight: '#FFF0CF',
  error: '#A2333D',
  errorLight: '#FAEAEB',
  info: '#2D537D',
  infoLight: '#E8F1FA',
} as const;

export type ColorToken = keyof typeof colors;
