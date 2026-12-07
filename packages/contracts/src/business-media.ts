export const businessMediaByteLimits = {
  LOGO: 4 * 1024 * 1024,
  GALLERY: 320 * 1024,
} as const;

export type BusinessMediaKind = keyof typeof businessMediaByteLimits;
