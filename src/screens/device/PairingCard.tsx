import React from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { dev } from '../../native';
import { DeviceState, Found, signalBars } from '../../core/device';
import { ErrorState, GlassCard, LoadingState, PrimaryButton, SecondaryButton, StatusBadge, T } from '../../components';

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => { const { colors } = useTheme();  return (
  <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, alignItems: 'flex-start' }}>
    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><T.Strong style={{ color: colors.primary, fontSize: 13, lineHeight: 18 }}>{n}</T.Strong></View>
    <T.Body style={{ flex: 1 }}>{children}</T.Body>
  </View>
); };

/** Add-device flow: instructions, scan, results, pair. Shown only while no display is paired. */
export function PairingCard({ d, found, scan, act, allow }: { d: DeviceState; found: Found[]; scan: () => Promise<boolean>; act: (name: string, fn: () => Promise<any>) => void; allow?: () => Promise<boolean> }) {
  const { colors } = useTheme();
  return (
    <GlassCard>
      <T.Title>Add device</T.Title>
      <Step n={1}>Power the display. It shows the clock and advertises as “MeowIsland-…”.</Step>
      <Step n={2}>A new display is ready to pair. If it was paired before, hold its BOOT button for 3 seconds.</Step>
      <Step n={3}>Tap <T.Strong>Find my display</T.Strong> and pick it.</Step>
      <Step n={4}>The display shows a 6-digit code. Type it into Android’s pairing box. Only someone who can see the display can pair.</Step>
      <View style={{ marginTop: spacing.lg }}><PrimaryButton icon="bluetooth" title={d.scanning ? 'Searching…' : 'Find my display'} busy={d.scanning} disabled={d.state === 'pairing'} onPress={() => act('scan', scan)} /></View>
      {d.state === 'bluetooth_off' && <View style={{ marginTop: spacing.md }}><ErrorState text="Bluetooth is off. Turn it on, then search again." action={<SecondaryButton small title="Bluetooth settings" onPress={() => dev.openBluetoothSettings()} />} /></View>}
      {d.state === 'no_permission' && <View style={{ marginTop: spacing.md }}><ErrorState text="Meow Island needs the “Nearby devices” permission (Android 11 and older: Location) to find the display. Tap the button below, or Find my display, and allow it." action={allow ? <SecondaryButton small title="Allow Nearby devices" onPress={() => act('perm', async () => { await allow(); })} /> : undefined} /></View>}
      {d.scanning && <LoadingState label="Looking for Meow Island displays nearby…" />}
      {found.map((f) => (
        <View key={f.address} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.md, marginTop: spacing.sm }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T.Strong>{f.name}</T.Strong>
            <T.Caption>{'Signal ' + '▮'.repeat(signalBars(f.rssi)) + '▯'.repeat(3 - signalBars(f.rssi))}</T.Caption>
            <StatusBadge tone={f.pairingOpen ? 'success' : f.bonded ? 'primary' : 'warning'} label={f.pairingOpen ? 'Ready to pair' : f.bonded ? 'Paired with this phone before' : 'Pairing closed: hold BOOT for 3 s'} />
          </View>
          <PrimaryButton small title={d.state === 'pairing' ? 'Pairing…' : 'Pair'} disabled={d.state === 'pairing' || (!f.pairingOpen && !f.bonded)} onPress={() => act('pair', async () => { await dev.pair(f.address); })} />
        </View>
      ))}
      {!d.scanning && found.length === 0 && d.state === 'unpaired' && !d.error && <T.Caption style={{ marginTop: spacing.md }}>Nothing found yet. Check the display is on, close to the phone, and not already connected to another phone.</T.Caption>}
      {d.state === 'pairing' && <View style={{ marginTop: spacing.md }}>
        <T.Caption>Check the display for a 6-digit code and type it into the Android pairing box. This can take a few seconds to appear. Pairing stops by itself after 90 seconds.</T.Caption>
        <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}><SecondaryButton small title="Cancel pairing" onPress={() => act('cancel', async () => { await dev.cancelPair(); })} /></View>
      </View>}
    </GlassCard>
  );
}
