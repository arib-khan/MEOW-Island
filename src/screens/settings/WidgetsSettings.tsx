import React from 'react';
import { Alert } from 'react-native';
import { useTheme } from '../../theme/theme';
import { spacing } from '../../theme/tokens';
import { native } from '../../native';
import { SettingRow, T } from '../../components';
import type { IconName } from '../../components';
import { SettingsPage } from './SettingsPage';

type Kind = 'clock' | 'round' | 'heat' | 'card' | 'music';
const WIDGETS: { kind: Kind; icon: IconName; title: string; desc: string }[] = [
  { kind: 'clock', icon: 'clock', title: 'Clock', desc: 'A clean digital clock' },
  { kind: 'round', icon: 'clock', title: 'Round clock', desc: 'Round face with the cat' },
  { kind: 'heat', icon: 'grid', title: 'Step heatmap', desc: 'Your goal history on the home screen' },
  { kind: 'card', icon: 'steps', title: 'Step goals card', desc: 'Day grid, today’s ring and progress' },
  { kind: 'music', icon: 'music', title: 'Music player', desc: 'Record, live lyrics, progress and a remote' },
];

export default function WidgetsSettings() {
  const { colors } = useTheme();
  const pin = async (kind: Kind) => {
    try {
      const ok = await native.pinWidget(kind);
      if (!ok) Alert.alert('Add it from your home screen', 'Your launcher cannot add widgets from inside an app. Long-press an empty spot on the home screen, tap Widgets, find Meow Island and drag the one you want.');
    } catch (e: any) { Alert.alert('Could not add the widget', String(e?.message ?? e)); }
  };
  return (
    <SettingsPage title="Home screen widgets" subtitle="Add clocks, steps and more">
      <T.Caption style={{ marginBottom: spacing.md }}>Tap a widget to add it. Your launcher will ask where to place it. You can also long-press the home screen, tap Widgets and pick Meow Island.</T.Caption>
      {WIDGETS.map((w) => <SettingRow key={w.kind} icon={w.icon} title={w.title} description={w.desc} onPress={() => pin(w.kind)} trailing={<T.Strong style={{ color: colors.primary }}>Add</T.Strong>} />)}
      <T.Caption style={{ marginTop: spacing.sm }}>The clocks tick on their own. The heatmap and the Step goals card show your own step data and stay empty, with a prompt, until you turn on the matching features in Health. Adding a widget never starts any tracking. Date, battery and steps lines refresh about every 30 minutes (the heatmap more often while steps change).</T.Caption>
    </SettingsPage>
  );
}
