import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';

// Style keys that position the element inside its parent. They must sit on the OUTER Pressable, otherwise `flex: 1`, `width`, absolute offsets etc. are ignored.
const OUTER = ['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth', 'position', 'top', 'bottom', 'left', 'right', 'zIndex',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'marginStart', 'marginEnd'];
function splitStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, any>;
  const outer: Record<string, any> = {}, inner: Record<string, any> = {};
  for (const k of Object.keys(flat)) (OUTER.includes(k) ? outer : inner)[k] = flat[k];
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

/** Pressable that gently scales while pressed. Native-driver only, so it costs nothing while idle. */
export function PressableScale({ children, style, scaleTo = 0.97, disabled, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const reduce = useReduceMotion();
  const to = (n: number) => { if (!reduce) Animated.timing(v, { toValue: n, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); };
  const { outer, inner } = splitStyle(style);
  return (
    <Pressable {...rest} disabled={disabled} style={outer} onPressIn={(e) => { to(scaleTo); rest.onPressIn?.(e); }} onPressOut={(e) => { to(1); rest.onPressOut?.(e); }}>
      <Animated.View style={[{ flexGrow: 1, transform: [{ scale: v }], opacity: disabled ? 0.5 : 1 }, inner]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Fades and lifts its child in once on mount. `index` staggers siblings a little. */
export function FadeIn({ children, index = 0, style }: { children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) { v.setValue(1); return; }
    const a = Animated.timing(v, { toValue: 1, duration: 320, delay: Math.min(index, 8) * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, index, reduce]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }, style]}>{children}</Animated.View>;
}
