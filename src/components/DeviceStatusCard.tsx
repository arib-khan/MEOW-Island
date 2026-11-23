import React from 'react';
import { Text, View } from 'react-native';
import { colors, radius, spacing, toneColor, typography } from '../theme/tokens';
import { DeviceState, deviceBadge, deviceTone } from '../core/device';
import { GlassCard, StatusBadge, T } from './Base';
import { CatMascot } from './Graphics';
import { Icon } from './Icon';

/** Hero card of the Device screen: a little display in the colour of the connection state, its name, address, firmware and status. */
export function DeviceStatusCard({ d, children }: { d: DeviceState; children?: React.ReactNode }) {
  const tone = deviceTone(d); const c = toneColor[tone];
  const live = tone === 'success';
  return (
    <GlassCard elevated tone={tone === 'muted' ? undefined : tone} style={{ alignItems: 'center', paddingTop: spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Icon name="radio" size={26} color={live ? c.fg : colors.border} />
        <View accessibilityLabel="Meow Island display" style={{ width: 116, height: 96, borderRadius: radius.lg, borderWidth: 3, borderColor: c.fg, borderStyle: tone === 'accent' ? 'dashed' : 'solid', backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', shadowColor: c.fg, shadowOpacity: live ? 0.6 : 0, shadowRadius: 14, elevation: live ? 8 : 0 }}>
          <View style={{ opacity: live ? 1 : 0.45 }}><CatMascot size={62} sleeping={!live} /></View>
        </View>
        <Icon name="radio" size={26} color={live ? c.fg : colors.border} />
      </View>
      <Text style={[typography.heading, { color: colors.text, marginTop: spacing.lg }]}>{d.name || 'Meow Island'}</Text>
      {!!d.address && <T.Caption style={{ marginTop: 2 }}>{d.address}{d.fw ? ` · Firmware ${d.fw}` : ''}</T.Caption>}
      <View style={{ marginTop: spacing.md }}><StatusBadge tone={tone} label={deviceBadge(d)} /></View>
      {children}
    </GlassCard>
  );
}
