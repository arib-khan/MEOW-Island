import React from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { native, usePerms } from '../../native';
import { GlassCard, LoadingState, SecondaryButton, StatusBadge, T } from '../../components';
import { SettingsPage } from './SettingsPage';

export default function PermissionsSettings() {
  const { colors } = useTheme();
  const p = usePerms();
  const perm = (title: string, why: string, ok: boolean, action: () => void) => (
    <View key={title} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }}><T.Strong style={{ flex: 1 }}>{title}</T.Strong><StatusBadge tone={ok ? 'success' : 'error'} label={ok ? 'Granted' : 'Not granted'} /></View>
      <T.Caption>{why}</T.Caption>
      {!ok && <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}><SecondaryButton small title="Open settings" onPress={action} /></View>}
    </View>
  );
  return (
    <SettingsPage title="Permissions" subtitle="What Meow Island needs and why">
      {p.loading ? <LoadingState label="Checking permissions…" /> : <GlassCard>
        {perm('Display over other apps', 'Lets the island pill appear on top of other apps.', p.overlay, native.requestOverlay)}
        {perm('Notifications', 'Needed to deliver reminder and timer notifications (Android 13+).', p.notif, native.openNotificationSettings)}
        {perm('Notification access', 'Separate from the setting above. Lets the island read media playback and preview other apps’ notifications.', p.listener, native.requestNotificationAccess)}
        {perm('Usage Access', 'Needed by Screen Time Guardian and full-screen detection.', p.usage, native.requestUsageAccess)}
        {perm('Exact alarms', 'Lets reminders fire at the exact minute (Android 12+).', p.exact, native.requestExactAlarm)}
        {perm('Unrestricted battery', 'Recommended. Without it some phones stop the island service in the background.', p.battery, native.openBatterySettings)}
        <View style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}><SecondaryButton small icon="refresh" title="Re-check now" onPress={p.refresh} /></View>
      </GlassCard>}
    </SettingsPage>
  );
}
