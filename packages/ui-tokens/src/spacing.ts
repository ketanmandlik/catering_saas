/**
 * Caterly Design System — Spacing & Layout Tokens
 * 8-point spatial system
 */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
} as const;

export const radii = {
  none: 0,
  sm: 6,
  md: 8,
  button: 12, // 10–12px button radius
  card: 14, // 12–14px card radius
  lg: 12,
  xl: 14,
  '2xl': 20,
  full: 9999,
} as const;

export const touchTargets = {
  minimum: 44,
  comfortable: 48,
  spacious: 56,
} as const;
