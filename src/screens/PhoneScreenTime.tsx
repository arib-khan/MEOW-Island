import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { dev, devx, deviceExtrasAvailable, native } from '../native';
import { useInstalledApps } from '../hooks/useInstalledApps';
import { EMPTY_SCREEN_TIME, GOAL_STEP_MIN, fmtDuration, goalPercent, goalText, mergeScreenTime, screenTimeStatus, stepGoal } from '../core/screentime';
import { EmptyState, ErrorState, GlassCard, IconButton, PrimaryButton, SecondaryButton, Sheet, StatusBadge, StepperRow, T, UsageProgressBar, ChipRow, LoadingState } from '../components';
import { AppUsageCard } from '../components/AppUsageCard';

/**
 * Phone screen time (Android UsageStats via the existing native code): today's total, the daily goal and the most-used apps.
 * It is the same data the display's Screen time screen shows. Only "today" is available from the native layer, so there are no 7/30-day tabs.
 */
export function PhoneScreenTimeCard({ usageAccess }: { usageAccess: boolean }) {
  const { colors } = useTheme();
  const [s, setS] = useState(EMPTY_SCREEN_TIME);
  const [err, setErr] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const { apps } = useInstalledApps();

  const load = useCallback(async () => {
    if (!deviceExtrasAvailable) return;
    try { setS(mergeScreenTime(await devx.screenTimeGet())); setErr(''); } catch (e: any) { setErr(e?.message ?? 'Could not read screen time'); }
    setLoaded(true);
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') load(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [load, usageAccess]);

  if (!deviceExtrasAvailable) return <GlassCard><T.Title>Phone screen time</T.Title><T.Caption>This APK was built before the screen-time display was added. Rebuild the app (see the README) to use it.</T.Caption></GlassCard>;

  const status = screenTimeStatus(s);
  const pct = Math.min(100, goalPercent(s.totalMin, s.goalMin));
  const over = s.goalMin > 0 && s.totalMin > s.goalMin;
  const setGoal = async (v: number) => { try { setS({ ...s, goalMin: await devx.screenTimeSetGoal(v) }); } catch (e: any) { setErr(e?.message ?? 'Could not save the goal'); } };
  const maxApp = Math.max(1, ...s.apps.map((a) => a.min));
  const byName = (n: string) => apps?.find((a) => a.name.toLowerCase() === n.toLowerCase());

  return (
    <View>
      <GlassCard elevated>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T.Caption>Today’s screen time</T.Caption>
          <StatusBadge tone={s.access && s.ok ? 'success' : 'warning'} label={s.access ? (s.ok ? 'Live' : 'No data') : 'Usage access off'} />
        </View>
        {s.access && s.ok ? (
          <View style={{ marginTop: spacing.sm }}>
            <Text accessibilityLabel={`Phone screen time today ${fmtDuration(s.totalMin)}`} style={[typography.display, { color: over ? colors.error : colors.text }]}>{fmtDuration(s.totalMin)}</Text>
            {s.goalMin > 0 ? (
              <View style={{ marginTop: spacing.md }}>
                <UsageProgressBar value={s.totalMin} max={s.goalMin} tone={over ? 'error' : pct > 80 ? 'accent' : 'primary'} height={10} />
                <T.Caption style={{ marginTop: spacing.sm }}>{goalText(s.totalMin, s.goalMin)}</T.Caption>
              </View>
            ) : <T.Caption style={{ marginTop: spacing.sm }}>No daily goal set. Add one below.</T.Caption>}
          </View>
        ) : !s.access ? (
          <View style={{ marginTop: spacing.md }}>
            <T.Caption>Usage Access lets Meow Island read how long each app was in the foreground. Android keeps this on your phone and Meow Island never uploads it. On the next screen choose Meow Island and allow access.</T.Caption>
            <View style={{ height: spacing.md }} /><PrimaryButton title="Open Usage Access settings" icon="lock" onPress={() => native.requestUsageAccess()} />
          </View>
        ) : null}
        {!loaded && <T.Caption style={{ marginTop: spacing.sm }}>Reading usage…</T.Caption>}
        {!!err && <View style={{ marginTop: spacing.md }}><ErrorState text={err} /></View>}
        {s.access && <T.Caption style={{ marginTop: spacing.md }}>{status.text}</T.Caption>}
      </GlassCard>

      {s.access && s.ok && (
        <GlassCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}><T.Title>App usage</T.Title><T.Caption>Top {Math.min(5, s.apps.length)} today</T.Caption></View>
          {s.apps.length === 0 ? <EmptyState icon="chart" title="No usage yet" hint="No app has been used for a full minute yet today." /> :
            s.apps.slice(0, 5).map((a) => <AppUsageCard key={a.name} app={byName(a.name)} name={a.name} label={fmtDuration(a.min)} value={a.min} max={maxApp} />)}
        </GlassCard>
      )}

      <GlassCard style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}><T.Strong>Daily goal</T.Strong><T.Caption>{s.goalMin > 0 ? `${fmtDuration(s.goalMin)} a day, counted from your phone’s midnight.` : 'Off: the display shows the total only.'}</T.Caption></View>
        <IconButton icon="edit" label="Edit daily goal" onPress={() => setGoalOpen(true)} />
      </GlassCard>

      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <SecondaryButton style={{ flex: 1 }} small icon="refresh" title="Refresh" onPress={load} />
        <SecondaryButton style={{ flex: 1 }} small icon="phone" title="Show on display" onPress={() => { dev.setScreen(3).catch((e: any) => setErr(e?.message ?? 'The display is not connected')); }} />
      </View>

      <Sheet visible={goalOpen} onClose={() => setGoalOpen(false)} title="Daily goal">
        <StepperRow label="Goal" value={s.goalMin} min={0} max={960} step={GOAL_STEP_MIN} unit={s.goalMin === 0 ? ' (off)' : ' min'} onChange={(v) => setGoal(v === s.goalMin ? v : stepGoal(s.goalMin, v > s.goalMin ? 1 : -1))} />
        <T.Caption style={{ marginVertical: spacing.sm }}>{s.goalMin > 0 ? `Goal: ${fmtDuration(s.goalMin)} a day.` : 'No goal: the display shows the total only.'}</T.Caption>
        <ChipRow wrap value={s.goalMin} onChange={(v) => setGoal(v)} items={[{ k: 0, label: 'Off' }, { k: 120, label: '2h' }, { k: 180, label: '3h' }, { k: 240, label: '4h' }, { k: 360, label: '6h' }]} />
        <View style={{ height: spacing.lg }} /><PrimaryButton title="Done" icon="check" onPress={() => setGoalOpen(false)} />
      </Sheet>
    </View>
  );
}
