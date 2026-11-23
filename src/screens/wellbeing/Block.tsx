import React from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { wb } from '../../native';
import { useWellbeing } from '../../wellbeing';
import { FeatureToggle, GlassCard, SecondaryButton, StepperRow, T } from '../../components';
import { StateRow, useWbActions, WbPage } from './shared';

/** Block Reels & Shorts: per-app switches, strict mode, auto-leave and the PIN that guards these settings. */
export default function Block() {
  const { shorts, status, setShorts, refresh, askPin } = useWellbeing();
  const a = useWbActions();
  const b = shorts.block;
  const setB = (p: Partial<typeof b>) => setShorts({ ...shorts, block: { ...b, ...p } });

  const pinFlow = async () => {
    if (status?.hasPin) {
      Alert.alert('PIN', 'Remove the PIN? Anyone using your phone could then turn the blockers off.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove PIN', style: 'destructive', onPress: async () => {
        const p = await askPin('Enter your current PIN to remove it.'); if (p == null) return;
        try { await wb.clearPin(p); await refresh(); } catch (e: any) { Alert.alert('Could not remove PIN', String(e?.message ?? e)); } } }]);
      return;
    }
    const p1 = await askPin('Choose a PIN (4 to 8 digits). You will need it to turn blocking off or relax strict mode.'); if (p1 == null) return;
    const p2 = await askPin('Type the same PIN again to confirm.'); if (p2 == null) return;
    if (p1 !== p2) { Alert.alert('PINs do not match', 'Nothing was changed.'); return; }
    try { await wb.setPin(p1); await refresh(); } catch (e: any) { Alert.alert('Could not set PIN', String(e?.message ?? e)); }
  };

  return (
    <WbPage title="Block Reels & Shorts" subtitle="Cover the short-video feeds with a shield">
      <GlassCard>
        <T.Caption>Only the short-video feeds are covered. Chats, search, subscriptions, regular YouTube videos and the rest of both apps keep working.</T.Caption>
        <FeatureToggle icon="film" label="Block Instagram Reels" value={b.ig} onChange={(v) => { setB({ ig: v }); a.needsGuard(v, 'Blocking needs the guard to detect the Reels feed.'); }} />
        <FeatureToggle icon="film" label="Block YouTube Shorts" value={b.yt} onChange={(v) => { setB({ yt: v }); a.needsGuard(v, 'Blocking needs the guard to detect the Shorts feed.'); }} />
        {(b.ig || b.yt) && <View>
          <FeatureToggle label="Strict mode" hint="No pause button and no timeout: the block screen stays for as long as the feed is open." value={b.strict} onChange={(v) => setB({ strict: v })} />
          <FeatureToggle label="Also steer me out of the feed" hint="Taps the app’s Home tab, then Back, then the Android home screen if the feed is still open. Stops audio playing behind the block screen." value={b.autoLeave} onChange={(v) => setB({ autoLeave: v })} />
          {!b.strict && <StepperRow label="“Pause” lasts" value={b.pauseMin} min={1} max={60} step={1} unit=" min" onChange={(v) => setB({ pauseMin: v })} />}
        </View>}
      </GlassCard>
      <GlassCard>
        <T.Title>PIN</T.Title>
        <StateRow label="PIN for changing these settings" tone={status?.hasPin ? 'success' : 'muted'} chip={status?.hasPin ? 'Set' : 'Not set'} />
        <View style={{ alignSelf: 'flex-start', marginTop: spacing.xs }}><SecondaryButton small icon="lock" title={status?.hasPin ? 'Remove PIN' : 'Set a PIN'} onPress={pinFlow} /></View>
        <T.Caption style={{ marginTop: spacing.md }}>What this can and cannot do: Instagram and YouTube do not offer a switch to remove their short-video feeds, so Meow Island covers the feed with a full-screen shield and leaves it only when you do. It follows what the apps show on screen, so an app update that renames its internal screens can make detection stop working until Meow Island is updated: the Status card and the detection log show when that happens. The PIN only slows down impulsive changes. Anyone with your unlocked phone can still switch the guard off in Android settings or uninstall the app.</T.Caption>
        {!!status && status.shieldToday > 0 && <T.Caption style={{ marginTop: spacing.sm }}>{`The shield appeared ${status.shieldToday} time${status.shieldToday === 1 ? '' : 's'} today.`}</T.Caption>}
      </GlassCard>
    </WbPage>
  );
}
