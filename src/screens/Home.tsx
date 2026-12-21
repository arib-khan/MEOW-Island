import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { colors, radius, spacing } from '../theme/tokens';
import { useConfig } from '../config';
import { events, native, usePerms } from '../native';
import { useMedia } from '../hooks/useMedia';
import { useNav } from '../nav';
import { AppHeader, CatMascot, DangerButton, ErrorState, FadeIn, GlassCard, Icon, IconName, PressableScale, PrimaryButton, ScreenContainer, SecondaryButton, StatusBadge, T } from '../components';
import { IslandPreview } from '../components/IslandPreview';
import { MusicPlayerCard } from '../components/MusicPlayerCard';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function FeatureTile({ icon, label, state, on, onPress }: { icon: IconName; label: string; state: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${label}: ${state}`} onPress={onPress} style={{ flex: 1, minHeight: 84, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: on ? 'rgba(182,154,255,0.5)' : colors.border, alignItems: 'center', justifyContent: 'center', gap: 4, padding: spacing.sm }}>
      <Icon name={icon} size={22} color={on ? colors.primary : colors.textMuted} />
      <Text numberOfLines={1} style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: on ? colors.success : colors.textMuted, fontSize: 11, fontWeight: '600' }}>{state}</Text>
    </PressableScale>
  );
}

export default function Home() {
  const perms = usePerms();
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

  return (
    <ScreenContainer header={<AppHeader title="Meow Island" subtitle="Your pocket-sized companion" left={<CatMascot size={44} />} />}>
      <FadeIn>
        <GlassCard elevated style={{ alignItems: 'center', paddingTop: spacing.xl }}>
          <CatMascot size={104} headphones={!!media.playing} sleeping={!running} />
          <View style={{ alignSelf: 'stretch', marginTop: spacing.sm }}><IslandPreview cfg={cfg} running={running} playing={!!media.playing && running} title={media.active ? media.title : undefined} /></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: spacing.md }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: running ? colors.success : colors.textMuted }} />
            <T.Strong>{busy ? (running ? 'Stopping…' : 'Starting…') : running ? 'Island is running' : 'Island is stopped'}</T.Strong>
          </View>
          {!!error && <View style={{ alignSelf: 'stretch' }}><ErrorState text={error} /></View>}
          <View style={{ alignSelf: 'stretch' }}>
            {running ? <DangerButton title={busy ? 'Stopping…' : 'Stop island'} icon="stop" busy={busy} onPress={stop} /> : <PrimaryButton title={busy ? 'Starting…' : 'Start island'} icon="play" busy={busy} onPress={start} />}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch', marginTop: spacing.sm }}>
            <SecondaryButton style={{ flex: 1 }} small icon="reminders" title="Add reminder" onPress={() => go('reminders')} />
            <SecondaryButton style={{ flex: 1 }} small icon="sliders" title="Island position" onPress={() => go('settings/position')} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md, justifyContent: 'center' }}>
            <StatusBadge tone={perms.overlay ? 'success' : 'error'} label={perms.overlay ? 'Overlay granted' : 'Overlay not granted'} />
            <StatusBadge tone={layer === 'none' && !running ? 'muted' : topmostActive ? 'success' : cfg.layer === 'topmost' ? 'accent' : 'muted'} label={topmostActive ? 'Always on top' : cfg.layer === 'topmost' ? 'Waiting for accessibility' : 'Standard layer'} />
          </View>
        </GlassCard>
      </FadeIn>

      <FadeIn index={1}>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          <FeatureTile icon="music" label="Music" on={musicOn} state={!perms.listener ? 'Setup' : musicOn ? 'On' : 'Off'} onPress={() => (perms.listener ? update({ musicEnabled: !cfg.musicEnabled }) : native.requestNotificationAccess())} />
          <FeatureTile icon="bell" label="Notifs" on={notifOn} state={!perms.listener ? 'Setup' : notifOn ? 'On' : 'Off'} onPress={() => (perms.listener ? update({ notifEnabled: !cfg.notifEnabled }) : native.requestNotificationAccess())} />
          <FeatureTile icon="hourglass" label="Screen" on={guardOn} state={!perms.usage ? 'Setup' : guardOn ? 'On' : cfg.limits.length === 0 ? 'No apps' : 'Off'} onPress={() => (!perms.usage ? native.requestUsageAccess() : cfg.limits.length === 0 ? go('screentime/apps') : update({ guardEnabled: !cfg.guardEnabled }))} />
          <FeatureTile icon="reminders" label="Reminders" on={perms.notif} state={perms.notif ? 'On' : 'Setup'} onPress={() => go('reminders')} />
        </View>
      </FadeIn>

      {pending.length > 0 && (
        <FadeIn index={2}>
          <GlassCard>
            <T.Title>Finish setup</T.Title>
            <T.Caption>Meow Island needs a few Android permissions. Each opens the right settings page, and the status updates when you come back.</T.Caption>
            {pending.map((i) => (
              <View key={i.k} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md }}>
                <T.Body style={{ flex: 1 }}>{i.t}</T.Body>
                <PrimaryButton small title="Grant" style={{ flexShrink: 0 }} onPress={i.act} />
              </View>
            ))}
          </GlassCard>
        </FadeIn>
      )}

      <FadeIn index={3}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Open Meow Coach, an offline lifestyle chat" onPress={() => go('coach')}>
          <GlassCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Icon name="message" size={26} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T.Strong>Meow Coach</T.Strong>
                <T.Caption>Chat about sleep, activity and habits. Runs offline on your phone.</T.Caption>
              </View>
              <Icon name="right" size={18} color={colors.textMuted} />
            </View>
          </GlassCard>
        </PressableScale>
      </FadeIn>

      <FadeIn index={4}><MusicPlayerCard media={media} progress={progress} /></FadeIn>
    </ScreenContainer>
  );
}
