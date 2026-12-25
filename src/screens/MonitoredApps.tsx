import React, { useMemo, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { useConfig } from '../config';
import { useInstalledApps } from '../hooks/useInstalledApps';
import { useNav } from '../nav';
import { AppCategory, categoryOf } from '../core/appcategory';
import { AppHeader, Checkbox, ChipRow, EmptyState, ErrorState, Icon, LoadingState, PressableScale, PrimaryButton, ScreenContainer, TextField, T } from '../components';
import { AppIcon } from '../components/AppUsageCard';

type Cat = 'all' | AppCategory;
const CATS: { k: Cat; label: string }[] = [{ k: 'all', label: 'All' }, { k: 'social', label: 'Social' }, { k: 'productivity', label: 'Productivity' }, { k: 'media', label: 'Media' }, { k: 'other', label: 'Other' }];

/** Pick installed apps to give a daily limit. Already-monitored apps are shown checked and locked. */
export default function MonitoredApps() {
  const { colors } = useTheme();
  const { cfg, update } = useConfig();
  const { back } = useNav();
  const { apps, error } = useInstalledApps();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Cat>('all');
  const [picked, setPicked] = useState<Record<string, boolean>>({});

  const monitored = useMemo(() => new Set(cfg.limits.map((l) => l.pkg)), [cfg.limits]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (apps ?? []).filter((a) => (!needle || a.name.toLowerCase().includes(needle)) && (cat === 'all' || categoryOf(a.pkg, a.name) === cat));
  }, [apps, q, cat]);
  const count = Object.values(picked).filter(Boolean).length;

  const add = () => {
    const chosen = (apps ?? []).filter((a) => picked[a.pkg] && !monitored.has(a.pkg));
    if (chosen.length) update({ limits: [...cfg.limits, ...chosen.map((a) => ({ pkg: a.pkg, name: a.name, limitMin: 30, enabled: true }))] });
    back();
  };

  return (
    <ScreenContainer scroll={false} header={<AppHeader title="Add monitored apps" subtitle="Pick the apps you want a daily limit for." />}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}><TextField value={q} onChangeText={setQ} placeholder="Search apps…" autoCorrect={false} accessibilityLabel="Search apps" /></View>
      </View>
      <ChipRow<Cat> items={CATS} value={cat} onChange={setCat} />
      {error ? <ErrorState text={error} /> : apps === null ? <LoadingState label="Loading installed apps…" /> : (
        <FlatList data={list} keyExtractor={(a) => a.pkg} keyboardShouldPersistTaps="handled" initialNumToRender={14} windowSize={7} style={{ flex: 1 }} showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState icon="search" title="No match" hint={cat === 'all' ? 'Try a different name.' : 'No apps in this category. Categories are estimated from well-known app names; try “All”.'} />}
          renderItem={({ item }) => {
            const locked = monitored.has(item.pkg); const on = locked || !!picked[item.pkg];
            return (
              <PressableScale accessibilityRole="checkbox" accessibilityLabel={item.name} accessibilityState={{ checked: on, disabled: locked }} disabled={locked} scaleTo={0.99}
                onPress={() => setPicked((p) => ({ ...p, [item.pkg]: !p[item.pkg] }))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingHorizontal: spacing.md, marginBottom: spacing.xs, borderRadius: radius.md, backgroundColor: on && !locked ? colors.primarySoft : 'transparent' }}>
                <AppIcon app={item} />
                <View style={{ flex: 1 }}><T.Strong numberOfLines={1}>{item.name}</T.Strong>{locked && <T.Caption>Already monitored</T.Caption>}</View>
                <Checkbox checked={on} disabled={locked} />
              </PressableScale>
            );
          }} />
      )}
      <View style={{ paddingVertical: spacing.md }}><PrimaryButton icon="check" title={count ? `Add (${count})` : 'Done'} onPress={add} /></View>
    </ScreenContainer>
  );
}
