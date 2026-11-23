import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme/tokens';
import { useWellbeing } from '../wellbeing';
import { useNav } from '../nav';
import { dayKey, goalState, lastDays, pickTier, summarize } from '../core/wellbeing';
import { CatMascot, ChipRow, EmptyState, FadeIn, GlassCard, Icon, SectionLabel, SettingRow, StatusBadge, Switch, T, UsageProgressBar } from '../components';
import { StateRow, useWbActions, WbPage } from './wellbeing/shared';

/** Bars for the last N days; the tallest bar is the busiest day. Plain Views, no chart library. */
function Bars({ rows, goal }: { rows: ReturnType<typeof lastDays>; goal: number }) {
  const max = Math.max(1, goal, ...rows.map((r) => r.total));
  const dense = rows.length > 10;
  return (
    <View accessibilityLabel={`Chart of the last ${rows.length} days`} style={{ flexDirection: 'row', alignItems: 'flex-end', height: 104, gap: dense ? 2 : 6, marginTop: spacing.md }}>
      {rows.map((r) => (
        <View key={r.day} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 104 }}>
          {!dense && r.total > 0 && <Text style={{ color: colors.textMuted, fontSize: 10 }}>{r.total}</Text>}
          <View style={{ width: '100%', height: Math.max(2, (r.total / max) * 72), borderRadius: 4, backgroundColor: goal > 0 && r.total > goal ? colors.accent : colors.primary, opacity: r.total ? 1 : 0.25 }} />
          {!dense && <Text style={{ color: colors.textMuted, fontSize: 10, marginTop: 2 }}>{r.day.slice(8)}</Text>}
        </View>
      ))}
    </View>
  );
}

/** Wellbeing hub: today's Reels & Shorts count, status, and one row per feature (each opens its own page). */
export default function Wellbeing() {
  const { shorts, adult, status, days, setShorts } = useWellbeing();
  const { go } = useNav();
  const a = useWbActions();
  const [range, setRange] = useState('7');

  const rows = useMemo(() => lastDays(days, +range, Date.now()), [days, range]);
  const today = rows.length ? lastDays(days, 1, Date.now())[0] : { ig: 0, yt: 0, total: 0, approx: false, day: dayKey(Date.now()) };
  const sum = summarize(rows);
  const tier = pickTier(today.total, shorts.counter.tiers);
  const gs = goalState(today.total, shorts.goal.daily);
  const c = shorts.counter, b = shorts.block;

  return (
    <WbPage title="Wellbeing" subtitle="Build better digital habits">
      <FadeIn>
        <GlassCard elevated>
          <T.Caption>Reels & Shorts today</T.Caption>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs }}>
            <Text accessibilityLabel={tier?.text ?? 'No short videos yet'} style={{ fontSize: 48 }}>{tier?.emoji ?? '🐱'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[typography.display, { color: colors.text }]}>{today.total}{today.approx ? <Text style={{ fontSize: 16, color: colors.textMuted }}> ≈</Text> : null}</Text>
              <T.Caption>{today.total === 0 ? 'No Reels or Shorts counted yet today' : tier?.text ?? 'Reels + Shorts today'}</T.Caption>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
            {[['Instagram Reels', today.ig], ['YouTube Shorts', today.yt]].map(([l, n]) => (
              <View key={String(l)} style={{ flex: 1, backgroundColor: colors.bg, borderRadius: 16, padding: spacing.md, borderWidth: 1, borderColor: colors.border }}><T.Caption>{l}</T.Caption><Text style={[typography.title, { color: colors.text }]}>{n as number}</Text></View>
            ))}
          </View>
          {gs !== 'off' && (
            <View style={{ marginTop: spacing.md }}>
              <UsageProgressBar value={today.total} max={shorts.goal.daily} tone={gs === 'over' ? 'accent' : gs === 'reached' ? 'warning' : 'success'} />
              <T.Caption style={{ marginTop: spacing.xs }}>{gs === 'over' ? `${today.total - shorts.goal.daily} over your goal of ${shorts.goal.daily}. No judgement, tomorrow is a fresh start.` : gs === 'reached' ? `You reached today’s goal of ${shorts.goal.daily}.` : `${shorts.goal.daily - today.total} left until your goal of ${shorts.goal.daily}.`}</T.Caption>
            </View>
          )}
          <View style={{ marginTop: spacing.md }}><ChipRow value={range} onChange={setRange} items={[{ k: '7', label: '7 days' }, { k: '30', label: '30 days' }]} /></View>
          {sum.sum === 0 ? <EmptyState icon="chart" title="Nothing counted yet" hint={a.guardOn ? 'Open Instagram Reels or YouTube Shorts and your counts will appear here.' : 'Turn on the counter below to start counting.'} /> : (
            <><Bars rows={rows} goal={shorts.goal.daily} /><T.Caption style={{ marginTop: spacing.sm }}>{`${sum.sum} in ${rows.length} days · about ${sum.avg} a day · busiest day ${sum.best}`}</T.Caption></>
          )}
        </GlassCard>
      </FadeIn>

      <FadeIn index={1}>
        <GlassCard>
          <T.Title>Status</T.Title>
          <StateRow label="Reels & Shorts guard (Accessibility)" tone={a.guardOn ? 'success' : 'warning'} chip={a.guardOn ? (status?.serviceConnected ? 'Running' : 'Enabled') : 'Not enabled'} />
          <StateRow label="Reels / Shorts blocking" tone={a.blockState.tone} chip={a.blockState.t} />
          <StateRow label="Adult website filter" tone={a.adultState.tone} chip={a.adultState.t} />
          {(b.ig || b.yt) && !a.guardOn && <T.Caption style={{ color: colors.error, marginTop: spacing.xs }}>Blocking is switched on, but Android's accessibility service is off, so nothing is being blocked right now.</T.Caption>}
          {!a.guardOn && <T.Caption style={{ marginTop: spacing.xs }}>The guard draws its counter and block screen through the accessibility overlay layer, so “Display over other apps” is not needed. Turning the guard off in Android settings stops counting and blocking: Meow Island cannot prevent that.</T.Caption>}
        </GlassCard>
      </FadeIn>

      <SectionLabel>Features</SectionLabel>
      <SettingRow chevron icon="film" title="Reels & Shorts counter" description="Floating counter while a feed is on screen" onPress={() => go('wellbeing/counter')} first={true} last={false}
        trailing={<Switch label="Reels and Shorts counter" value={c.enabled} onChange={(v) => { setShorts({ ...shorts, counter: { ...c, enabled: v } }); a.needsGuard(v, 'The counter needs the guard to know when a Reels or Shorts feed is open.'); }} />} />
      <SettingRow chevron icon="ban" title="Block Reels & Shorts" description="Cover the feeds with a shield screen" onPress={() => go('wellbeing/block')} first={false} last={false} tone="accent"
        trailing={<StatusBadge tone={a.blockState.tone} label={a.blockState.t} />} />
      <SettingRow icon="hourglass" title="App limits" description="Set daily limits for apps" onPress={() => go('screentime')} first={false} last={false} />
      <SettingRow chevron icon="target" title="Daily goal" description="A gentle cap for Reels and Shorts" onPress={() => go('wellbeing/goal')} first={false} last={false}
        trailing={<StatusBadge tone={shorts.goal.daily > 0 ? 'primary' : 'muted'} dot={false} label={shorts.goal.daily > 0 ? String(shorts.goal.daily) : 'Off'} />} />
      <SettingRow chevron icon="shield" title="Adult website filter" description="Block known adult sites on this phone" onPress={() => go('wellbeing/adult')} first={false} last={false} tone="success"
        trailing={<Switch label="Adult website filter" value={adult.enabled} disabled={a.busy === 'vpn'} onChange={a.toggleAdult} />} />
      <SettingRow icon="bug" title="Detection log" description="Event names only, for troubleshooting" onPress={() => go('wellbeing/log')} first={false} last={true} />

      <View style={{ alignItems: 'center', marginTop: spacing.xl, opacity: 0.9 }}>
        <CatMascot size={110} sleeping />
        <T.Caption style={{ marginTop: spacing.xs }}>Small habits, big calm.</T.Caption>
      </View>
    </WbPage>
  );
}
