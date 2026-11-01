/**
 * Caterly Design System — Color Tokens
 * Approved palette from Master Development Plan
 */
export const colors = {
  // Brand Primary & Dark
  primary: '#0F766E', // Deep Teal
  primaryDark: '#115E59', // Dark Teal
  primaryLight: '#CCFBF1', // Teal Tint

  // Accent
  accent: '#F59E0B', // Warm Amber
  accentLight: '#FEF3C7',

  // Neutrals & Surfaces
  background: '#F8FAFC', // Slate 50
  surface: '#FFFFFF', // Clean White
  surfaceSubtle: '#F1F5F9', // Slate 100
  border: '#E2E8F0', // Slate 200
  borderStrong: '#CBD5E1', // Slate 300

  // Text Hierarchy
  textPrimary: '#0F172A', // Slate 900
  textSecondary: '#475569', // Slate 600
  textTertiary: '#94A3B8', // Slate 400
  textInverse: '#FFFFFF',

  // Status & Feedback
  success: '#15803D', // Emerald 700
  successLight: '#DCFCE7',
  warning: '#D97706', // Amber 600
  warningLight: '#FEF3C7',
  error: '#B91C1C', // Rose/Red 700
  errorLight: '#FEE2E2',
  info: '#1D4ED8', // Blue 700
  infoLight: '#DBEAFE',
} as const;

export type ColorToken = keyof typeof colors;

