/** Single source of truth for the Meow Island visual language. Never hard-code colours, sizes or radii in screens. */
export const colors = {
  bg: '#0B0912',
  surface: '#171322',
  elevated: '#201A30',
  primary: '#B69AFF',
  secondary: '#9165EA',
  accent: '#FF6485',
  success: '#45D995',
  warning: '#FFB86B',
  text: '#F5F0FF',
  textMuted: '#A69CB8',
  border: '#332A47',
  error: '#FF6078',
  onPrimary: '#1A1128',
  scrim: 'rgba(5,3,10,0.72)',
  // tinted fills (derived from the palette, used for badges / selected rows)
  primarySoft: 'rgba(182,154,255,0.14)',
  successSoft: 'rgba(69,217,149,0.14)',
  accentSoft: 'rgba(255,100,133,0.14)',
  errorSoft: 'rgba(255,96,120,0.14)',
  mutedSoft: 'rgba(166,156,184,0.14)',
} as const;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, huge: 40 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800' as const },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' as const },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '500' as const },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '700' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const },
} as const;

export const shadows = {
  card: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  glow: { shadowColor: colors.secondary, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
} as const;

export const layout = { navHeight: 64, headerGutter: 20, minTouch: 44 } as const;

/** Connection states of the ESP32 display and the colour each one uses. */
export type Tone = 'success' | 'primary' | 'accent' | 'muted' | 'error' | 'warning';
export const toneColor: Record<Tone, { fg: string; bg: string }> = {
  success: { fg: colors.success, bg: colors.successSoft },
  primary: { fg: colors.primary, bg: colors.primarySoft },
  accent: { fg: colors.accent, bg: colors.accentSoft },
  muted: { fg: colors.textMuted, bg: colors.mutedSoft },
  error: { fg: colors.error, bg: colors.errorSoft },
  warning: { fg: colors.warning, bg: 'rgba(255,184,107,0.14)' },
};
