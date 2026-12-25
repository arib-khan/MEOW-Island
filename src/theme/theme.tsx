import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Appearance, StatusBar, useColorScheme, View } from 'react-native';
import { getSetting, setSetting } from '../core/db';
import { isThemePreference, palettes, resolveTheme, ThemeMode, ThemePreference, toneColors } from './tokens';

const KEY = 'ui.theme';
const noop = (_value: ThemePreference) => {};
const themeValue = (mode: ThemeMode, preference: ThemePreference, setPreference = noop, error = '') => {
  const colors = palettes[mode];
  return { preference, setPreference, error, mode, colors, toneColor: toneColors(colors) };
};
const context = createContext(themeValue('light', 'system'));

/** Provides system-aware startup and failure states without touching the database. */
export function SystemThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const value = useMemo(() => themeValue(resolveTheme('system', system), 'system'), [system]);
  return <context.Provider value={value}>{children}</context.Provider>;
}

/** Only mounted once SQLite is open. App preference is independent from ESP32/overlay configuration. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setValue] = useState<ThemePreference>('system');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    let alive = true;
    getSetting<unknown>(KEY, 'system').then(stored => {
      if (alive && isThemePreference(stored)) setValue(stored);
    }).catch(() => { if (alive) setError('Could not load your theme preference.'); })
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    // Native Alerts follow explicit light/dark selection; follow the device in System mode.
    if (ready) Appearance.setColorScheme(preference === 'system' ? null : preference);
  }, [preference, ready]);
  const setPreference = useCallback((value: ThemePreference) => {
    setValue(value);
    setError('');
    writes.current = writes.current.catch(() => {}).then(() => setSetting(KEY, value))
      .catch(() => setError('Could not save your theme preference. Try again.'));
  }, []);
  const mode = resolveTheme(preference, system);
  const value = useMemo(() => themeValue(mode, preference, setPreference, error), [mode, preference, setPreference, error]);
  if (!ready) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: value.colors.bg }}><StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={value.colors.bg} /><ActivityIndicator color={value.colors.primary} accessibilityLabel="Loading preferences" /></View>;
  return <context.Provider value={value}>{children}</context.Provider>;
}

/** One system subscription per provider, stable shared palette for all components. */
export function useTheme() { return useContext(context); }

export function useLegacyColors() {
  const { colors: c } = useTheme();
  return useMemo(() => ({ bg: c.bg, card: c.surface, card2: c.elevated, text: c.text, sub: c.textMuted, accent: c.primary,
    accent2: c.accent, onAccent: c.onPrimary, ok: c.success, bad: c.error, warn: c.warning, line: c.border }), [c]);
}
