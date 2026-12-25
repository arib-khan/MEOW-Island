import React from 'react';
import { Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { DeviceState, deviceBadge, deviceTone } from '../core/device';
import { GlassCard, StatusBadge, T } from './Base';
import { CatMascot } from './Graphics';
import { Icon } from './Icon';

/** Hero card of the Device screen: a little display in the colour of the connection state, its name, address, firmware and status. */
export function DeviceStatusCard({ d, children }: { d: DeviceState; children?: React.ReactNode }) {
  const { colors, toneColor } = useTheme();
  const tone = deviceTone(d); const c = toneColor[tone];
  const live = tone === 'success';
  return (
    <GlassCard>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View accessibilityLabel="Meow Island display" style={{ width: 72, height: 64, borderRadius: radius.md, borderWidth: 2, borderColor: c.fg, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' }}>
          <CatMascot size={40} sleeping={!live} />
        </View>
        <View style={{ flex: 1 }}>
          <T.Title>{d.name || 'Meow Island'}</T.Title>
          {!!d.fw && <T.Caption>Firmware {d.fw}</T.Caption>}
          <View style={{ marginTop: spacing.xs }}><StatusBadge tone={tone} label={deviceBadge(d)} /></View>
        </View>
      </View>
      {!!d.address && <T.Caption style={{ marginTop: spacing.sm }}>{d.address}</T.Caption>}
      {children}
    </GlassCard>
  );
}
