import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, LayoutChangeEvent, Modal, PanResponder, Platform, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, View, ViewStyle, useWindowDimensions } from 'react-native';
import { layout, radius, shadows, spacing, typography } from '../theme/tokens';
import { useInsets } from '../theme/insets';
import { useTheme } from '../theme/theme';
import { Icon, IconName } from './Icon';
import { PressableScale } from './motion';
import { IconButton, T } from './Base';
import { useReduceMotion } from '../hooks/useReduceMotion';

/** Compact segmented tabs (All / Notes / Timers ...). */
export function SegmentedControl<K extends string>({ items, value, onChange, style }: { items: { k: K; label: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.md, padding: 4, borderWidth: 1, borderColor: colors.border }, style]}>
      {items.map((i) => {
        const on = i.k === value;
        return (
          <Pressable key={i.k} accessibilityRole="tab" accessibilityLabel={i.label} aria-selected={on} accessibilityState={{ selected: on }} onPress={() => onChange(i.k)} style={{ flex: 1, minHeight: layout.minTouch, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, backgroundColor: on ? colors.primary : 'transparent' }}>
            <Text style={{ color: on ? colors.onPrimary : colors.textMuted, fontWeight: '600', fontSize: 14, textAlign: 'center' }}>{i.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Scrollable single-select chips (categories, day pickers, presets). */
export function ChipRow<K extends string | number>({ items, value, onChange, wrap, isOn }: { items: { k: K; label: string }[]; value: K | null; onChange: (k: K) => void; wrap?: boolean; isOn?: (k: K) => boolean }) {
  const { colors } = useTheme();
  const chips = items.map((i) => {
    const on = isOn ? isOn(i.k) : i.k === value;
    return (
      <Pressable key={String(i.k)} accessibilityRole="button" accessibilityLabel={i.label} accessibilityState={{ selected: on }} onPress={() => onChange(i.k)}
        style={{ minHeight: layout.minTouch, paddingHorizontal: 14, borderRadius: radius.sm, justifyContent: 'center', backgroundColor: on ? colors.primary : colors.elevated, borderWidth: 1, borderColor: on ? colors.primary : colors.border, marginRight: wrap ? 0 : spacing.sm }}>
        <Text style={{ color: on ? colors.onPrimary : colors.text, fontWeight: '600', fontSize: 14 }}>{i.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xs }}>{chips}</View>;
  return <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: spacing.xs }}>{chips}</ScrollView>;
}

export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.sm, paddingHorizontal: spacing.xs }}>
      <T.Title>{children}</T.Title>{right}
    </View>
  );
}

/** One row of a list of settings: icon tile, title, description and a chevron (or custom trailing node). */
export function SettingRow({ icon, title, description, onPress, trailing, tone, first, last, chevron }: { icon: IconName; title: string; description?: string; onPress?: () => void; trailing?: React.ReactNode; chevron?: boolean; tone?: 'primary' | 'accent' | 'success'; first?: boolean; last?: boolean }) {
  const { colors } = useTheme();
  const c = tone === 'accent' ? colors.accent : tone === 'success' ? colors.success : colors.primary;
  const main = <>
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={c} /></View>
    <View style={{ flex: 1, minWidth: 0 }}><T.Strong>{title}</T.Strong>{!!description && <T.Caption>{description}</T.Caption>}</View>
    {onPress && (chevron ?? !trailing) ? <Icon name="right" size={18} color={colors.textMuted} /> : null}
  </>;
  const mainStyle: ViewStyle = { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 64, paddingVertical: spacing.md, paddingLeft: spacing.md, paddingRight: trailing ? spacing.xs : spacing.md };
  const shape: ViewStyle = { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderTopLeftRadius: first === false ? radius.sm : radius.lg, borderTopRightRadius: first === false ? radius.sm : radius.lg, borderBottomLeftRadius: last === false ? radius.sm : radius.lg, borderBottomRightRadius: last === false ? radius.sm : radius.lg, marginBottom: spacing.sm };
  return <View style={shape}>
    {onPress ? <PressableScale accessibilityRole="button" accessibilityLabel={description ? title + ", " + description : title} onPress={onPress} scaleTo={0.99} style={mainStyle}>{main}</PressableScale> : <View style={mainStyle}>{main}</View>}
    {trailing && <View style={{ maxWidth: '36%', marginRight: spacing.md, flexShrink: 1 }}>{trailing}</View>}
  </View>;

}

/** − / value / + with an optional slider in between (used for size, position, goals). */
export function Slider({ value, min, max, step = 1, onChange, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; label: string }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const ref = useRef({ w: 0, min, max, step, onChange });
  ref.current = { w, min, max, step, onChange };
  const snap = (x: number) => { const r = ref.current; const f = Math.max(0, Math.min(1, x / Math.max(1, r.w))); const raw = r.min + f * (r.max - r.min); return Math.max(r.min, Math.min(r.max, Math.round(raw / r.step) * r.step)); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => ref.current.onChange(snap(e.nativeEvent.locationX)),
    onPanResponderMove: (e) => ref.current.onChange(snap(e.nativeEvent.locationX)),
  })).current;
  const f = max > min ? (value - min) / (max - min) : 0;
  const bump = (d: number) => onChange(Math.max(min, Math.min(max, value + d * step)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 }}>
      <IconButton icon="minus" label={`Decrease ${label}`} onPress={() => bump(-1)} size={36} />
      <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => bump(e.nativeEvent.actionName === 'increment' ? 1 : -1)} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ flex: 1, height: layout.minTouch, justifyContent: 'center' }}>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border }}><View style={{ height: 6, borderRadius: 3, width: `${f * 100}%`, backgroundColor: colors.primary }} /></View>
        <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(0, f * w - 11), width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, borderWidth: 3, borderColor: colors.bg }} />
      </View>
      <IconButton icon="plus" label={`Increase ${label}`} onPress={() => bump(1)} size={36} />
    </View>
  );
}

/** Labelled − value + row for settings that are not a continuous range. */
export function StepperRow({ label, value, min, max, step, unit = '', onChange, hint }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void; hint?: string }) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.3;
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  return (
    <View style={{ minHeight: 52, paddingVertical: spacing.xs }}>
      <View style={{ flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'center', gap: spacing.sm }}>
        <T.Body style={{ flex: 1 }}>{label}</T.Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: compact ? 'flex-end' : 'center' }}>
        <IconButton icon="minus" label={`Decrease ${label}`} onPress={() => set(value - step)} size={36} />
        <Text style={[typography.bodyStrong, { color: colors.text, minWidth: 70, textAlign: 'center' }]}>{value}{unit}</Text>
        <IconButton icon="plus" label={`Increase ${label}`} onPress={() => set(value + step)} size={36} />
        </View>
      </View>
      {!!hint && <T.Caption>{hint}</T.Caption>}
    </View>
  );
}

export function TextField({ label, style, ...p }: TextInputProps & { label?: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginVertical: spacing.xs }}>
      {!!label && <T.Caption style={{ marginBottom: 6 }}>{label}</T.Caption>}
      <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={colors.textMuted} selectionColor={colors.primary}
        style={[{ color: colors.text, backgroundColor: colors.elevated, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? colors.primary : colors.controlBorder, paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: 48, fontSize: 15 }, style]} {...p} onFocus={e => { setFocused(true); p.onFocus?.(e); }} onBlur={e => { setFocused(false); p.onBlur?.(e); }} />
    </View>
  );
}

/** Bottom sheet / dialog on a scrim. Closes on back button and scrim tap. */
export function Sheet({ visible, onClose, title, children, full }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; full?: boolean }) {
  const { colors } = useTheme();
  const { bottom } = useInsets();
  const v = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  useEffect(() => { Animated.timing(v, { toValue: visible ? 1 : 0, duration: reduce ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [visible, v, reduce]);
  return (
    <Modal visible={visible} transparent animationType={reduce ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable accessibilityLabel="Close" style={{ flex: 1 }} onPress={onClose} />
        <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }], backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderColor: colors.border, maxHeight: full ? '92%' : '86%', paddingBottom: spacing.lg + bottom, ...shadows.sheet }} accessibilityViewIsModal>
          <View style={{ alignItems: 'center', paddingTop: spacing.sm }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          {!!title && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingTop: spacing.md }}><T.Title style={{ flex: 1 }}>{title}</T.Title><IconButton icon="close" label="Close" onPress={onClose} size={36} /></View>}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.xl }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
