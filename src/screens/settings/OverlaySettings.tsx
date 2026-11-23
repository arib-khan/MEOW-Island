import React from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { native, usePerms } from '../../native';
import { useConfig } from '../../config';
import { ChipRow, GlassCard, PrimaryButton, StatusBadge, T } from '../../components';
import { SettingsPage } from './SettingsPage';

export default function OverlaySettings() {
  const { cfg, update } = useConfig();
  const p = usePerms();
  const pickLayer = (k: string) => {
    if (k === 'standard') return update({ layer: 'standard' });
    update({ layer: 'topmost' });
    if (!p.a11y) Alert.alert('Use the topmost layer?', 'Android only lets an app draw above the status bar and navigation bar through an accessibility overlay window. Turning this on enables a Meow Island accessibility service that exists ONLY to hold the island window. It does not read your screen, watch what you do, receive events or collect any data. Android will show a standard warning for accessibility services. You can switch back to the standard layer at any time.', [
      { text: 'Not now', style: 'cancel', onPress: () => update({ layer: 'standard' }) },
      { text: 'Open accessibility settings', onPress: () => native.requestAccessibility() },
    ]);
  };
  return (
    <SettingsPage title="Overlay layer" subtitle="Manage overlay and permissions">
      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}><T.Strong>Display over other apps</T.Strong><StatusBadge tone={p.overlay ? 'success' : 'error'} label={p.overlay ? 'Granted' : 'Not granted'} /></View>
        {!p.overlay && <View style={{ alignSelf: 'flex-start', marginBottom: spacing.md }}><PrimaryButton small title="Grant permission" onPress={() => native.requestOverlay()} /></View>}
        <T.Title>Layer</T.Title>
        <ChipRow wrap value={cfg.layer} onChange={pickLayer} items={[{ k: 'topmost', label: 'Topmost' }, { k: 'standard', label: 'Standard' }]} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: spacing.sm }}><T.Body>Accessibility layer service</T.Body><StatusBadge tone={p.a11y ? 'success' : 'muted'} label={p.a11y ? 'Enabled' : 'Not enabled'} /></View>
        <T.Caption>{cfg.layer === 'topmost'
          ? (p.a11y ? 'Active: the island is drawn above the status bar and navigation bar, even over the clock and icons.' : 'Waiting: until the service is enabled in Android settings the island uses the standard layer, which Android draws BELOW the status-bar icons.')
          : 'Standard: Android draws the clock and icons over the island. Needs only “Display over other apps”.'}</T.Caption>
        {cfg.layer === 'topmost' && !p.a11y && <View style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}><PrimaryButton small title="Open accessibility settings" onPress={() => native.requestAccessibility()} /></View>}
        <T.Caption style={{ marginTop: spacing.md }}>The service is inert: no events, no screen content, no gestures, no data. Some phones list it as restricted when installed from a file: open App info → ⋮ → Allow restricted settings first. Android still keeps a few things above any app window (for example some system dialogs).</T.Caption>
      </GlassCard>
    </SettingsPage>
  );
}
