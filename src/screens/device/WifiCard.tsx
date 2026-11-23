import React, { useState } from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { dev } from '../../native';
import { DeviceState, wifiProblem, wifiText } from '../../core/device';
import { ErrorState, FeatureToggle, GlassCard, LoadingState, PrimaryButton, SecondaryButton, StatusBadge, T, TextField } from '../../components';

/** Wi-Fi for the display. The password leaves this screen the moment it is sent and is never stored by the app. */
export function WifiCard({ d, act, busy }: { d: DeviceState; act: (name: string, fn: () => Promise<any>) => void; busy: string }) {
  const [ssid, setSsid] = useState(''); const [pass, setPass] = useState(''); const [showPass, setShowPass] = useState(false);
  const [wifiSent, setWifiSent] = useState(false);
  const [note, setNote] = useState('');
  const problem = ssid || pass ? wifiProblem(ssid, pass) : null;
  const sendWifi = () => act('wifi', async () => {
    const p = wifiProblem(ssid, pass); if (p) { setNote(p); return; }
    await dev.setWifi(ssid, pass); setWifiSent(true); setPass('');
  });
  const tone = d.wifiState === 2 ? 'success' : d.wifiState === 1 ? 'primary' : d.wifiState === 3 ? 'error' : 'muted';
  return (
    <GlassCard>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}>
        <T.Title>Wi-Fi</T.Title><StatusBadge tone={tone} label={d.wifiState === 2 ? 'Online' : d.wifiState === 1 ? 'Connecting' : d.wifiState === 3 ? 'Failed' : 'Off'} />
      </View>
      <T.Body style={{ marginTop: spacing.xs }}>{wifiText(d)}</T.Body>
      <T.Caption style={{ marginTop: spacing.xs }}>Optional. With Wi-Fi the display sets its clock from the internet. Without it, the phone sets the clock whenever they connect. The display only works on 2.4 GHz networks.</T.Caption>
      <View style={{ height: spacing.sm }} />
      <TextField label="Network name" value={ssid} onChangeText={(v) => { setSsid(v); setWifiSent(false); setNote(''); }} maxLength={32} autoCapitalize="none" autoCorrect={false} placeholder="Your home Wi-Fi" />
      <TextField label="Password" value={pass} onChangeText={(v) => { setPass(v); setWifiSent(false); setNote(''); }} maxLength={63} secureTextEntry={!showPass} autoCapitalize="none" autoCorrect={false} />
      <FeatureToggle label="Show password" value={showPass} onChange={setShowPass} />
      {!!(problem || note) && <T.Caption style={{ marginBottom: spacing.sm }}>{problem || note}</T.Caption>}
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <PrimaryButton small icon="wifi" title={busy === 'wifi' ? 'Sending…' : 'Send to display'} disabled={!d.ready || !!problem || !ssid || busy === 'wifi'} onPress={sendWifi} />
        {(d.hasWifi || !!d.ssid) && <SecondaryButton small title="Remove Wi-Fi" disabled={!d.ready} onPress={() => act('wifi', async () => { await dev.clearWifi(); setWifiSent(false); })} />}
      </View>
      {wifiSent && d.wifiState === 1 && <LoadingState label="The display is connecting…" />}
      {wifiSent && d.wifiState === 2 && <T.Caption style={{ marginTop: spacing.sm }}>Done. The display saved the network and reconnects by itself after every restart.</T.Caption>}
      {wifiSent && d.wifiState === 3 && <View style={{ marginTop: spacing.sm }}><ErrorState text={(d.wifiReason || 'The display could not join that network.') + ' Check the name and password and try again.'} /></View>}
      {!d.ready && <T.Caption style={{ marginTop: spacing.sm }}>Connect to the display first.</T.Caption>}
      <T.Caption style={{ marginTop: spacing.sm }}>The password goes straight to the display over the encrypted Bluetooth link and is stored only in the display’s own memory. This app does not keep it and the display never sends it back.</T.Caption>
    </GlassCard>
  );
}
