import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

/** Top-level destinations. Everything else is a pushed sub-route like "settings/overlay" and shows a back arrow. */
export const TABS = ['home', 'reminders', 'screentime', 'health', 'device'] as const;
export const ROOTS = [...TABS, 'wellbeing', 'settings'] as const;
export type Tab = (typeof TABS)[number];

type Nav = { route: string; go: (r: string) => void; back: () => void; canBack: boolean; activeTab: Tab | null };
const Ctx = createContext<Nav>({ route: 'home', go: () => {}, back: () => {}, canBack: false, activeTab: 'home' });
export const useNav = () => useContext(Ctx);

const isRoot = (r: string) => (ROOTS as readonly string[]).includes(r);
export const tabOf = (r: string): Tab | null => { const h = r.split('/')[0]; return (TABS as readonly string[]).includes(h) ? (h as Tab) : null; };

/** Minimal route stack. Root routes replace the stack, sub-routes push. The Android back button pops, then returns to Home, then exits. */
export function NavProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = useState<string[]>(['home']);
  const ref = useRef(stack); ref.current = stack;
  const go = useCallback((r: string) => setStack((s) => (s[s.length - 1] === r ? s : isRoot(r) ? [r] : [...s, r])), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = ref.current;
      if (s.length > 1) { setStack(s.slice(0, -1)); return true; }
      if (s[0] !== 'home') { setStack(['home']); return true; }
      return false;
    });
    return () => sub.remove();
  }, []);
  const route = stack[stack.length - 1];
  const value = useMemo(() => ({ route, go, back, canBack: stack.length > 1, activeTab: tabOf(route) }), [route, go, back, stack.length]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
