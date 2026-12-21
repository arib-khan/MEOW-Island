import { useEffect, useState } from 'react';
import { AppState, Dimensions, StatusBar } from 'react-native';
import { insetsBottom } from '../native';

/**
 * The app draws under a translucent status bar (the original shell padded by StatusBar.currentHeight), so that behaviour is kept in ONE place.
 * The bottom value is the part of the system navigation bar the content really extends under (see InsetsModule.kt): Android 15 draws apps edge to edge,
 * which used to put the bottom tab bar under the gesture pill / 3-button bar. It is measured natively, shared by every user of this hook, and
 * re-measured when the app returns to the foreground, the window changes size (rotation, split screen) and shortly after start (the first layout).
 * If react-native-safe-area-context is ever added, only this file needs to change.
 */
let bottomInset = 0;
const listeners = new Set<(v: number) => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

export async function measureInsets() {
  const v = Math.round(await insetsBottom());
  if (v !== bottomInset) { bottomInset = v; listeners.forEach((l) => l(v)); }
}
/** Measures now and again a moment later, because the first measurement can precede the final layout. */
export function remeasureInsets() { measureInsets(); if (timer) clearTimeout(timer); timer = setTimeout(measureInsets, 400); }

export function useInsets() {
  const [bottom, setBottom] = useState(bottomInset);
  useEffect(() => {
    listeners.add(setBottom);
    setBottom(bottomInset);
    remeasureInsets();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') remeasureInsets(); });
    const dim = Dimensions.addEventListener('change', () => remeasureInsets());
    return () => { listeners.delete(setBottom); app.remove(); dim.remove(); };
  }, []);
  return { top: StatusBar.currentHeight ?? 24, bottom };
}
