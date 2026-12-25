import React, { memo, useEffect, useRef } from 'react';
import { Animated, Easing, Text, TextInput, View } from 'react-native';
import { radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { Icon } from './Icon';
import { PressableScale } from './motion';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { LIMITS } from '../core/coach/prompt';

export const clockTime = (ts: number) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export const dayLabel = (ts: number) => {
  const now = Date.now();
  if (sameDay(ts, now)) return 'Today';
  if (sameDay(ts, now - 86400000)) return 'Yesterday';
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const DayDivider = memo(function DayDivider({ ts }: { ts: number }) {
  const { colors } = useTheme();
  return <Text style={[typography.micro, { color: colors.textMuted, textAlign: 'center', marginVertical: spacing.md }]}>{dayLabel(ts)}</Text>;
});

type BubbleProps = { role: 'user' | 'assistant'; text: string; ts?: number; safety?: boolean };

/** One chat message. Text is selectable (long-press to copy). Memoised so a streaming reply re-renders only its own bubble. */
export const MessageBubble = memo(function MessageBubble({ role, text, ts, safety }: BubbleProps) {
  const { colors } = useTheme();
  const mine = role === 'user';
  return (
    <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', marginVertical: spacing.xs }}>
      <View
        accessible accessibilityLabel={`${mine ? 'You' : 'Meow Coach'}${ts ? ', ' + clockTime(ts) : ''}: ${text}`}
        style={[
          { maxWidth: '86%', paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.lg },
          mine
            ? { backgroundColor: colors.primary, borderBottomRightRadius: radius.sm }
            : { backgroundColor: colors.surface, borderWidth: 1, borderColor: safety ? colors.warning : colors.border, borderBottomLeftRadius: radius.sm },
        ]}>
        {safety && !mine && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <Icon name="warn" size={14} color={colors.warning} />
            <Text style={[typography.micro, { color: colors.warning }]}>IMPORTANT</Text>
          </View>
        )}
        <Text selectable style={[typography.body, { color: mine ? colors.onPrimary : colors.text }]}>{text}</Text>
        {ts ? <Text style={[typography.micro, { marginTop: 4, alignSelf: 'flex-end', color: mine ? colors.onPrimary : colors.textMuted }]}>{clockTime(ts)}</Text> : null}
      </View>
    </View>
  );
});

/** Three pulsing dots in an assistant bubble: shown while the model wakes up or has not produced its first words yet. */
export function TypingIndicator({ label }: { label?: string }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const v = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (reduce) { v.forEach((x) => x.setValue(0.7)); return; }
    const loops = v.map((x, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 160),
      Animated.timing(x, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(x, { toValue: 0.3, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(480 - i * 160),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduce, v]);
  return (
    <View style={{ alignItems: 'flex-start', marginVertical: spacing.xs }}>
      <View accessible accessibilityLabel={label || 'Meow Coach is typing'} accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.lg, paddingVertical: 14, borderRadius: radius.lg, borderBottomLeftRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        {v.map((x, i) => <Animated.View key={i} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, opacity: x }} />)}
        {!!label && <Text style={[typography.caption, { color: colors.textMuted, marginLeft: 6 }]}>{label}</Text>}
      </View>
    </View>
  );
}

/** Message box with a send button that turns into a stop button while a reply is being written. */
export function ChatInput({ value, onChange, onSend, onStop, generating, disabled }: { value: string; onChange: (t: string) => void; onSend: () => void; onStop: () => void; generating: boolean; disabled?: boolean }) {
  const { colors } = useTheme();
  const can = !!value.trim() && !generating && !disabled;
  const near = value.length > LIMITS.maxInputChars - 80;
  return (
    <View style={{ paddingTop: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
        <TextInput
          accessibilityLabel="Message Meow Coach" placeholder="Ask about sleep, activity, habits…" placeholderTextColor={colors.textMuted} selectionColor={colors.primary}
          value={value} onChangeText={onChange} multiline maxLength={LIMITS.maxInputChars} editable={!disabled} blurOnSubmit={false}
          style={{ flex: 1, maxHeight: 120, minHeight: 48, color: colors.text, backgroundColor: colors.elevated, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingTop: 13, paddingBottom: 13, fontSize: 15 }} />
        {generating
          ? <PressableScale accessibilityRole="button" accessibilityLabel="Stop reply" onPress={onStop} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' }}><Icon name="stop" size={18} color={colors.onError} /></PressableScale>
          : <PressableScale accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !can }} disabled={!can} onPress={onSend} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: can ? colors.primary : colors.elevated, borderWidth: can ? 0 : 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" size={20} color={can ? colors.onPrimary : colors.textMuted} /></PressableScale>}
      </View>
      {near && <Text style={[typography.micro, { color: colors.textMuted, textAlign: 'right', marginTop: 4 }]}>{value.length}/{LIMITS.maxInputChars}</Text>}
    </View>
  );
}
