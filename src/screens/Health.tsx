import React, { useMemo, useState } from 'react';
import { Alert, Linking, PermissionsAndroid, Platform, RefreshControl, Text, View, useWindowDimensions } from 'react-native';
import * as Notifications from 'expo-notifications';
import { radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { native } from '../native';
import { activitySeries } from '../core/activitySeries';
import { ActivityChart } from '../components/ActivityChart';
import { useNav } from '../nav';
import { useHealth } from '../health';
import { dayStatus, fmt, pct, ymd } from '../core/health';
import { AppHeader, ChipRow, EmptyState, ErrorState, FadeIn, FeatureToggle, GhostDangerButton, GlassCard, Icon, LoadingState, PrimaryButton, ScreenContainer, SegmentedControl, StepperRow, StepProgressRing, T } from '../components';
import { Heatmap } from './health/Heatmap';
import { WaterReminders } from './health/WaterReminders';

type TabKey = 'activity' | 'goals' | 'history';
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function StatTile({ icon, value, label }: { icon: 'target' | 'steps' | 'flame'; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={20} color={colors.primary} />
      <Text style={[typography.heading, { color: colors.text }]}>{value}</Text>
      <T.Caption style={{ textAlign: 'center' }}>{label}</T.Caption>
    </View>
  );
}

export default function Health() {
  const { colors } = useTheme();
  const { cfg, snap, update, clearData, refresh } = useHealth();
  const { route } = useNav();
  const { width, fontScale } = useWindowDimensions();
  const [tab, setTab] = useState<TabKey>(route === 'health/goals' ? 'goals' : 'activity');
  const [range, setRange] = useState<'7' | '30'>('7');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Explains first, then asks for the one runtime permission the step sensor needs. Nothing is requested before this. */
  const needsSensorConsent = (): Promise<boolean> => new Promise(async (resolve) => {
    let st: { counter: boolean; detector: boolean; permission: boolean } | undefined;
    try { st = JSON.parse(await native.getHealthSnapshot()).status; } catch { /* unknown: native re-checks permission before counting anything */ }
    if (st && !st.counter && !st.detector) {
      Alert.alert('Step sensor not available', 'This phone does not report a hardware step sensor, so step tracking cannot work reliably here. Nothing was turned on.');
      return resolve(false);
    }
    if (st?.permission !== false) return resolve(true);
    Alert.alert('Allow step counting?', 'Meow Island reads your phone’s step sensor to count steps. Android calls this “Physical activity” permission. Readings stay on this phone and are never uploaded. You can turn this off at any time.', [
      { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Continue', onPress: async () => {
        let ok = Platform.OS !== 'android' || Number(Platform.Version) < 29;
        if (!ok) { const r = await PermissionsAndroid.request('android.permission.ACTIVITY_RECOGNITION' as any); ok = r === PermissionsAndroid.RESULTS.GRANTED; }
        if (!ok) Alert.alert('Permission needed', 'Without Physical activity permission steps cannot be counted. You can allow it in Android settings.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => Linking.openSettings() }]);
        await refresh(); resolve(ok);
      } },
    ]);
  });
  const toggleStep = async (key: 'stepCounter' | 'walkingIsland' | 'goalEnabled' | 'heatmap', on: boolean) => {
    if (on && !(await needsSensorConsent())) return;
    update({ [key]: on } as any);
  };
  const confirmClear = () => Alert.alert('Clear health data?', 'This permanently deletes the step history, contribution records and water log stored on this phone. Your settings stay. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Clear', style: 'destructive', onPress: async () => { setBusy(true); await clearData(); setBusy(false); } },
  ]);

  const st = snap?.status;
  const goalOn = cfg.goalEnabled;
  const steps = snap?.steps ?? 0, goal = snap?.goal ?? cfg.goal;

  /** Last 7 calendar days from the stored daily records; today uses the live reading. Missing days stay empty (never estimated). */
  const week = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
      const key = ymd(d); const today = i === 6;
      const rec = snap?.days?.[key];
      return { key, label: WD[d.getDay()], today, steps: today ? steps : rec?.s ?? 0, has: today ? !!snap?.hasToday && snap.day === key : !!rec, hit: today ? !!snap?.hasToday && snap.day === key && goalOn && steps >= goal : dayStatus(rec) === 'complete' };
    });
  }, [snap, steps, goal, goalOn]);
  const series = useMemo(() => activitySeries(new Date(), Number(range), snap?.days ?? {}, snap ?? undefined), [snap, range]);
  const goalsMet = week.filter((x) => x.hit).length;

  const ring = () => {
    if (!cfg.stepCounter) return <EmptyState icon="steps" title="Step counter is off" hint="Everything here is optional. Turn it on to count today’s steps from your phone’s sensor. Readings stay on this phone." action={<PrimaryButton icon="steps" title="Turn on step counter" onPress={() => toggleStep('stepCounter', true)} />} />;
    if (!snap) return <LoadingState label="Reading sensor…" />;
    if (st && !st.counter && !st.detector) return <ErrorState text="This phone has no step sensor, so steps cannot be tracked." />;
    if (st && !st.permission) return <View><ErrorState text="Physical activity permission is required to count steps." /><View style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}><PrimaryButton small title="Grant permission" onPress={async () => { if (await needsSensorConsent()) update({}); }} /></View></View>;
    if (!snap.hasToday || snap.day !== ymd(new Date())) return <EmptyState icon="steps" title="Waiting for the first reading" hint="Steps taken before tracking started are never guessed." />;
    return (
      <View style={{ alignItems: 'center' }}>
        {goalOn ? <StepProgressRing label={`${fmt(steps)} steps today`} value={pct(steps, goal) / 100} size={Math.max(144, Math.min(192, width - 100))} stroke={16}>
          <Icon name="steps" size={22} color={colors.primary} />
          <Text accessibilityLabel={`${fmt(steps)} steps today`} style={[typography.display, { color: colors.text, fontSize: 36 }]}>{fmt(steps)}</Text>
          <T.Caption>steps today</T.Caption>
        </StepProgressRing> : <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}><Icon name="steps" size={24} color={colors.primary} /><Text accessibilityLabel={`${fmt(steps)} steps today`} style={[typography.display, { color: colors.text }]}>{fmt(steps)}</Text><T.Caption>steps today</T.Caption></View>}
        <T.Body style={{ marginTop: spacing.md, color: colors.textMuted }}>{goalOn ? (steps >= goal ? 'Goal reached today' : `${pct(steps, goal)}% of ${fmt(goal)} steps`) : 'Turn on the daily step goal (Goals tab) to see progress'}</T.Body>
        {snap.partial && <T.Caption style={{ marginTop: spacing.xs, textAlign: 'center' }}>Tracking began part-way through today, so earlier steps are not included.</T.Caption>}
        {st && !st.counter && st.detector && <T.Caption style={{ marginTop: spacing.xs, textAlign: 'center' }}>This phone only has a step detector: steps are counted only while Meow Island is running.</T.Caption>}
      </View>
    );
  };

  return (
    <ScreenContainer header={<AppHeader title="Health" subtitle="Activity, goals and history" />} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } }} tintColor={colors.primary} colors={[colors.primary]} />}>
      <SegmentedControl<TabKey> style={{ marginBottom: spacing.md }} value={tab} onChange={setTab} items={[{ k: 'activity', label: 'Activity' }, { k: 'goals', label: 'Goals' }, { k: 'history', label: 'History' }]} />

      {tab === 'activity' && (
        <View>
          <FadeIn><GlassCard elevated style={{ paddingVertical: spacing.xl }}>{ring()}</GlassCard></FadeIn>
          {cfg.stepCounter && snap?.hasToday && snap.day === ymd(new Date()) && (
            <FadeIn index={1}>
              <View style={{ flexDirection: fontScale > 1.3 || width < 350 ? 'column' : 'row', gap: spacing.sm, marginBottom: spacing.md }}>
                <StatTile icon="steps" value={goalOn ? fmt(Math.max(0, goal - steps)) : '—'} label="Steps to goal" />
                <StatTile icon="target" value={goalOn ? `${pct(steps, goal)}%` : '—'} label="Of daily goal" />
                <StatTile icon="flame" value={`${goalsMet}/7`} label="Goals met this week" />
              </View>
            </FadeIn>
          )}
          {cfg.stepCounter && (
            <FadeIn index={2}>
              <GlassCard>
                <T.Title>Step trends</T.Title>
                <T.Caption style={{ marginTop: spacing.xs }}>Recorded on this phone · daily totals</T.Caption>
                <SegmentedControl<'7' | '30'> value={range} onChange={setRange} items={[{ k: '7', label: '7 days' }, { k: '30', label: '30 days' }]} style={{ marginTop: spacing.md }} />
                {!snap ? <LoadingState label="Reading activity…" /> : <ActivityChart points={series} unit="steps" format={fmt} floor={1000} />}
                <T.Caption style={{ marginTop: spacing.sm }}>Tap a day to inspect its reading. Missing days are not treated as zero.</T.Caption>
              </GlassCard>
            </FadeIn>
          )}
          <T.Caption style={{ textAlign: 'center', marginVertical: spacing.sm }}>Step counts, goals, history and reminders stay on this phone: no account, no cloud, no analytics.</T.Caption>
        </View>
      )}

      {tab === 'goals' && (
        <View>
          <GlassCard>
            <T.Title>Steps</T.Title>
            <FeatureToggle icon="steps" label="Step counter" hint="Counts today’s steps from your phone’s step sensor." value={cfg.stepCounter} onChange={(v) => toggleStep('stepCounter', v)} />
            <FeatureToggle icon="target" label="Daily step goal" hint="Shows goal progress and celebrates once when you reach it." value={cfg.goalEnabled} onChange={(v) => toggleStep('goalEnabled', v)} />
            <StepperRow label="Daily goal" value={cfg.goal} min={500} max={50000} step={500} unit=" steps" onChange={(v) => update({ goal: v })} hint="Changing the goal updates today only. Past days keep the goal they ended with, so history stays accurate." />
            <FeatureToggle icon="sparkles" label="Walking progress island" hint="While you walk, the island becomes a slim purple progress bar. It returns to normal after you stop." value={cfg.walkingIsland} onChange={(v) => toggleStep('walkingIsland', v)} />
            {cfg.walkingIsland && <View>
              <T.Caption style={{ marginTop: spacing.sm }}>Walking detection</T.Caption>
              <ChipRow wrap value={cfg.walkSensitivity} onChange={(k) => update({ walkSensitivity: k })} items={[{ k: 'low', label: 'Calmer' }, { k: 'normal', label: 'Normal' }, { k: 'high', label: 'Quicker' }]} />
              <StepperRow label="Return to normal after" value={cfg.walkReturnSec} min={3} max={60} step={1} unit=" s" onChange={(v) => update({ walkReturnSec: v })} />
            </View>}
            {(cfg.stepCounter || cfg.walkingIsland || cfg.goalEnabled || cfg.heatmap) && <View>
              <FeatureToggle icon="battery" label="Count steps in the background" hint="Keeps your totals current while the phone is locked or the app is closed. Uses the hardware step counter in batches (very little battery) and shows one small silent notification. Off: totals catch up about every 30 minutes and when you open the app." value={cfg.backgroundSteps} onChange={(v) => update({ backgroundSteps: v })} />
              <T.Caption>{cfg.backgroundSteps ? (snap?.status.bg ? 'Background counting: running. Your totals refresh when you unlock the phone.' : 'Background counting: not running yet (needs the Physical activity permission). Some phones stop background apps: if so, totals still catch up on the next reading.') : 'Background counting is off.'}</T.Caption>
            </View>}
            <T.Caption style={{ marginTop: spacing.sm }}>Step features share one local sensor reader, which runs only while at least one of them is on. Detection depends on your phone’s sensor and can be delayed or inaccurate.</T.Caption>
          </GlassCard>
          <WaterReminders />
        </View>
      )}

      {tab === 'history' && (
        <View>
          <GlassCard>
            <FeatureToggle icon="grid" label="Contribution heatmap" hint="A calendar of the days you reached your goal." value={cfg.heatmap} onChange={(v) => toggleStep('heatmap', v)} />
            {cfg.heatmap && <FeatureToggle label="Heatmap preview on island" hint="Shows the last 7 days when the walking/goal island is expanded." value={cfg.heatmapOnIsland} onChange={(v) => update({ heatmapOnIsland: v })} />}
          </GlassCard>
          {cfg.heatmap ? <Heatmap snap={snap} /> : <EmptyState icon="grid" title="Heatmap is off" hint="Turn it on above to see which days you reached your goal." />}
          <GlassCard>
            <T.Title>Your data</T.Title>
            <T.Caption style={{ marginBottom: spacing.md }}>Step history, contribution records and the water log live only on this phone. Clearing removes the stored history and contribution grid; your settings are kept.</T.Caption>
            <GhostDangerButton icon="trash" title={busy ? 'Clearing…' : 'Clear health data'} disabled={busy} onPress={confirmClear} />
          </GlassCard>
        </View>
      )}
    </ScreenContainer>
  );
}
