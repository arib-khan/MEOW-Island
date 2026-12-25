import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ActivityPoint, chartScale } from '../core/activitySeries';
import { spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { T } from './Base';

type Props = { points: ActivityPoint[]; unit: string; format: (value: number) => string; partialLabel?: string; floor?: number };
/** A selectable, scrollable chart with a real zero baseline. No data is shown as a dash. */
export function ActivityChart({ points, unit, format, partialLabel = 'Partial recording', floor = 1 }: Props) {
  const { colors } = useTheme();
  const scroller = useRef<ScrollView>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const max = chartScale(points.map(p => p.value), floor);
  const selectedPoint = points.find(p => p.key === selected) ?? points[points.length - 1];
  const plotHeight = 112;
  const axisWidth = 52;
  const cellWidth = Math.max(44, Math.floor((width - axisWidth) / Math.max(1, points.length)));
  if (!points.length) return <T.Caption>No recordings available.</T.Caption>;
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ marginTop: spacing.md }}>
      <View accessibilityLiveRegion="polite" style={{ marginBottom: spacing.md }}>
        <T.Caption>{selectedPoint.label}{selectedPoint.today ? ' · Today' : ''}</T.Caption>
        <T.Title>{selectedPoint.value === null ? 'No data' : `${format(selectedPoint.value)} ${unit}`}</T.Title>
        {selectedPoint.partial && <T.Caption style={{ color: colors.warning }}>{partialLabel}</T.Caption>}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: axisWidth, height: plotHeight, justifyContent: 'space-between', paddingRight: spacing.xs }}>
          {[max, max / 2, 0].map((n, i) => <Text key={i} numberOfLines={1} style={[typography.micro, { color: colors.textMuted }]}>{format(n)}</Text>)}
        </View>
        <ScrollView key={points.length} ref={scroller} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })} horizontal showsHorizontalScrollIndicator={points.length > 7} contentContainerStyle={{ minWidth: '100%' }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row' }}>
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: plotHeight, justifyContent: 'space-between' }}>
              {[0, 1, 2].map(i => <View key={i} style={{ height: 1, backgroundColor: colors.border }} />)}
            </View>
            {points.map((p) => {
              const active = selectedPoint.key === p.key;
              const barHeight = p.value === null ? 0 : Math.max(2, (p.value / max) * (plotHeight - 1));
              return <Pressable key={p.key} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${p.label}: ${p.value === null ? 'no data' : format(p.value) + ' ' + unit}${p.partial ? ', ' + partialLabel : ''}`} onPress={() => setSelected(p.key)} style={{ width: cellWidth, paddingHorizontal: spacing.xs, backgroundColor: active ? colors.primarySoft : 'transparent', borderRadius: 4 }}>
                <View style={{ height: plotHeight, justifyContent: 'flex-end', alignItems: 'center' }}>
                  {p.value === null ? <View style={{ width: 14, height: 1, backgroundColor: colors.textMuted, marginBottom: 2 }} /> : <View style={{ width: Math.min(24, cellWidth - 12), height: barHeight, backgroundColor: p.partial ? colors.chartMedium : colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />}
                </View>
                <Text style={[typography.micro, { color: active ? colors.primary : colors.textMuted, textAlign: 'center', marginTop: spacing.xs }]}>{points.length > 10 ? p.key.slice(-2) : p.label}</Text>
              </Pressable>;
            })}
          </View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md }}>
        <T.Caption>Solid: recorded</T.Caption><T.Caption>Muted: {partialLabel.toLowerCase()}</T.Caption><T.Caption>Dash: no data</T.Caption>
      </View>
    </View>
  );
}
