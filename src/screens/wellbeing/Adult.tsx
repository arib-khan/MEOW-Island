import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { radius, spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { wb } from '../../native';
import { useWellbeing } from '../../wellbeing';
import { DEFAULT_BLOCKLIST_URL, isHttps, isIp, normalizeDomain } from '../../core/wellbeing';
import { ChipRow, ErrorState, FeatureToggle, GlassCard, PrimaryButton, SecondaryButton, T, TextField } from '../../components';
import { StateRow, useWbActions, WbPage } from './shared';

/** Adult website filter: local DNS-only VPN, blocklist, allow/block lists and upstream DNS. Behaviour unchanged. */
export default function Adult() {
  const { colors } = useTheme();
  const { adult, adultStatus, setAdult, refresh } = useWellbeing();
  const a = useWbActions();
  const [allowTxt, setAllowTxt] = useState(''); const [blockTxt, setBlockTxt] = useState('');
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState('');

  const updateList = async () => {
    setBusy('list'); setMsg('');
    try { const n = await wb.updateAdultBlocklist(adult.blocklistUrl); setMsg(`Blocklist updated: ${n.toLocaleString()} domains.`); await refresh(); }
    catch (e: any) { setMsg('Update failed: ' + String(e?.message ?? e) + '. The previous list is still in use.'); } finally { setBusy(''); }
  };
  const addDomain = (kind: 'allow' | 'block', txt: string, clear: () => void) => {
    const d = normalizeDomain(txt); if (!d) { Alert.alert('Not a website address', 'Enter something like example.com'); return; }
    if (!adult[kind].includes(d)) setAdult({ ...adult, [kind]: [...adult[kind], d] }); clear();
  };

  return (
    <WbPage title="Adult website filter" subtitle="Block known adult sites on this phone">
      <GlassCard>
        <FeatureToggle icon="shield" label="Block known adult websites" hint="Works in browsers and other apps by filtering website lookups on this phone." value={adult.enabled} onChange={a.toggleAdult} disabled={a.busy === 'vpn'} />
        <StateRow label="Status" tone={a.adultState.tone} chip={a.adultState.t} />
        {!!a.msg && <ErrorState text={a.msg} />}
        {adult.enabled && !!adultStatus?.error && <ErrorState text={adultStatus.error} />}
        {adultStatus?.privateDns === 'hostname' && <ErrorState text="Private DNS is set to a specific provider in Android settings. Android then sends lookups there directly, past this filter. Switch Private DNS to Automatic or Off (Settings → Network → Private DNS) for the filter to work." />}
        {adult.enabled && !adultStatus?.running && adultStatus?.otherVpn && <ErrorState text="Another VPN app is active. Android allows only one VPN at a time, so this filter cannot run while it is on. Meow Island never replaces another VPN by itself." />}
        {adult.enabled && !adultStatus?.running && !adultStatus?.permission && <View style={{ alignSelf: 'flex-start', marginVertical: spacing.sm }}><PrimaryButton small title="Grant VPN permission" onPress={() => a.toggleAdult(true)} /></View>}
        {adultStatus && <T.Caption>{`Blocked lookups: ${adultStatus.blockedToday} today · ${adultStatus.blockedTotal} total. Only counts are kept, never the sites. Blocklist: ${adultStatus.listCount.toLocaleString()} domains (${adultStatus.listUpdatedAt ? 'updated ' + new Date(adultStatus.listUpdatedAt).toLocaleDateString() : 'bundled with the app'}).`}</T.Caption>}
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }}>
          <SecondaryButton small icon="refresh" title={busy === 'list' ? 'Updating…' : 'Update blocklist'} disabled={busy === 'list'} onPress={updateList} />
          <SecondaryButton small title="Android VPN settings" onPress={() => wb.openVpnSettings()} />
        </View>
        {!!msg && <T.Caption style={{ marginTop: spacing.sm }}>{msg}</T.Caption>}
        <FeatureToggle label="Show “Blocked” on the island" hint="At most once every 20 seconds." value={adult.notify} onChange={(v) => setAdult({ ...adult, notify: v })} />
      </GlassCard>

      <GlassCard>
        <T.Title>Where lookups for other sites go</T.Title>
        <ChipRow wrap value={adult.upstream} onChange={(k) => setAdult({ ...adult, upstream: k as any })} items={[{ k: 'system', label: 'My network’s DNS' }, { k: 'cloudflare', label: 'Cloudflare family' }, { k: 'custom', label: 'Custom' }]} />
        {adult.upstream === 'custom' && <TextField label="DNS server address" value={adult.customDns} onChangeText={(v) => setAdult({ ...adult, customDns: isIp(v) || v === '' || /^[0-9a-fA-F:.]*$/.test(v) ? v : adult.customDns })} placeholder="9.9.9.9" keyboardType="numbers-and-punctuation" autoCapitalize="none" />}
        <T.Caption>{adult.upstream === 'cloudflare' ? 'Cloudflare’s “family” resolver (1.1.1.3) also filters adult sites on its side, an extra layer. Your lookups for other sites then go to Cloudflare.' : adult.upstream === 'system' ? 'Your normal DNS is kept, so nothing changes about who sees your lookups.' : 'Lookups for allowed sites go to the server you enter.'}</T.Caption>
      </GlassCard>

      <GlassCard>
        <T.Title>Your lists</T.Title>
        <TextField label="Always allow a website" value={allowTxt} onChangeText={setAllowTxt} placeholder="example.com" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        <View style={{ alignSelf: 'flex-start' }}><SecondaryButton small title="Add to allow list" onPress={() => addDomain('allow', allowTxt, () => setAllowTxt(''))} /></View>
        <TextField label="Always block a website" value={blockTxt} onChangeText={setBlockTxt} placeholder="example.com" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        <View style={{ alignSelf: 'flex-start' }}><SecondaryButton small title="Add to block list" onPress={() => addDomain('block', blockTxt, () => setBlockTxt(''))} /></View>
        {([['allow', 'Allowed'], ['block', 'Blocked by you']] as const).map(([k, l]) => adult[k].length > 0 && (
          <View key={k} style={{ marginTop: spacing.md }}><T.Strong>{l}</T.Strong>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs }}>
              {adult[k].map((d) => <Pressable key={d} accessibilityRole="button" accessibilityLabel={`Remove ${d}`} onPress={() => setAdult({ ...adult, [k]: adult[k].filter((x) => x !== d) })} style={{ backgroundColor: colors.elevated, borderRadius: radius.pill, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.text }}>{d}  ✕</Text></Pressable>)}
            </View>
          </View>
        ))}
      </GlassCard>

      <GlassCard>
        <T.Title>Blocklist source</T.Title>
        <TextField label="Blocklist source (https only)" value={adult.blocklistUrl} onChangeText={(v) => setAdult({ ...adult, blocklistUrl: v })} maxLength={300} keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        {!isHttps(adult.blocklistUrl) && <T.Caption>Not a valid https address; the default source will be used.</T.Caption>}
        {adult.blocklistUrl !== DEFAULT_BLOCKLIST_URL && <View style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}><SecondaryButton small title="Use the default source" onPress={() => setAdult({ ...adult, blocklistUrl: DEFAULT_BLOCKLIST_URL })} /></View>}
        <T.Caption style={{ marginTop: spacing.md }}>Honest limits: this blocks the websites’ names, so it cannot catch every adult site, anything that connects by raw IP address, an app that brings its own encrypted DNS, new domains that are not on the list yet, cached pages, or explicit images and videos inside apps and on sites that are not on the list. Another VPN, or Private DNS set to a specific provider, replaces it (Android runs one VPN at a time). The popular community list it uses is the StevenBlack “porn” hosts list (MIT licence) plus the adult-only domain endings .xxx .porn .adult .sex. A blocked site simply fails to load: a DNS filter cannot show a friendly page for secure (https) sites. Nothing is logged except how many lookups were blocked.</T.Caption>
      </GlassCard>
    </WbPage>
  );
}
