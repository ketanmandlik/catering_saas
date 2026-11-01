/**
 * Caterly Design System — Typography Tokens
 * Designed with adequate line-height for Latin and Devanagari scripts
 */
export const fontSizes = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
} as const;

export const fontWeights = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const lineHeights = {
  tight: 1.25,
  snug: 1.375,
  normal: 1.5,
  relaxed: 1.625,
  loose: 2,
  // Generous line height multiplier specifically for Devanagari vowel diacritics (matras)
  devanagari: 1.6,
} as const;

