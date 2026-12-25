import React from 'react';
import { View } from 'react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { Checkbox, GlassCard, IconButton, StatusBadge, T } from './Base';
import { Icon, IconName } from './Icon';
import { PressableScale } from './motion';

export const fmtWhen = (t: number) => new Date(t).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** One reminder or timer. The checkbox completes it; edit is a tap on the card; delete is the trash button. */
export function ReminderCard({ title, when, repeat, icon = 'note', done, urgent, onToggle, onEdit, onDelete, trailing }: {
  title: string; when: string; repeat?: string; icon?: IconName; done?: boolean; urgent?: boolean; onToggle?: () => void; onEdit?: () => void; onDelete?: () => void; trailing?: React.ReactNode;
}) {
  const { colors } = useTheme();
  // The edit target is only the text area; delete and the checkbox are siblings, never nested inside another button.
  const info = (
    <>
      <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: urgent ? colors.accentSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={urgent ? colors.accent : colors.primary} /></View>
      <View style={{ flex: 1 }}>
        <T.Strong numberOfLines={2} style={done ? { textDecorationLine: 'line-through', color: colors.textMuted } : undefined}>{title}</T.Strong>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm }}><T.Caption>{when}</T.Caption>{!!repeat && repeat !== 'none' && <StatusBadge tone="primary" dot={false} label={repeat === 'daily' ? 'Daily' : 'Weekly'} />}</View>
      </View>
    </>
  );
  return (
    <GlassCard style={{ padding: 0, marginBottom: spacing.sm, opacity: done ? 0.7 : 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, minHeight: 68 }}>
        {onEdit
          ? <PressableScale accessibilityRole="button" accessibilityLabel={`Edit ${title}, ${when}`} onPress={onEdit} scaleTo={0.99} style={{ flex: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>{info}</View></PressableScale>
          : <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>{info}</View>}
        {trailing}
        {onDelete && <IconButton icon="trash" label={`Delete ${title}`} onPress={onDelete} size={36} color={colors.textMuted} />}
        {onToggle && <PressableScale accessibilityRole="checkbox" accessibilityLabel={done ? 'Completed' : `Mark ${title} done`} accessibilityState={{ checked: !!done }} disabled={done} onPress={onToggle} hitSlop={10}><Checkbox checked={!!done} /></PressableScale>}
      </View>
    </GlassCard>
  );
}
