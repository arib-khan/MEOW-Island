import React from 'react';
import { Image, Text, View } from 'react-native';
import { radius, spacing, Tone } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { AppInfo } from '../native';
import { T, UsageProgressBar } from './Base';

/** Real launcher icon when we have it, otherwise a letter tile (never a made-up logo). */
export function AppIcon({ app, name, size = 40 }: { app?: AppInfo; name?: string; size?: number }) {
  const { colors } = useTheme();
  if (app?.icon) return <Image source={{ uri: 'data:image/png;base64,' + app.icon }} style={{ width: size, height: size, borderRadius: size * 0.26 }} />;
  return <View style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.primary, fontWeight: '800', fontSize: size * 0.42 }}>{(name ?? app?.name ?? '?').trim().charAt(0).toUpperCase()}</Text></View>;
}

/** One row of the usage breakdown: icon, app name, time and a bar relative to `max`. */
export function AppUsageCard({ app, name, label, value, max, tone = 'primary', trailing }: { app?: AppInfo; name: string; label: string; value: number; max: number; tone?: Tone; trailing?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
      <AppIcon app={app} name={name} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}><T.Strong numberOfLines={1} style={{ flex: 1, marginRight: spacing.sm }}>{name}</T.Strong><T.Caption>{label}</T.Caption></View>
        <UsageProgressBar value={Math.max(value, max * 0.03)} max={max} tone={tone} height={6} />
      </View>
      {trailing}
    </View>
  );
}
