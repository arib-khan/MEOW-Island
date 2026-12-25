import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/tokens';
import { ActivityChart } from '../components/ActivityChart';
import { useTheme } from '../theme/theme';
import { useWellbeing } from '../wellbeing';
import { useNav } from '../nav';
import { dayKey, goalState, lastDays, pickTier, summarize } from '../core/wellbeing';
import { CatMascot, ChipRow, EmptyState, FadeIn, GlassCard, Icon, SectionLabel, SettingRow, StatusBadge, Switch, T, UsageProgressBar } from '../components';
import { StateRow, useWbActions, WbPage } from './wellbeing/shared';

/** Wellbeing hub: today's Reels & Shorts count, status, and one row per feature (each opens its own page). */
export default function Wellbeing() {
  const { colors } = useTheme();
  const { shorts, adult, status, days, setShorts } = useWellbeing();
  const { go } = useNav();
  const a = useWbActions();
  const [range, setRange] = useState('7');

  const rows = useMemo(() => lastDays(days, +range, Date.now()), [days, range]);
  const today = rows.length ? lastDays(days, 1, Date.now())[0] : { ig: 0, yt: 0, total: 0, approx: false, day: dayKey(Date.now()) };
  const recorded = rows.filter(r => Object.prototype.hasOwnProperty.call(days, r.day));
  const sum = summarize(recorded);
  const hasToday = Object.prototype.hasOwnProperty.call(days, today.day);
  const points = rows.map((r, i) => ({ key: r.day, label: r.day.slice(8) + '/' + r.day.slice(5, 7), value: Object.prototype.hasOwnProperty.call(days, r.day) ? r.total : null, partial: r.approx, today: i === rows.length - 1 }));
  const tier = pickTier(today.total, shorts.counter.tiers);
  const gs = goalState(today.total, shorts.goal.daily);
  const c = shorts.counter, b = shorts.block;

  return (
    <WbPage title="Wellbeing" subtitle="Build better digital habits">
      <FadeIn>
        <GlassCard elevated>
          <T.Caption>Reels & Shorts today</T.Caption>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.display, { color: colors.text }]}>{hasToday ? today.total : '—'}{hasToday && today.approx ? <Text style={{ fontSize: 16, color: colors.textMuted }}> ≈</Text> : null}</Text>
              <T.Caption>{!hasToday ? 'No recording today' : today.approx ? 'Includes estimated counts' : tier?.text ?? 'Reels + Shorts today'}</T.Caption>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
            {[['Instagram Reels', today.ig], ['YouTube Shorts', today.yt]].map(([l, n]) => (
              <View key={String(l)} style={{ flex: 1, backgroundColor: colors.bg, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border }}><T.Caption>{l}</T.Caption><Text style={[typography.title, { color: colors.text }]}>{hasToday ? n as number : '—'}</Text></View>
            ))}
          </View>
          {hasToday && gs !== 'off' && (
            <View style={{ marginTop: spacing.md }}>
              <UsageProgressBar value={today.total} max={shorts.goal.daily} tone={gs === 'over' ? 'accent' : gs === 'reached' ? 'warning' : 'success'} />
              <T.Caption style={{ marginTop: spacing.xs }}>{gs === 'over' ? `${today.total - shorts.goal.daily} over your goal of ${shorts.goal.daily}. No judgement, tomorrow is a fresh start.` : gs === 'reached' ? `You reached today’s goal of ${shorts.goal.daily}.` : `${shorts.goal.daily - today.total} left until your goal of ${shorts.goal.daily}.`}</T.Caption>
            </View>
          )}
          <View style={{ marginTop: spacing.md }}><ChipRow<string> value={range} onChange={setRange} items={[{ k: '7', label: '7 days' }, { k: '30', label: '30 days' }]} /></View>
          {recorded.length === 0 ? <EmptyState icon="chart" title="Nothing counted yet" hint={a.guardOn ? 'Open Instagram Reels or YouTube Shorts and your counts will appear here.' : 'Turn on the counter below to start counting.'} /> : (
            <><ActivityChart points={points} unit="videos" format={n => String(Math.round(n))} partialLabel="Includes estimates" /><T.Caption style={{ marginTop: spacing.sm }}>{`${sum.sum} counted across ${recorded.length} recorded days · about ${sum.avg} per recorded day`}</T.Caption></>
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

    </WbPage>
  );
}
