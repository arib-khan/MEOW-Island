import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { layout, radius, shadows, spacing, Tone, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { Icon, IconName } from './Icon';
import { PressableScale } from './motion';
import { uiHaptic } from '../native';
import { useReduceMotion } from '../hooks/useReduceMotion';

type Kids = { children?: React.ReactNode };

export const T = {
  Title: ({ children, style }: Kids & { style?: StyleProp<TextStyle> }) => { const { colors } = useTheme();  return <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }, style]}>{children}</Text>; },
  Body: ({ children, style, numberOfLines }: Kids & { style?: StyleProp<TextStyle>; numberOfLines?: number }) => { const { colors } = useTheme();  return <Text numberOfLines={numberOfLines} style={[typography.body, { color: colors.text }, style]}>{children}</Text>; },
  Strong: ({ children, style, numberOfLines }: Kids & { style?: StyleProp<TextStyle>; numberOfLines?: number }) => { const { colors } = useTheme();  return <Text numberOfLines={numberOfLines} style={[typography.bodyStrong, { color: colors.text }, style]}>{children}</Text>; },
  Caption: ({ children, style, numberOfLines }: Kids & { style?: StyleProp<TextStyle>; numberOfLines?: number }) => { const { colors } = useTheme();  return <Text numberOfLines={numberOfLines} style={[typography.caption, { color: colors.textMuted }, style]}>{children}</Text>; },
};

export function SurfaceCard({ children, style, elevated, tone }: Kids & { style?: StyleProp<ViewStyle>; elevated?: boolean; tone?: Tone }) {
  const { colors, toneColor } = useTheme();
  return (
    <View style={[{ backgroundColor: elevated ? colors.elevated : colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, borderWidth: 1, borderColor: tone ? toneColor[tone].fg : colors.border }, shadows.card, style]}>
      {children}
    </View>
  );
}

/** Kept for existing imports; the actual surface is solid, never glass. */
export const GlassCard = SurfaceCard;

/** Small buttons look 38 high but must still be easy to hit: the touch area grows to the app's 44 minimum without changing how they look. */
const SMALL_HIT = { top: 3, bottom: 3, left: 4, right: 4 } as const;

type BtnProps = { title: string; onPress: () => void; icon?: IconName; disabled?: boolean; busy?: boolean; small?: boolean; style?: StyleProp<ViewStyle> };
function ButtonBase({ title, onPress, icon, disabled, busy, small, style, bg, fg, border }: BtnProps & { bg: string; fg: string; border?: string }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }} disabled={disabled || busy} onPress={onPress} hitSlop={small ? SMALL_HIT : undefined}
      style={[{ minHeight: small ? 38 : 48, borderRadius: radius.md, paddingHorizontal: small ? spacing.md : spacing.lg, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }, style]}>
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '600', fontSize: small ? 13 : 15, textAlign: 'center', flexShrink: 1 }}>{title}</Text>
    </PressableScale>
  );
}
export const PrimaryButton = (p: BtnProps) => { const { colors } = useTheme();  return <ButtonBase {...p} bg={colors.primary} fg={colors.onPrimary} />; };
export const SecondaryButton = (p: BtnProps) => { const { colors } = useTheme();  return <ButtonBase {...p} bg={colors.elevated} fg={colors.primary} border={colors.border} />; };
export const DangerButton = (p: BtnProps) => { const { colors } = useTheme();  return <ButtonBase {...p} bg={colors.error} fg={colors.onError} />; };
export const GhostDangerButton = (p: BtnProps) => { const { colors } = useTheme();  return <ButtonBase {...p} bg={colors.errorSoft} fg={colors.error} border={colors.error} />; };

export function IconButton({ icon, label, onPress, size = layout.comfortableTouch, color, bg, disabled }: { icon: IconName; label: string; onPress: () => void; size?: number; color?: string; bg?: string; disabled?: boolean }) {
  const { colors } = useTheme(); color = color ?? colors.text; bg = bg ?? colors.elevated;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={Math.max(0, (layout.minTouch - size) / 2)} accessibilityState={{ disabled: !!disabled }}
      style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: bg === "transparent" ? 0 : 1, borderColor: colors.border }}>
      <Icon name={icon} size={Math.round(size * 0.46)} color={color} />
    </PressableScale>
  );
}

export function StatusBadge({ tone = 'muted', label, dot = true }: { tone?: Tone; label: string; dot?: boolean }) {
  const { toneColor } = useTheme();
  const c = toneColor[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, flexShrink: 1, borderRadius: radius.sm, backgroundColor: c.bg, alignSelf: 'flex-start' }}>
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.fg }} />}
      <Text style={{ color: c.fg, fontSize: 12, flexShrink: 1, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Checkbox({ checked, disabled, size = 24 }: { checked: boolean; disabled?: boolean; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: 8, borderWidth: 2, borderColor: checked ? colors.primary : colors.controlBorder, backgroundColor: checked ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      {checked && <Icon name="check" size={size * 0.64} color={colors.onPrimary} strokeWidth={3} />}
    </View>
  );
}

/** Animated switch (native-driver thumb, JS colour). */
export function Switch({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  const reduce = useReduceMotion();
  useEffect(() => { Animated.timing(v, { toValue: value ? 1 : 0, duration: reduce ? 0 : 180, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [value, v, reduce]);
  return (
    <PressableScale accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled: !!disabled }} disabled={disabled} scaleTo={0.94} onPress={() => { uiHaptic(); onChange(!value); }} hitSlop={8}>
      <Animated.View style={{ width: 48, height: 28, borderRadius: 14, justifyContent: 'center', backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [colors.controlBorder, colors.primary] }) }}>
        <Animated.View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white, marginLeft: v.interpolate({ inputRange: [0, 1], outputRange: [3, 23] }) }} />
      </Animated.View>
    </PressableScale>
  );
}

/** Title + hint + switch. Used for every on/off setting. */
export function FeatureToggle({ label, hint, value, onChange, disabled, icon }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingVertical: spacing.xs, gap: spacing.md }}>
      {icon && <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={colors.primary} /></View>}
      <View style={{ flex: 1 }}>{label ? <T.Strong>{label}</T.Strong> : null}{!!hint && <T.Caption>{hint}</T.Caption>}</View>
      <Switch label={label || 'Toggle'} value={value} onChange={onChange} disabled={disabled} />
    </View>
  );
}

/** Horizontal progress bar. Width animates; `tone` shifts to red when over a limit. */
export function UsageProgressBar({ value, max = 1, tone = 'primary', height = 8 }: { value: number; max?: number; tone?: Tone; height?: number }) {
  const { colors, toneColor } = useTheme();
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const v = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  useEffect(() => { Animated.timing(v, { toValue: pct, duration: reduce ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [pct, v, reduce]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }} style={{ height, borderRadius: height / 2, backgroundColor: colors.border, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height / 2, backgroundColor: toneColor[tone].fg, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon: IconName; title: string; hint?: string; action?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.lg }}>
      <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}><Icon name={icon} size={24} color={colors.primary} /></View>
      <T.Strong style={{ textAlign: 'center' }}>{title}</T.Strong>
      {!!hint && <T.Caption style={{ textAlign: 'center', marginTop: spacing.xs }}>{hint}</T.Caption>}
      {action && <View style={{ marginTop: spacing.lg }}>{action}</View>}
    </View>
  );
}
export const LoadingState = ({ label }: { label?: string }) => { const { colors } = useTheme();  return (
  <View accessibilityRole="progressbar" style={{ alignItems: 'center', padding: spacing.xxl }}><ActivityIndicator color={colors.primary} />{!!label && <T.Caption style={{ marginTop: spacing.sm }}>{label}</T.Caption>}</View>
); };
export const ErrorState = ({ text, action }: { text: string; action?: React.ReactNode }) => { const { colors } = useTheme();  return (
  <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.errorSoft, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.error, flexDirection: 'row', gap: spacing.sm }}>
    <Icon name="warn" size={18} color={colors.error} />
    <View style={{ flex: 1 }}><Text selectable style={[typography.caption, { color: colors.error }]}>{text}</Text>{action && <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}>{action}</View>}</View>
  </View>
); };

/** Static skeleton: respects reduced motion and uses no animation or timer. */
export function Skeleton({ width = '100%', height = 16 }: { width?: ViewStyle['width']; height?: number }) {
  const { colors } = useTheme();
  return <View importantForAccessibility="no" accessible={false} style={{ width, height, backgroundColor: colors.elevated, borderRadius: radius.sm }} />;
}
