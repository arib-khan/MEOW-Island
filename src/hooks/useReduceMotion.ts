import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Honours the Android "remove animations" accessibility setting. */
export function useReduceMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setR).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setR);
    return () => sub.remove();
  }, []);
  return r;
}
