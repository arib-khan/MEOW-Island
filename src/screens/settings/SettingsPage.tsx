import React from 'react';
import { Pressable, View } from 'react-native';
import { radius, spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/theme';
import { AppHeader, ScreenContainer } from '../../components';

/** Wrapper for every Settings sub-page: header with back arrow, scrolling body. */
export function SettingsPage({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return <ScreenContainer header={<AppHeader title={title} subtitle={subtitle} />}>{children}</ScreenContainer>;
}

export function Swatches({ label, list, value, onPick }: { label: string; list: string[]; value: string; onPick: (c: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginVertical: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {list.map((c) => (
          <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${label} ${c}`} accessibilityState={{ selected: value === c }} onPress={() => onPick(c)}
            style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c, borderWidth: value === c ? 3 : 1, borderColor: value === c ? colors.primary : colors.border }} />
        ))}
      </View>
    </View>
  );
}
