import React from 'react';
import { RefreshControlProps, ScrollView, StyleProp, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { layout, radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { useInsets } from '../theme/insets';
import { Icon, IconName } from './Icon';
import { IconButton, T } from './Base';
import { PressableScale } from './motion';
import { uiHaptic } from '../native';
import { Tab, TABS, useNav } from '../nav';

/** One restrained app bar. Nested routes use a back action; the main navigation lives in the bottom bar. */
export function AppHeader({ title, subtitle, left, right }: { title: string; subtitle?: string; icon?: IconName; left?: React.ReactNode; right?: React.ReactNode; shortcuts?: boolean }) {
  const { colors } = useTheme();
  const { canBack, back } = useNav();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: layout.headerGutter, paddingVertical: spacing.md, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' }}>
        {canBack ? <IconButton icon="left" label="Back" onPress={back} bg="transparent" /> : left ?? null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={[canBack ? typography.heading : typography.title, { color: colors.text }]}>{title}</Text>
          {!!subtitle && <T.Caption>{subtitle}</T.Caption>}
        </View>
        {right}
      </View>
    </View>
  );
}

export function ScreenContainer({ children, header, refreshControl, contentStyle, scroll = true }: { children: React.ReactNode; header?: React.ReactNode; refreshControl?: React.ReactElement<RefreshControlProps>; contentStyle?: StyleProp<ViewStyle>; scroll?: boolean }) {
  const { canBack } = useNav();
  const { bottom } = useInsets();
  const body: ViewStyle = { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.headerGutter, paddingTop: spacing.lg };
  return (
    <View style={{ flex: 1 }}>
      {header}
      {scroll
        ? <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={refreshControl} contentContainerStyle={[body, { paddingBottom: spacing.xxl + (canBack ? bottom : 0) }, contentStyle]}>{children}</ScrollView>
        : <View style={[body, { flex: 1, paddingBottom: canBack ? bottom : 0 }, contentStyle]}>{children}</View>}
    </View>
  );
}

const TAB_META: Record<Tab, { label: string; icon: IconName }> = {
  home: { label: 'Home', icon: 'home' },
  health: { label: 'Health', icon: 'heart' },
  screentime: { label: 'Screen time', icon: 'hourglass' },
  device: { label: 'Device', icon: 'bluetooth' },
  settings: { label: 'More', icon: 'grid' },
};

export function BottomNavigation() {
  const { colors } = useTheme();
  const { activeTab, go } = useNav();
  const { bottom } = useInsets();
  const { fontScale } = useWindowDimensions();
  return (
    <View accessibilityRole="tablist" style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: spacing.xs + bottom }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' }}>
        {TABS.map((t) => {
          const on = activeTab === t; const m = TAB_META[t];
          return (
            <PressableScale key={t} accessibilityRole="tab" accessibilityLabel={m.label} accessibilityState={{ selected: on }} onPress={() => { if (!on) uiHaptic(); go(t); }} style={{ flex: 1, minHeight: layout.navHeight, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm }}>
              <View style={{ width: 48, height: 28, borderRadius: radius.pill, backgroundColor: on ? colors.primarySoft : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={m.icon} size={21} color={on ? colors.primary : colors.textMuted} />
              </View>
              <Text style={{ fontSize: fontScale > 1.5 ? 11 : 12, textAlign: 'center', color: on ? colors.primary : colors.textMuted, fontWeight: on ? '700' : '500' }}>{m.label}</Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
