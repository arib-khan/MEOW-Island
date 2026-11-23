import React from 'react';
import { RefreshControlProps, ScrollView, StyleProp, Text, View, ViewStyle } from 'react-native';
import { colors, layout, radius, spacing, typography } from '../theme/tokens';
import { useInsets } from '../theme/insets';
import { Icon, IconName } from './Icon';
import { IconButton, T } from './Base';
import { PressableScale } from './motion';
import { Tab, TABS, useNav } from '../nav';

/** Page title block. Pushed sub-routes get a back arrow automatically; root screens get Wellbeing and Settings shortcuts. */
export function AppHeader({ title, subtitle, icon, left, right, shortcuts = true }: { title: string; subtitle?: string; icon?: IconName; left?: React.ReactNode; right?: React.ReactNode; shortcuts?: boolean }) {
  const { canBack, back, go, route } = useNav();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: layout.headerGutter, paddingTop: spacing.md, paddingBottom: spacing.md }}>
      {canBack ? <IconButton icon="left" label="Back" onPress={back} /> : left ?? (icon ? <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} color={colors.primary} /></View> : null)}
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[typography.title, { color: colors.text }, title.length > 14 && { fontSize: 19, lineHeight: 25 }]}>{title}</Text>
        {!!subtitle && <T.Caption numberOfLines={2}>{subtitle}</T.Caption>}
      </View>
      {right}
      {!canBack && shortcuts && (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {route !== 'wellbeing' && <IconButton icon="leaf" label="Wellbeing" onPress={() => go('wellbeing')} />}
          {route !== 'settings' && <IconButton icon="settings" label="Settings" onPress={() => go('settings')} />}
        </View>
      )}
    </View>
  );
}

/** Scrolling page body. The bottom bar is a sibling (not an overlay), so nothing can hide behind it. */
export function ScreenContainer({ children, header, refreshControl, contentStyle, scroll = true }: { children: React.ReactNode; header?: React.ReactNode; refreshControl?: React.ReactElement<RefreshControlProps>; contentStyle?: StyleProp<ViewStyle>; scroll?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      {header}
      {scroll
        ? <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={refreshControl} contentContainerStyle={[{ paddingHorizontal: layout.headerGutter, paddingBottom: spacing.xxl, paddingTop: spacing.xs }, contentStyle]}>{children}</ScrollView>
        : <View style={[{ flex: 1, paddingHorizontal: layout.headerGutter }, contentStyle]}>{children}</View>}
    </View>
  );
}

const TAB_META: Record<Tab, { label: string; icon: IconName }> = {
  home: { label: 'Home', icon: 'cat' }, reminders: { label: 'Reminders', icon: 'reminders' }, screentime: { label: 'Screen Time', icon: 'hourglass' }, health: { label: 'Health', icon: 'heart' }, device: { label: 'Device', icon: 'bluetooth' },
};

export function BottomNavigation() {
  const { activeTab, go } = useNav();
  const { bottom } = useInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: spacing.xs + bottom }}>
      {TABS.map((t) => {
        const on = activeTab === t; const m = TAB_META[t];
        return (
          <PressableScale key={t} accessibilityRole="tab" accessibilityLabel={m.label} aria-selected={on} accessibilityState={{ selected: on }} onPress={() => go(t)} scaleTo={0.92} style={{ flex: 1, height: layout.navHeight - 4, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <View style={{ position: 'absolute', top: 0, width: on ? 30 : 0, height: 3, borderRadius: 2, backgroundColor: colors.primary }} />
            <Icon name={m.icon} size={22} color={on ? colors.primary : colors.textMuted} />
            <Text numberOfLines={1} style={{ fontSize: 11, color: on ? colors.primary : colors.textMuted, fontWeight: on ? '700' : '500' }}>{m.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
