import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Ellipse } from 'react-native-svg';
import { colors } from '../theme/tokens';
import { useReduceMotion } from '../hooks/useReduceMotion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** Circular progress ring. Animates once to the value; `children` sit in the middle. */
export function StepProgressRing({ value, size = 220, stroke = 16, children }: { value: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const anim = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  useEffect(() => { const a = Animated.timing(anim, { toValue: v, duration: reduce ? 0 : 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [v, anim, reduce]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs><LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colors.primary} /><Stop offset="1" stopColor={colors.secondary} /></LinearGradient></Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.elevated} strokeWidth={stroke} fill="none" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c} ${c}`}
          strokeDashoffset={anim.interpolate({ inputRange: [0, 1], outputRange: [c, 0] }) as any} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

/** The Meow Island cat, drawn as vector shapes (no image assets). `sleeping` closes the eyes; `headphones` adds a headset. */
export function CatMascot({ size = 96, headphones, sleeping }: { size?: number; headphones?: boolean; sleeping?: boolean }) {
  const fur = '#E4D8FF', shade = '#B69AFF', ink = '#2A1B4D';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Meow Island cat">
      <Path d="M18 40 L22 10 L46 28 Z" fill={fur} /><Path d="M82 40 L78 10 L54 28 Z" fill={fur} />
      <Path d="M24 33 L26 18 L38 28 Z" fill={colors.accent} opacity={0.75} /><Path d="M76 33 L74 18 L62 28 Z" fill={colors.accent} opacity={0.75} />
      <Ellipse cx="50" cy="58" rx="36" ry="32" fill={fur} />
      <Ellipse cx="50" cy="72" rx="36" ry="18" fill={shade} opacity={0.18} />
      {sleeping ? (<><Path d="M31 56 Q37 61 43 56" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" /><Path d="M57 56 Q63 61 69 56" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" /></>)
        : (<><Path d="M31 58 Q37 50 43 58" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" /><Path d="M57 58 Q63 50 69 58" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round" /></>)}
      <Ellipse cx="29" cy="66" rx="6" ry="4" fill={colors.accent} opacity={0.45} /><Ellipse cx="71" cy="66" rx="6" ry="4" fill={colors.accent} opacity={0.45} />
      <Path d="M46.5 64 L53.5 64 L50 68 Z" fill={colors.accent} />
      <Path d="M50 68 Q50 73 45 73 M50 68 Q50 73 55 73" stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {headphones && (<><Path d="M16 56 Q16 14 50 14 Q84 14 84 56" stroke={colors.secondary} strokeWidth="6" fill="none" strokeLinecap="round" /><Rect x="9" y="48" width="14" height="22" rx="7" fill={colors.primary} /><Rect x="77" y="48" width="14" height="22" rx="7" fill={colors.primary} /></>)}
    </Svg>
  );
}

/** Tiny equaliser bars; animate only while `playing`. */
export function Equalizer({ playing, bars = 9, height = 18, color = colors.primary }: { playing: boolean; bars?: number; height?: number; color?: string }) {
  const reduce = useReduceMotion();
  const vals = useRef(Array.from({ length: bars }, () => new Animated.Value(0.35))).current;
  const [, force] = useState(0);
  useEffect(() => {
    if (!playing || reduce) { vals.forEach((v, i) => v.setValue(0.3 + ((i * 37) % 5) * 0.12)); force((n) => n + 1); return; }
    const loops = vals.map((v, i) => Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 380 + i * 55, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.25, duration: 380 + i * 40, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());   // stops all animation work as soon as playback stops or the view unmounts
  }, [playing, reduce, vals]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height, gap: 3 }}>
      {vals.map((v, i) => <Animated.View key={i} style={{ width: 3, height, borderRadius: 2, backgroundColor: color, opacity: 0.9, transform: [{ scaleY: v }] }} />)}
    </View>
  );
}
