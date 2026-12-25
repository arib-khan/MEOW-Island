import React from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { useConfig } from '../../config';
import { ErrorState, FeatureToggle, GlassCard, SecondaryButton, SegmentedControl, T } from '../../components';
import { IslandPreview } from '../../components/IslandPreview';
import { SettingsPage, Swatches } from './SettingsPage';

const BG = ['#000000', '#16102A', '#2D1B69', '#0B3D2E', '#4A1A33', '#FFFFFF'];
const FG = ['#FFFFFF', '#E6DEFF', '#B79CFF', '#FF9EC7', '#5BD68A', '#000000'];

export default function AppearanceSettings() {
  const { preference, setPreference, error } = useTheme();
  const { cfg, update, reset } = useConfig();
  const confirmReset = () => Alert.alert('Reset appearance?', 'Size, colours, animation and emoji go back to defaults. Position, monitored apps and reminders are kept.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: reset }]);
  return (
    <SettingsPage title="Appearance" subtitle="App theme and island style">
      <GlassCard>
        <T.Title>App theme</T.Title>
        <T.Caption style={{ marginVertical: spacing.sm }}>Choose light, dark, or follow your phone’s appearance. The island’s colours remain independent.</T.Caption>
        <SegmentedControl value={preference} onChange={setPreference} items={[{ k: 'system', label: 'System' }, { k: 'light', label: 'Light' }, { k: 'dark', label: 'Dark' }]} />
        {!!error && <ErrorState text={error} />}
      </GlassCard>
      <T.Title>Island appearance</T.Title>
      <GlassCard><IslandPreview cfg={cfg} running playing={false} title="Meow Island" /></GlassCard>
      <GlassCard>
        <T.Title>Background</T.Title>
        <Swatches label="Background" list={BG} value={cfg.bg} onPick={(c) => update({ bg: c })} />
        <T.Title>Text</T.Title>
        <Swatches label="Text" list={FG} value={cfg.fg} onPick={(c) => update({ fg: c })} />
        <FeatureToggle icon="cat" label="Cat ears" hint="Two tiny ears on top of the pill." value={cfg.ears} onChange={(v) => update({ ears: v })} />
      </GlassCard>
      <View style={{ marginTop: spacing.xs }}><SecondaryButton title="Reset appearance to defaults" icon="refresh" onPress={confirmReset} /></View>
    </SettingsPage>
  );
}
