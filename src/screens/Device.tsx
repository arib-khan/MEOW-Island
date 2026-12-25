import React, { useState } from 'react';
import { Alert, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { dev, deviceAvailable } from '../native';
import { useDevice } from '../device';
import { SCREENS } from '../core/device';
import { AppHeader, Checkbox, ErrorState, FadeIn, GlassCard, Icon, IconName, LoadingState, PressableScale, PrimaryButton, ScreenContainer, SecondaryButton, T } from '../components';
import { DeviceStatusCard } from '../components/DeviceStatusCard';
import { DeviceExtrasCards, PhotoGalleryCard } from './DeviceExtras';
import { PairingCard } from './device/PairingCard';
import { WifiCard } from './device/WifiCard';
import { useNav } from '../nav';

/** Icon-over-label action button (three fit in a row without truncating). */
function ActionTile({ icon, label, onPress, disabled, danger }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const { colors } = useTheme();
  const c = danger ? colors.error : colors.primary;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={{ flex: 1, minHeight: 68, borderRadius: radius.md, backgroundColor: danger ? colors.errorSoft : colors.elevated, borderWidth: 1, borderColor: danger ? colors.error : colors.border, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4 }}>
      <Icon name={icon} size={20} color={c} />
      <Text style={{ textAlign: 'center', color: c, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </PressableScale>
  );
}

const SCREEN_ICON: Record<number, IconName> = { 0: 'clock', 1: 'steps', 2: 'music', 3: 'phone', 4: 'bell', 5: 'image' };

/** The "Meow Island Device" tab: pair the ESP32 display, see its connection, choose its screen, set its Wi-Fi. All native calls are unchanged. */
export default function Device() {
  const { colors } = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const compact = width < 350 || fontScale > 1.3;
  const { state: d, found, ready, refresh, scan, reconnect, ensurePermission } = useDevice();
  const { go } = useNav();
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [showLog, setShowLog] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const header = <AppHeader icon="bluetooth" title="Device" subtitle="Meow Island display" />;
  if (!deviceAvailable) return <ScreenContainer header={header}><GlassCard><T.Title>Needs the latest build</T.Title><T.Caption>This APK was built before the device feature was added. Run the prebuild again and rebuild the app.</T.Caption></GlassCard></ScreenContainer>;
  if (!ready) return <ScreenContainer header={header}><LoadingState label="Loading…" /></ScreenContainer>;

  const act = async (name: string, fn: () => Promise<any>) => { setBusy(name); setNote(''); try { await fn(); } catch (e: any) { setNote(String(e?.message ?? e)); } finally { setBusy(''); refresh(); } };
  const unpair = () => Alert.alert('Unpair this device?', d.ready ? 'The display will forget this phone and can be paired again. Choose whether it should also forget its Wi-Fi.' : 'The phone will forget the device. Because it is not connected now, the display itself keeps this phone until you hold its BOOT button for 10 seconds.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Unpair', style: 'destructive', onPress: () => act('unpair', async () => { const told = await dev.unpair(false); setNote(told ? 'Unpaired. If the display still appears in Android’s Bluetooth settings, forget it there too.' : 'Unpaired on this phone only. Hold the BOOT button on the display for 10 seconds to reset it.'); }) },
    ...(d.ready ? [{ text: 'Unpair + forget Wi-Fi', style: 'destructive' as const, onPress: () => act('unpair', async () => { await dev.unpair(true); setNote('Unpaired and Wi-Fi erased from the display. If it still appears in Android’s Bluetooth settings, forget it there too.'); }) }] : []),
  ]);
  const needsReconnect = d.state === 'disconnected' || d.state === 'reconnecting' || d.state === 'no_permission' || d.state === 'bluetooth_off';
  const stateHint = d.state === 'connected' ? 'Connected over Bluetooth. Steps and music are sent to the display automatically.' : d.state === 'reconnecting' || d.state === 'connecting' ? 'Looking for the display… it reconnects by itself when it is switched on and nearby.' : d.state === 'disconnected' ? 'Paused: the display keeps showing its clock.' : '';

  return (
    <ScreenContainer header={header}>
      <FadeIn>
        {d.paired ? (
          <DeviceStatusCard d={d}>
            {!!stateHint && <T.Caption style={{ marginTop: spacing.md }}>{stateHint}</T.Caption>}
            <View style={{ flexDirection: compact ? 'column' : 'row', gap: spacing.sm, marginTop: spacing.lg, alignSelf: 'stretch' }}>
              {needsReconnect
                ? <ActionTile icon="refresh" label="Reconnect" disabled={busy === 'reconnect'} onPress={() => act('reconnect', async () => { await reconnect(); })} />
                : <ActionTile icon="unlink" label="Disconnect" disabled={busy === 'disc'} onPress={() => act('disc', async () => dev.disconnect())} />}
              <ActionTile icon="unlink" label="Unpair" danger onPress={unpair} />
              <ActionTile icon="refresh" label="Sync" disabled={!d.ready || busy === 'sync'} onPress={() => act('sync', () => dev.syncNow())} />
            </View>
          </DeviceStatusCard>
        ) : (
          <DeviceStatusCard d={d}><T.Caption style={{ marginTop: spacing.md }}>Pair the Meow Island display to see your clock, steps and music on it.</T.Caption></DeviceStatusCard>
        )}
      </FadeIn>
      {!!d.error && <ErrorState text={d.error} />}
      {d.bondProblem && (
        <GlassCard tone="error">
          <T.Caption>Repair forgets this phone's old pairing and pairs again. Hold the display's BOOT button for 3 seconds first if it already has a phone paired, then type the 6-digit code it shows.</T.Caption>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }}>
            <PrimaryButton small title="Repair pairing" onPress={() => act('repair', async () => { await dev.repair(); })} />
            <SecondaryButton small title="Open Bluetooth settings" onPress={() => dev.openBluetoothSettings()} />
          </View>
        </GlassCard>
      )}
      {d.paired && d.state === 'no_permission' && (
        <GlassCard tone="warning">
          <T.Strong>Bluetooth permission needed</T.Strong>
          <T.Caption style={{ marginTop: 4 }}>Meow Island needs the “Nearby devices” permission (Android 11 and older: Location) to talk to your display. Your pairing is kept.</T.Caption>
          <View style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}><PrimaryButton small title="Allow Nearby devices" onPress={() => act('perm', async () => { await reconnect(); })} /></View>
        </GlassCard>
      )}
      {!!note && <T.Caption style={{ marginBottom: spacing.md, paddingHorizontal: spacing.xs }}>{note}</T.Caption>}

      {!d.paired && <PairingCard d={d} found={found} scan={scan} act={act} allow={ensurePermission} />}

      {d.paired && (
        <FadeIn index={1}>
          <GlassCard>
            <T.Title>Display content</T.Title>
            <T.Caption>Choose what the display shows. The BOOT button on the display cycles the same screens, and the clock is always available.</T.Caption>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md }}>
              {SCREENS.map((sc) => {
                const on = d.screen === sc.id;
                return (
                  <PressableScale key={sc.id} accessibilityRole="radio" accessibilityLabel={sc.name} accessibilityState={{ selected: on, disabled: !d.ready }} disabled={!d.ready} onPress={() => act('screen', () => dev.setScreen(sc.id))}
                    style={{ width: compact ? '46%' : '31%', flexGrow: 1, minHeight: 84, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: on ? colors.primarySoft : colors.elevated, borderWidth: 1.5, borderColor: on ? colors.primary : colors.border }}>
                    <View style={{ position: 'absolute', top: 8, right: 8 }}><Checkbox checked={on} size={18} /></View>
                    <Icon name={SCREEN_ICON[sc.id]} size={24} color={on ? colors.primary : colors.textMuted} />
                    <Text style={{ textAlign: 'center', color: on ? colors.text : colors.textMuted, fontWeight: '700', fontSize: 12 }}>{sc.name}</Text>
                  </PressableScale>
                );
              })}
            </View>
            <T.Caption style={{ marginTop: spacing.md }}>{SCREENS[d.screen].hint}</T.Caption>
            <T.Caption style={{ marginTop: spacing.xs }}>{d.ready ? (d.stepsFresh ? 'Steps are up to date. ' : 'Steps are not on the display yet: turn on the Step counter in the Health tab. ') + (d.musicFresh ? 'Music is syncing.' : '') : 'Connect to the display to change its screen.'}</T.Caption>
            <T.Caption style={{ marginTop: spacing.xs }}>The display shows what Meow Island already knows: steps from the Health tab, what is playing (needs Notification access, as for the music widget), phone screen time (needs Usage Access) and, if you switch it on below, your newest notifications. Text in non-Latin scripts cannot be drawn by the display and is simplified or left out.</T.Caption>
          </GlassCard>
        </FadeIn>
      )}

      {d.paired ? <DeviceExtrasCards ready={d.ready} openGallery={() => go('device/gallery')} /> : <PhotoGalleryCard ready={false} openGallery={() => go('device/gallery')} />}

      {!!d.diag && (
        <GlassCard>
          <Pressable accessibilityRole="button" onPress={() => setShowLog(!showLog)} style={{ minHeight: 44, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon name="bug" size={18} color={colors.primary} /><T.Strong style={{ color: colors.primary, flex: 1 }}>{showLog ? 'Hide connection log' : 'Show connection log'}</T.Strong>
          </Pressable>
          {showLog && <Text selectable style={{ color: colors.textMuted, fontSize: 11, fontFamily: 'monospace' }}>{d.diag}</Text>}
          {showLog && <T.Caption style={{ marginTop: spacing.sm }}>This shows only Bluetooth steps and status codes (no Wi-Fi details). It is the first thing to send when a connection problem needs investigating.</T.Caption>}
        </GlassCard>
      )}

      {d.paired && <WifiCard d={d} act={act} busy={busy} />}

      <GlassCard>
        <PressableScale accessibilityRole="button" accessibilityLabel="Device help" accessibilityState={{ expanded: showHelp }} onPress={() => setShowHelp(v => !v)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}><Icon name="info" color={colors.primary} size={20} /><T.Title style={{ flex: 1 }}>Device help</T.Title><Icon name="right" color={colors.textMuted} /></PressableScale>
        {showHelp && ['The display has no touch: music shows what is playing but you control playback on the phone.', 'If the phone is away, the display keeps its clock and shows “Phone offline” on the other screens. It reconnects by itself.', 'Lost or sold a phone? Hold the display’s BOOT button 3 seconds to allow a new phone, or 10 seconds to erase all pairing and Wi-Fi.', 'If pairing fails after unpairing, remove the old “MeowIsland-…” entry in Android Bluetooth settings first.'].map((t) => (
          <View key={t} style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}><Icon name="info" size={16} color={colors.primary} /><T.Caption style={{ flex: 1 }}>{t}</T.Caption></View>
        ))}
      </GlassCard>
    </ScreenContainer>
  );
}
