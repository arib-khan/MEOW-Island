import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { buildGrid, DayRec, dayStatus, fmt } from '../../core/health';
import { GlassCard, LoadingState, SecondaryButton, T } from '../../components';
import type { Snapshot } from '../../health';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STATUS_TEXT = { complete: 'Goal reached', missed: 'Below goal', unknown: 'Incomplete data (tracking was not running all day)', nodata: 'No data recorded' };

/** Contribution heatmap of goal history (5 or 12 weeks). Tap a day for its steps. */
export function Heatmap({ snap }: { snap: Snapshot | null }) {
  const { colors } = useTheme();
  const LEVEL_BG: Record<number, string> = { 0: colors.bg, 1: colors.bg, 2: colors.chartLow, 3: colors.chartMedium, 4: colors.primary };
  const [weeks, setWeeks] = useState(5);
  const [picked, setPicked] = useState<{ key: string; rec?: DayRec } | null>(null);
  const cell = 44, gap = 0;
  const grid = snap ? buildGrid(new Date(), snap.days, weeks) : null;
  return (
    <GlassCard>
      <T.Title style={{ marginBottom: spacing.sm }}>Goal history</T.Title>
      {!snap || !grid ? <LoadingState /> : (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={weeks > 5} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ marginRight: 6 }}>{DAYS.map((d, i) => <View key={d} style={{ height: cell, marginBottom: gap, justifyContent: 'center' }}><Text style={{ color: colors.textMuted, fontSize: 10 }}>{i % 2 === 0 ? d[0] : ''}</Text></View>)}</View>
            {grid.map((col, ci) => (
              <View key={ci} style={{ marginRight: gap }}>
                {col.map((c) => (
                  <Pressable key={c.key} disabled={c.future} accessibilityRole="button" accessibilityState={{ selected: picked?.key === c.key, disabled: c.future }} accessibilityLabel={`${c.key}: ${c.rec ? fmt(c.rec.s) + ' steps' : 'no data'}`} onPress={() => setPicked({ key: c.key, rec: c.rec })}
                    style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}><View pointerEvents="none" style={{ width: 32, height: 32, borderRadius: 5, backgroundColor: c.future ? 'transparent' : LEVEL_BG[c.level], borderWidth: c.future ? 0 : c.level === 4 ? 2 : 1, borderStyle: c.level <= 1 ? 'dashed' : 'solid', borderColor: c.level === 4 ? colors.primary : c.level === 1 ? colors.accent : colors.border, opacity: picked?.key === c.key ? 0.65 : 1 }} /></Pressable>
                ))}
              </View>
            ))}
          </View>
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: spacing.sm }}>
            {([[0, 'No data'], [1, 'Incomplete'], [2, '< 50%'], [3, '50–99%'], [4, 'Goal']] as [number, string][]).map(([l, t]) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: LEVEL_BG[l], borderWidth: 1, borderStyle: l <= 1 ? 'dashed' : 'solid', borderColor: l === 1 ? colors.accent : l === 4 ? colors.primary : colors.border }} /><T.Caption>{t}</T.Caption></View>
            ))}
          </View>
          <T.Body style={{ marginTop: spacing.md, minHeight: 40 }}>
            {picked ? `${picked.key} · ${picked.rec ? fmt(picked.rec.s) + ' / ' + fmt(picked.rec.g) + ' steps' : 'no steps recorded'} · ${STATUS_TEXT[dayStatus(picked.rec)]}` : 'Tap a day to see its steps.'}
          </T.Body>
          <View style={{ alignSelf: 'flex-start' }}><SecondaryButton small title={weeks > 5 ? 'Show 5 weeks' : 'Show 12 weeks'} onPress={() => setWeeks(weeks > 5 ? 5 : 12)} /></View>
          <T.Caption style={{ marginTop: spacing.sm }}>Days are your phone’s local calendar days. A day with incomplete tracking is never counted as a missed goal.</T.Caption>
        </View>
      )}
    </GlassCard>
  );
}
