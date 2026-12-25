import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let reduced = true; // Don't animate before the system preference is known.
const listeners = new Set<() => void>();
let sub: { remove: () => void } | null = null;
let revision = 0;
function publish(value: boolean) {
  if (reduced !== value) {
    reduced = value;
    listeners.forEach(notify => notify());
  }
}
function subscribe(notify: () => void) {
  listeners.add(notify);
  if (!sub) {
    const version = ++revision;
    sub = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { revision++; publish(value); });
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (revision === version) publish(value); }).catch(() => {});
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) { sub?.remove(); sub = null; revision++; }
  };
}
/** One subscription for all the components, not one native listener per button. */
export function useReduceMotion() {
  return useSyncExternalStore(subscribe, () => reduced, () => true);
}
