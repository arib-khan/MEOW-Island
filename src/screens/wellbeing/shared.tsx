import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { wb, wellbeingAvailable } from '../../native';
import { useWellbeing } from '../../wellbeing';
import { AppHeader, GlassCard, LoadingState, ScreenContainer, StatusBadge, T } from '../../components';
import type { Tone } from '../../theme/tokens';

/** Polls native state while a Wellbeing page is open (the same 4 s refresh the old single screen used). */
export function useWbPolling() {
  const { refresh } = useWellbeing();
  useEffect(() => { refresh(); const id = setInterval(refresh, 4000); return () => clearInterval(id); }, [refresh]);
}

/** Header + build / loading guards shared by every Wellbeing page. */
export function WbPage({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const { ready } = useWellbeing();
  useWbPolling();
  const header = <AppHeader icon="leaf" title={title} subtitle={subtitle} />;
  if (!wellbeingAvailable) return <ScreenContainer header={header}><GlassCard><T.Title>Needs the latest build</T.Title><T.Caption>This APK was built before the Wellbeing features were added. Run the prebuild again and rebuild the app.</T.Caption></GlassCard></ScreenContainer>;
  if (!ready) return <ScreenContainer header={header}><LoadingState label="Loading…" /></ScreenContainer>;
  return <ScreenContainer header={header}>{children}</ScreenContainer>;
}

export const StateRow = ({ label, chip, tone }: { label: string; chip: string; tone: Tone }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, gap: spacing.md }}><T.Body style={{ flex: 1 }}>{label}</T.Body><StatusBadge tone={tone} label={chip} /></View>
);

/** Shared actions for the accessibility guard and the local-VPN adult filter. The prompts and checks are exactly the original ones. */
export function useWbActions() {
  const { shorts, adult, status, adultStatus, setAdult, refresh, askPin } = useWellbeing();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const guardOn = !!status?.serviceEnabled;

  const askGuard = (why: string) => Alert.alert('Turn on the Reels & Shorts guard?', `${why}\n\nAndroid requires you to switch it on yourself: Settings → Accessibility → Meow Island Reels & Shorts guard. It only looks inside Instagram and YouTube, only for the video-feed screen, and nothing leaves your phone. If Android says “restricted setting”, open App info → ⋮ → Allow restricted settings first.`, [{ text: 'Not now', style: 'cancel' }, { text: 'Open accessibility settings', onPress: () => wb.requestShortsGuard() }]);
  const needsGuard = (on: boolean, why: string) => { if (on && !guardOn) askGuard(why); };

  const toggleAdult = async (on: boolean) => {
    setMsg('');
    if (!on) { await setAdult({ ...adult, enabled: false }); return; }
    setBusy('vpn');
    try {
      const has = await wb.hasVpnPermission();
      if (!has) {
        const granted = await new Promise<boolean>((res) => Alert.alert('Allow a local VPN?', 'The filter works as a VPN that stays on your phone. It only sees DNS lookups (the “what is this website’s address?” step), checks them against the blocklist and forwards the rest unchanged. No traffic goes through any server of ours. Android will now ask you to confirm.', [{ text: 'Cancel', style: 'cancel', onPress: () => res(false) }, { text: 'Continue', onPress: () => res(true) }]));
        if (!granted || !(await wb.requestVpnPermission())) { setMsg('VPN permission was not granted, so the filter is still off.'); return; }
      }
      await setAdult({ ...adult, enabled: true });
    } catch (e: any) { setMsg(String(e?.message ?? e)); } finally { setBusy(''); }
  };

  const adultState: { t: string; tone: Tone } = !adult.enabled ? { t: 'Off', tone: 'muted' } : adultStatus?.running ? { t: 'Active', tone: 'success' } : { t: 'Not running', tone: 'warning' };
  const b = shorts.block;
  const blockState: { t: string; tone: Tone } = !(b.ig || b.yt) ? { t: 'Off', tone: 'muted' } : status?.blockingActive ? { t: b.strict ? 'Active · strict' : 'Active', tone: 'success' } : { t: 'Waiting for accessibility', tone: 'warning' };
  return { busy, setBusy, msg, setMsg, guardOn, askGuard, needsGuard, toggleAdult, adultState, blockState, refresh, askPin };
}
