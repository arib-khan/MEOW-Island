import React from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { spacing } from '../../theme/tokens';
import { CatMascot, GlassCard, SettingRow, T } from '../../components';
import { SettingsPage } from './SettingsPage';

const CREDITS = [
  ['Expo and React Native', 'App framework'],
  ['Lucide', 'Icons (ISC licence)'],
  ['react-native-svg', 'Vector drawing (MIT licence)'],
  ['StevenBlack hosts list', 'Adult website blocklist (MIT licence)'],
  ['LRCLIB', 'Optional synced lyrics lookup'],
];

export default function AboutSettings() {
  const version = Constants.expoConfig?.version ?? '0.1.0';
  return (
    <SettingsPage title="About" subtitle="Version, credits and licence">
      <GlassCard elevated style={{ alignItems: 'center' }}>
        <CatMascot size={96} />
        <T.Title style={{ marginTop: spacing.sm }}>Meow Island</T.Title>
        <T.Caption>Version {version}</T.Caption>
        <T.Caption style={{ textAlign: 'center', marginTop: spacing.sm }}>Your pocket-sized companion. Step counts, goals, history and reminders stay on this phone: no account, no cloud, no analytics.</T.Caption>
      </GlassCard>
      <GlassCard>
        <T.Title>Licence</T.Title>
        <T.Caption style={{ marginTop: spacing.xs }}>Released under the PolyForm Noncommercial License 1.0.0. Personal, educational, research and hobby use is allowed; commercial use needs a separate licence from the author. See the LICENSE and THIRD_PARTY_NOTICES files in the project.</T.Caption>
      </GlassCard>
      <T.Title style={{ marginVertical: spacing.sm }}>Credits</T.Title>
      {CREDITS.map(([t, d], i) => <SettingRow key={t} icon="info" title={t} description={d} first={i === 0 ? undefined : false} last={i === CREDITS.length - 1 ? undefined : false} />)}
    </SettingsPage>
  );
}
