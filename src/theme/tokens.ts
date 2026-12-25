/** Semantic colours shared by every app surface. Island/widget colours are independently user-configurable. */
const light = {
  bg: '#F6F5F8', surface: '#FFFFFF', elevated: '#EEEDF3',
  primary: '#6542B5', secondary: '#7958C0', accent: '#AB4160',
  success: '#246C50', warning: '#82510B', error: '#AB3145',
  text: '#24212E', textMuted: '#635E70', border: '#D9D5E0', controlBorder: '#81788D',
  onPrimary: '#FFFFFF', onError: '#FFFFFF', scrim: 'rgba(19,16,28,0.55)',
  primarySoft: '#EDE7FB', successSoft: '#E3F3EB', accentSoft: '#F9E7ED',
  errorSoft: '#FDECEF', mutedSoft: '#EEEDF1', warningSoft: '#FBF0DA',
  chartLow: '#D8C9F3', chartMedium: '#9573DC', white: '#FFFFFF',
};
export type Palette = typeof light;
const dark: Palette = {
  bg: '#121119', surface: '#1B1923', elevated: '#252330',
  primary: '#BEA7FF', secondary: '#9E82E9', accent: '#F39BB1',
  success: '#79D6AD', warning: '#F4C37B', error: '#FF9AA8',
  text: '#F4F1FA', textMuted: '#B4AEBF', border: '#3A3547', controlBorder: '#817990',
  onPrimary: '#25163F', onError: '#3C111C', scrim: 'rgba(0,0,0,0.65)',
  primarySoft: '#302742', successSoft: '#21382E', accentSoft: '#3C2936',
  errorSoft: '#402830', mutedSoft: '#2C2935', warningSoft: '#3C3020',
  chartLow: '#3D3158', chartMedium: '#8465C8', white: '#FFFFFF',
};
export const palettes = { light, dark } as const;
export type ThemeMode = keyof typeof palettes;
export type ThemePreference = ThemeMode | 'system';
export function resolveTheme(preference: ThemePreference, system: string | null | undefined): ThemeMode {
  return preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
}
export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 40 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const typography = {
  display: { fontSize: 36, lineHeight: 44, fontWeight: '700' as const },
  title: { fontSize: 25, lineHeight: 32, fontWeight: '700' as const },
  heading: { fontSize: 18, lineHeight: 25, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  caption: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  micro: { fontSize: 12, lineHeight: 17, fontWeight: '600' as const },
} as const;
export const shadows = {
  card: { shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 }, elevation: 0 },
  sheet: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 },
} as const;
export const layout = { navHeight: 64, headerGutter: 16, minTouch: 44, comfortableTouch: 48, maxContentWidth: 640 } as const;
export type Tone = 'success' | 'primary' | 'accent' | 'muted' | 'error' | 'warning';
export const toneColors = (c: Palette): Record<Tone, { fg: string; bg: string }> => ({
  success: { fg: c.success, bg: c.successSoft }, primary: { fg: c.primary, bg: c.primarySoft },
  accent: { fg: c.accent, bg: c.accentSoft }, muted: { fg: c.textMuted, bg: c.mutedSoft },
  error: { fg: c.error, bg: c.errorSoft }, warning: { fg: c.warning, bg: c.warningSoft },
});
