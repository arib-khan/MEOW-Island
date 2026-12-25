import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View, useWindowDimensions } from 'react-native';
import { radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { useHealth } from '../health';
import { fmt, pct, ymd } from '../core/health';
import { useConfig } from '../config';
import { events, native, usePerms } from '../native';
import { useMedia } from '../hooks/useMedia';
import { useNav } from '../nav';
import { AppHeader, CatMascot, ErrorState, GlassCard, Icon, IconName, PressableScale, PrimaryButton, ScreenContainer, SecondaryButton, SectionLabel, SettingRow, StatusBadge, Skeleton, T, UsageProgressBar } from '../components';
import { IslandPreview } from '../components/IslandPreview';
import { MusicPlayerCard } from '../components/MusicPlayerCard';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function QuickAction({ icon, label, detail, onPress }: { icon: IconName; label: string; detail: string; onPress: () => void }) {
  return <SettingRow icon={icon} title={label} description={detail} onPress={onPress} />;
}

export default function Home() {
  const { colors } = useTheme();
  const perms = usePerms();
  const { cfg: health, snap } = useHealth();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 370 || fontScale > 1.3;
  const [showControls, setShowControls] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const { cfg, update } = useConfig();
  const { go } = useNav();
  const { media, progress } = useMedia();
  const [layer, setLayer] = useState('none');
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const sync = useCallback(async () => { try { setRunning(await native.isRunning()); } catch { /* ignore */ } }, []);
  useEffect(() => {
    sync();
    native.getLayer().then(setLayer).catch(() => {});
    const sub = events.addListener('islandState', (e: { running: boolean; error: string; layer?: string }) => { setRunning(e.running); if (e.layer) setLayer(e.layer); if (e.error) setError(e.error); });
    return () => sub.remove();
  }, [sync]);
  useEffect(() => { if (!perms.loading) sync(); }, [perms.overlay, perms.loading, sync]);

  const start = async () => {
    setError('');
    const topOk = cfg.layer === 'topmost' && (await native.hasAccessibility());
    if (!topOk && !(await native.hasOverlay())) {
      Alert.alert('Permission needed', 'Meow Island draws a pill over other apps, which Android treats as a special permission.\n\nOn the next screen switch on "Allow display over other apps", then come back here.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => native.requestOverlay() }]);
      return;
    }
    setBusy(true);
    try {
      await native.startIsland();
      await sleep(1000);
      const ok = await native.isRunning();
      setRunning(ok);
      if (!ok) setError((await native.lastError()) || 'The island service did not start. Check battery restrictions and try again.');
    } catch (e: any) { setError(e?.message ?? String(e)); }
    setBusy(false);
  };
  const stop = async () => { setBusy(true); try { await native.stopIsland(); await sleep(300); setRunning(await native.isRunning()); } catch (e: any) { setError(e?.message ?? String(e)); } setBusy(false); };

  const setupItems = [
    { k: 'overlay', t: 'Display over other apps', ok: perms.overlay, act: () => native.requestOverlay() },
    ...(cfg.layer === 'topmost' && !perms.a11y ? [{ k: 'a11y', t: 'Optional: enable the Meow Island accessibility layer so the island can sit above the status bar (see Settings → Overlay layer)', ok: false, act: () => native.requestAccessibility() }] : []),
    { k: 'listener', t: 'Notification access (music, notifications, reminders on the island)', ok: perms.listener, act: () => native.requestNotificationAccess() },
    { k: 'usage', t: 'Usage Access (screen time, full-screen hiding)', ok: perms.usage, act: () => native.requestUsageAccess() },
  ];
  const pending = setupItems.filter((i) => !i.ok);

  const musicOn = cfg.musicEnabled && perms.listener, notifOn = cfg.notifEnabled && perms.listener, guardOn = cfg.guardEnabled && perms.usage && cfg.limits.length > 0;
  const topmostActive = (layer === 'topmost') || (cfg.layer === 'topmost' && perms.a11y);

  const today = new Date();
  const hasSteps = health.stepCounter && snap?.hasToday && snap.day === ymd(today);
  const steps = hasSteps ? snap!.steps : null;
  const hasWater = health.water.enabled && snap?.day === ymd(today);
  const goal = snap?.goal ?? health.goal;
  const stepDetail = !health.stepCounter ? 'Step counter is off' : !snap ? 'Reading sensor…' : !hasSteps ? 'No reading today' : snap.partial ? 'Partial day · measured' : 'Measured by your phone';
  const actionList = [
    { icon: 'music' as const, label: 'Music on island', state: !perms.listener ? 'Permission needed' : musicOn ? 'On' : 'Off', on: musicOn, act: () => perms.listener ? update({ musicEnabled: !cfg.musicEnabled }) : native.requestNotificationAccess() },
    { icon: 'bell' as const, label: 'Notification previews', state: !perms.listener ? 'Permission needed' : notifOn ? 'On' : 'Off', on: notifOn, act: () => perms.listener ? update({ notifEnabled: !cfg.notifEnabled }) : native.requestNotificationAccess() },
    { icon: 'hourglass' as const, label: 'App limit alerts', state: !perms.usage ? 'Permission needed' : cfg.limits.length === 0 ? 'Choose apps' : guardOn ? 'On' : 'Off', on: guardOn, act: () => !perms.usage ? native.requestUsageAccess() : cfg.limits.length === 0 ? go('screentime/apps') : update({ guardEnabled: !cfg.guardEnabled }) },
  ];
  return (
    <ScreenContainer header={<AppHeader title="Meow Island" subtitle="A Healthier Digital You" left={<CatMascot size={36} />} />}>
      <T.Caption>{today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</T.Caption>
      <Text accessibilityRole="header" style={[typography.title, { color: colors.text, marginTop: spacing.xs, marginBottom: spacing.lg }]}>Today</Text>

      <GlassCard style={{ padding: spacing.lg }}>
        <PressableScale accessibilityRole="button" accessibilityLabel="View today's steps and health" onPress={() => go('health')} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}><Icon name="steps" color={colors.primary} size={20} /><T.Strong>Steps</T.Strong></View>
            <View style={{ marginTop: spacing.sm }}>{health.stepCounter && !snap ? <Skeleton width={104} height={32} /> : <Text style={[typography.display, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{steps === null ? '—' : fmt(steps)}</Text>}</View>
            <T.Caption>{stepDetail}</T.Caption>
          </View>
          <Icon name="right" size={20} color={colors.textMuted} />
        </PressableScale>
        {steps !== null && health.goalEnabled && <View style={{ marginTop: spacing.md }}><UsageProgressBar value={steps} max={goal} /><T.Caption style={{ marginTop: spacing.xs }}>{fmt(goal)} step goal · {pct(steps, goal)}%</T.Caption></View>}
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: spacing.md }} />
        <PressableScale accessibilityRole="button" accessibilityLabel="View water reminders" onPress={() => go('health/goals')} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: spacing.md }}>
          <Icon name="water" size={22} color={colors.primary} /><View style={{ flex: 1 }}><T.Strong>Water</T.Strong><T.Caption>{hasWater ? `${snap!.water.glasses} glasses logged today` : health.water.enabled ? 'No reading today' : 'Reminders off'}</T.Caption></View><Icon name="right" size={20} color={colors.textMuted} />
        </PressableScale>
      </GlassCard>

      {!perms.loading && pending.length > 0 && <GlassCard>
        <PressableScale accessibilityRole="button" accessibilityState={{ expanded: showSetup }} accessibilityLabel="Review setup permissions" onPress={() => setShowSetup(v => !v)} style={{ flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: spacing.md }}>
          <Icon name="shield" size={22} color={colors.warning} /><View style={{ flex: 1 }}><T.Strong>Finish setup</T.Strong><T.Caption>{pending.length} permission{pending.length === 1 ? '' : 's'} to review</T.Caption></View><Icon name="right" size={18} color={colors.textMuted} />
        </PressableScale>
        {showSetup && <View style={{ marginTop: spacing.md, gap: spacing.md }}>
          <T.Caption>Enable only the features you want. Permissions can be changed at any time.</T.Caption>
          {pending.map(i => <View key={i.k} style={{ flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'center', gap: spacing.sm }}><T.Body style={{ flex: 1 }}>{i.t}</T.Body><PrimaryButton small title="Grant" style={{ flexShrink: 0 }} onPress={i.act} /></View>)}
          <SecondaryButton title="All permissions" onPress={() => go('settings/permissions')} />
        </View>}
      </GlassCard>}

      <SectionLabel>Daily tools</SectionLabel>
      <QuickAction icon="reminders" label="Reminders & timers" detail="Stay on top of your day" onPress={() => go('reminders')} />
      <QuickAction icon="leaf" label="Digital wellbeing" detail="Manage short videos and screen habits" onPress={() => go('wellbeing')} />
      <QuickAction icon="message" label="Meow Coach" detail="Private guidance on your phone" onPress={() => go('coach')} />

      <SectionLabel>Island</SectionLabel>
      <GlassCard>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          <Icon name="cat" size={26} color={colors.primary} />
          <View style={{ flex: 1 }}><T.Title>Floating island</T.Title><T.Caption>{topmostActive ? 'Always on top' : cfg.layer === 'topmost' ? 'Standard layer until accessibility is enabled' : 'Standard layer'}</T.Caption></View>
          <StatusBadge tone={running ? 'success' : 'muted'} label={busy ? 'Working…' : running ? 'Running' : 'Stopped'} />
        </View>
        <View style={{ marginVertical: spacing.md }}><IslandPreview cfg={cfg} running={running} playing={!!media.playing && running} title={media.active ? media.title : undefined} /></View>
        {!!error && <ErrorState text={error} />}
        {running ? <SecondaryButton title={busy ? 'Stopping…' : 'Stop island'} icon="stop" busy={busy} onPress={stop} /> : <PrimaryButton title={busy ? 'Starting…' : 'Start island'} icon="play" busy={busy} onPress={start} />}
        <View style={{ flexDirection: compact ? 'column' : 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          <SecondaryButton style={{ flex: 1 }} small icon="sliders" title="Position" onPress={() => go('settings/position')} />
          <SecondaryButton style={{ flex: 1 }} small title={showControls ? 'Hide controls' : 'Island controls'} onPress={() => setShowControls(v => !v)} />
        </View>
        {showControls && <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
          {actionList.map(a => <SettingRow key={a.label} icon={a.icon} title={a.label} description={a.state} trailing={<StatusBadge tone={a.on ? 'success' : 'muted'} label={a.state} dot={false} />} onPress={a.act} />)}
          <SecondaryButton title="Island settings" onPress={() => go('settings/island')} />
        </View>}
      </GlassCard>

      <SectionLabel>Media</SectionLabel>
      <MusicPlayerCard media={media} progress={progress} permission={perms.listener} />
    </ScreenContainer>
  );
}
