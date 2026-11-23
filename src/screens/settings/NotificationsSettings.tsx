import React from 'react';
import { spacing } from '../../theme/tokens';
import { View } from 'react-native';
import { native, usePerms } from '../../native';
import { useConfig } from '../../config';
import { FeatureToggle, GlassCard, PrimaryButton, StatusBadge, StepperRow, T, TextField } from '../../components';
import { SettingsPage } from './SettingsPage';

export default function NotificationsSettings() {
  const { cfg, update } = useConfig();
  const p = usePerms();
  return (
    <SettingsPage title="Notifications" subtitle="Island and reminder alerts">
      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T.Title>On the island</T.Title><StatusBadge tone={p.listener ? 'success' : 'warning'} label={p.listener ? 'Access granted' : 'Needs access'} /></View>
        <FeatureToggle icon="bell" label="Notification previews" hint="Show other apps’ notifications on the island." value={cfg.notifEnabled} onChange={(v) => update({ notifEnabled: v })} />
        <FeatureToggle label="Show notification text" hint="Off = only “New notification” (privacy)." value={cfg.notifPreview} onChange={(v) => update({ notifPreview: v })} />
        {!p.listener && <View style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}><PrimaryButton small title="Grant Notification access" onPress={() => native.requestNotificationAccess()} /></View>}
      </GlassCard>
      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T.Title>Reminder alerts</T.Title><StatusBadge tone={p.notif ? 'success' : 'error'} label={p.notif ? 'Allowed' : 'Blocked'} /></View>
        <T.Caption style={{ marginVertical: spacing.sm }}>Reminders and timers are delivered as Android notifications (Android 13+ asks permission). Exact alarms let them fire at the exact minute.</T.Caption>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {!p.notif && <PrimaryButton small title="Open notification settings" onPress={() => native.openNotificationSettings()} />}
          {!p.exact && <PrimaryButton small title="Allow exact alarms" onPress={() => native.requestExactAlarm()} />}
        </View>
      </GlassCard>
      <GlassCard>
        <T.Title>Screen-time feedback</T.Title>
        <TextField label="Over-limit emoji" value={cfg.angry} onChangeText={(v) => update({ angry: v })} maxLength={4} />
        <TextField label="Leaving-app emoji" value={cfg.happy} onChangeText={(v) => update({ happy: v })} maxLength={4} />
        <TextField label="Warning text" value={cfg.warnText} onChangeText={(v) => update({ warnText: v })} maxLength={40} />
        <StepperRow label="Remind every" value={cfg.remindMin} min={1} max={30} step={1} unit=" min" onChange={(v) => update({ remindMin: v })} />
        <StepperRow label="Happy emoji duration" value={cfg.happyMs / 1000} min={1} max={10} step={1} unit=" s" onChange={(v) => update({ happyMs: v * 1000 })} />
        <T.Caption>While you stay in an app over its limit, the island expands with usage, limit and excess every “Remind every” minutes. It never blocks the app.</T.Caption>
      </GlassCard>
    </SettingsPage>
  );
}
