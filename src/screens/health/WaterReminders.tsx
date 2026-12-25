import React from 'react';
import { Alert, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { native } from '../../native';
import { useHealth } from '../../health';
import { hhmm } from '../../core/health';
import { ChipRow, FeatureToggle, GhostDangerButton, GlassCard, IconButton, SecondaryButton, StatusBadge, StepperRow, T } from '../../components';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** hh:mm row with − / + in 30 minute steps. */
function TimeRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(0, Math.min(1439, v)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52 }}>
      <T.Body style={{ flex: 1 }}>{label}</T.Body>
      <IconButton icon="minus" label={`Earlier ${label}`} onPress={() => set(value - 30)} size={36} />
      <T.Strong style={{ minWidth: 70, textAlign: 'center' }}>{hhmm(value)}</T.Strong>
      <IconButton icon="plus" label={`Later ${label}`} onPress={() => set(value + 30)} size={36} />
    </View>
  );
}

const askNotifications = async (): Promise<boolean> => { let p = await Notifications.getPermissionsAsync(); if (!p.granted) p = await Notifications.requestPermissionsAsync(); return p.granted; };

/** Water reminders: same schedule logic and consent prompts as before, new layout. */
export function WaterReminders() {
  const { cfg, snap, updateWater, resetWater } = useHealth();
  const w = cfg.water;
  const toggleWater = (on: boolean) => {
    if (!on) return updateWater({ enabled: false });
    Alert.alert('Turn on water reminders?', 'Meow Island will remind you to drink water on the schedule you set, as a notification and/or on the island. This is a simple reminder, not medical advice. Android battery saving can delay reminders by a few minutes.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Turn on', onPress: async () => {
        let n = w.toNotification;
        if (n && !(await askNotifications())) { n = false; Alert.alert('Notifications are blocked', 'Reminders will appear on the island only while it is running. You can allow notifications in Android settings.'); }
        updateWater({ enabled: true, toNotification: n });
      } },
    ]);
  };
  const confirmDeleteSchedule = () => Alert.alert('Delete water schedule?', 'Reminders stop and the schedule goes back to defaults.', [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: resetWater }]);

  return (
    <GlassCard>
      <T.Title>Water reminders</T.Title>
      <FeatureToggle icon="water" label="Remind me to drink water" hint="Independent of step tracking. A simple reminder on your own schedule." value={w.enabled} onChange={toggleWater} />
      {w.enabled && (
        <View>
          <T.Caption style={{ marginTop: spacing.sm }}>Repeat every</T.Caption>
          <ChipRow wrap value={w.intervalMin} onChange={(m) => updateWater({ intervalMin: m })} items={[{ k: 30, label: '30 min' }, { k: 60, label: '1 hour' }, { k: 120, label: '2 hours' }, { k: 180, label: '3 hours' }]} />
          <StepperRow label="Custom interval" value={w.intervalMin} min={15} max={480} step={15} unit=" min" onChange={(v) => updateWater({ intervalMin: v })} />
          <TimeRow label="Start" value={w.startMin} onChange={(v) => updateWater({ startMin: Math.min(v, w.endMin) })} />
          <TimeRow label="End" value={w.endMin} onChange={(v) => updateWater({ endMin: Math.max(v, w.startMin) })} />
          <T.Caption style={{ marginTop: spacing.sm }}>Active days</T.Caption>
          <ChipRow wrap value={null} isOn={(i) => w.days[i as number]} onChange={(i: number) => updateWater({ days: w.days.map((x, j) => (j === i ? !x : x)) })} items={DAYS.map((d, i) => ({ k: i, label: d }))} />
          <FeatureToggle label="Quiet period" hint="No reminders during this window (can cross midnight)." value={w.quietEnabled} onChange={(v) => updateWater({ quietEnabled: v })} />
          {w.quietEnabled && <><TimeRow label="Quiet from" value={w.quietStartMin} onChange={(v) => updateWater({ quietStartMin: v })} /><TimeRow label="Quiet until" value={w.quietEndMin} onChange={(v) => updateWater({ quietEndMin: v })} /></>}
          <FeatureToggle label="Show on the island" value={w.toIsland} onChange={(v) => updateWater({ toIsland: v })} />
          <FeatureToggle label="Send an Android notification" value={w.toNotification} onChange={async (v) => { if (v && !(await askNotifications())) { Alert.alert('Notifications are blocked', 'Allow notifications for Meow Island in Android settings.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => native.openNotificationSettings() }]); return; } updateWater({ toNotification: v }); }} />
          {w.toIsland && !w.toNotification && <T.Caption>Island-only reminders appear only while the island is running.</T.Caption>}
          <StepperRow label="Snooze for" value={w.snoozeMin} min={5} max={60} step={5} unit=" min" onChange={(v) => updateWater({ snoozeMin: v })} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: spacing.sm, flexWrap: 'wrap' }}>
            {w.pausedUntil > Date.now()
              ? <><StatusBadge tone="warning" label={`Paused until ${new Date(w.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`} /><SecondaryButton small title="Resume" onPress={() => updateWater({ pausedUntil: 0 })} /></>
              : <><SecondaryButton small title="Pause 1 hour" onPress={() => updateWater({ pausedUntil: Date.now() + 3600000 })} /><SecondaryButton small title="Pause until tomorrow" onPress={() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0); updateWater({ pausedUntil: d.getTime() }); }} /></>}
          </View>
          <T.Caption>{snap?.water.nextAt ? `Next reminder: ${new Date(snap.water.nextAt).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : 'No reminder is scheduled (check active days and times).'} · Glasses logged today: {snap?.water.glasses ?? 0}</T.Caption>
          <T.Caption style={{ marginTop: spacing.xs }}>Reminders use Android’s battery-friendly alarms, so they can arrive a few minutes late, especially in battery saver. For best results set Meow Island to unrestricted battery.</T.Caption>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.md }}>
            <SecondaryButton small title="Send test reminder" onPress={() => native.waterAction('test')} />
            <SecondaryButton small title="Battery settings" onPress={() => native.openBatterySettings()} />
            <GhostDangerButton small title="Delete schedule" onPress={confirmDeleteSchedule} />
          </View>
        </View>
      )}
    </GlassCard>
  );
}
