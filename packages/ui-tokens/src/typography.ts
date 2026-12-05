/**
 * Caterly Design System — Typography Tokens
 * Designed for Inter (Latin) and Noto Sans Devanagari (Marathi/Hindi)
 */
export const fontFamilies = {
  latin: 'Inter, system-ui, -apple-system, sans-serif',
  editorial: 'Baskervville, Baskerville, Georgia, serif',
  devanagari: 'Noto Sans Devanagari, system-ui, sans-serif',
} as const;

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

export const nativeType = {
  title: { fontSize: 24, lineHeight: 32 },
  section: { fontSize: 20, lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 24 },
  caption: { fontSize: 13, lineHeight: 20 },
  action: { fontSize: 15, lineHeight: 22 },
} as const;
