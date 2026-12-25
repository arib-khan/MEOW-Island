import React from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { useWellbeing } from '../../wellbeing';
import { DEFAULT_TIERS, Tier } from '../../core/wellbeing';
import { ChipRow, FeatureToggle, GlassCard, SecondaryButton, StepperRow, T, TextField } from '../../components';
import { useWbActions, WbPage } from './shared';

export default function Counter() {
  const { colors } = useTheme();
  const { shorts, setShorts } = useWellbeing();
  const a = useWbActions();
  const c = shorts.counter;
  const setC = (p: Partial<typeof c>) => setShorts({ ...shorts, counter: { ...c, ...p } });
  const setTier = (i: number, p: Partial<Tier>) => setC({ tiers: c.tiers.map((t, j) => (j === i ? { ...t, ...p } : t)) });
  return (
    <WbPage title="Reels & Shorts counter" subtitle="Count short videos as you watch">
      <GlassCard>
        <FeatureToggle icon="film" label="Show the floating counter" hint="A small pill below the status bar, only while a Reels or Shorts feed is on screen. It never takes touches." value={c.enabled} onChange={(v) => { setC({ enabled: v }); a.needsGuard(v, 'The counter needs the guard to know when a Reels or Shorts feed is open.'); }} />
        {c.enabled && <View>
          <FeatureToggle label="Instagram Reels" value={c.ig} onChange={(v) => setC({ ig: v })} />
          <FeatureToggle label="YouTube Shorts" value={c.yt} onChange={(v) => setC({ yt: v })} />
          <T.Caption style={{ marginTop: spacing.sm }}>The pill shows</T.Caption>
          <ChipRow wrap value={c.mode} onChange={(k) => setC({ mode: k as any })} items={[{ k: 'app', label: 'This app’s count' }, { k: 'total', label: 'Combined total' }]} />
          <T.Caption>Cat message</T.Caption>
          <ChipRow wrap value={c.text} onChange={(k) => setC({ text: k as any })} items={[{ k: 'milestone', label: 'At milestones' }, { k: 'always', label: 'Always' }, { k: 'never', label: 'Never' }]} />
          <StepperRow label="Distance below status bar" value={c.y} min={0} max={400} step={8} unit=" dp" onChange={(v) => setC({ y: v })} />
          <StepperRow label="Horizontal position" value={Math.round(c.fx * 100)} min={0} max={100} step={10} unit=" %" onChange={(v) => setC({ fx: v / 100 })} />
          <StepperRow label="Size" value={Math.round(c.scale * 100)} min={70} max={160} step={10} unit=" %" onChange={(v) => setC({ scale: v / 100 })} />
          <StepperRow label="Opacity" value={Math.round(c.opacity * 100)} min={30} max={100} step={10} unit=" %" onChange={(v) => setC({ opacity: v / 100 })} />
          <FeatureToggle label="Hide in landscape" hint="Keeps full-screen landscape video clear." value={c.hideLandscape} onChange={(v) => setC({ hideLandscape: v })} />
        </View>}
      </GlassCard>
      {c.enabled && (
        <GlassCard>
          <T.Title>Cat reactions</T.Title>
          <T.Caption>The pill picks the highest row whose number you have reached.</T.Caption>
          {c.tiers.map((t, i) => (
            <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, paddingVertical: spacing.sm, marginTop: i ? spacing.sm : 0 }}>
              <StepperRow label={`${t.emoji}  from`} value={t.min} min={1} max={999} step={t.min < 10 ? 1 : 5} onChange={(v) => setTier(i, { min: v })} />
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TextField style={{ width: 64, textAlign: 'center' }} value={t.emoji} onChangeText={(v) => setTier(i, { emoji: v })} maxLength={8} accessibilityLabel="Emoji" />
                <View style={{ flex: 1 }}><TextField value={t.text} onChangeText={(v) => setTier(i, { text: v })} maxLength={40} accessibilityLabel="Message" /></View>
              </View>
            </View>
          ))}
          <View style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}><SecondaryButton small title="Reset reactions" onPress={() => setC({ tiers: DEFAULT_TIERS.map((t) => ({ ...t })) })} /></View>
        </GlassCard>
      )}
    </WbPage>
  );
}
