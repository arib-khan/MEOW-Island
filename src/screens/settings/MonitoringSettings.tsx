import React from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { native, usePerms } from '../../native';
import { useConfig } from '../../config';
import { useNav } from '../../nav';
import { FeatureToggle, GlassCard, PrimaryButton, SecondaryButton, SettingRow, StatusBadge, StepperRow, T } from '../../components';
import { SettingsPage } from './SettingsPage';

export default function MonitoringSettings() {
  const { cfg, update } = useConfig();
  const p = usePerms();
  const { go } = useNav();
  return (
    <SettingsPage title="App monitoring" subtitle="Choose apps to track">
      <GlassCard>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T.Title>Screen Time Guardian</T.Title><StatusBadge tone={p.usage ? 'success' : 'error'} label={p.usage ? 'Usage access on' : 'Usage access off'} /></View>
        <FeatureToggle icon="shield" label="Enable monitoring" hint="Island feedback when you stay in an app past its daily limit." value={cfg.guardEnabled} onChange={(v) => update({ guardEnabled: v })} />
        <StepperRow label="Remind every" value={cfg.remindMin} min={1} max={30} step={1} unit=" min" onChange={(v) => update({ remindMin: v })} />
        {!p.usage && <View style={{ alignSelf: 'flex-start', marginTop: spacing.sm }}><PrimaryButton small title="Grant Usage Access" onPress={() => native.requestUsageAccess()} /></View>}
      </GlassCard>
      <SettingRow icon="grid" title="Monitored apps" description={cfg.limits.length ? `${cfg.limits.length} app${cfg.limits.length === 1 ? '' : 's'} with a daily limit` : 'No apps selected yet'} onPress={() => go('screentime')} />
      <View style={{ marginTop: spacing.sm }}><SecondaryButton icon="plus" title="Add apps" onPress={() => go('screentime/apps')} /></View>
    </SettingsPage>
  );
}
