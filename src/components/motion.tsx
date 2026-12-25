import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, PressableProps, StyleProp, View, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';

/**
 * Pressable that gently scales while pressed. Native-driver only, so it costs nothing while idle.
 *
 * It is ONE view: the caller's style (size, flex, margins, background, padding...) and the press animation sit on the same node.
 * It used to be two nested views, an outer Pressable and an inner Animated.View with flexGrow: 1. React Native runs Yoga in a legacy compatibility
 * mode that stretches such a child to all the space it could possibly have, so any button that was not stretched by its parent grew to the height
 * of its row, or of the whole scroll area ("Pairing…", "Cancel pairing", the Grant buttons). One node cannot do that.
 */
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function PressableScale({ children, style, scaleTo = 0.985, disabled, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const reduce = useReduceMotion();
  useEffect(() => { if (reduce) { v.stopAnimation(); v.setValue(1); } }, [reduce, v]);
  const to = (n: number) => { if (!reduce) Animated.timing(v, { toValue: n, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(); };
  const Comp: any = AnimatedPressable;
  return (
    <Comp {...rest} disabled={disabled} style={[{ transform: [{ scale: v }], opacity: disabled ? 0.5 : 1 }, style]}
      onPressIn={(e: any) => { to(scaleTo); rest.onPressIn?.(e); }} onPressOut={(e: any) => { to(1); rest.onPressOut?.(e); }}>
      {children}
    </Comp>
  );
}

/** Screen transitions are already handled by the shell. Avoid staggered child animations. */
export function FadeIn({ children, style }: { children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}
