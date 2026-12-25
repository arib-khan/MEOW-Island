import React, { useEffect, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { native, usePerms } from '../native';
import { LimitItem, useConfig } from '../config';
import { useInstalledApps } from '../hooks/useInstalledApps';
import { useNav } from '../nav';
import { AppHeader, ChipRow, EmptyState, ErrorState, FadeIn, FeatureToggle, GlassCard, IconButton, PrimaryButton, ScreenContainer, SectionLabel, SecondaryButton, Sheet, SettingRow, StatusBadge, StepperRow, T } from '../components';
import { AppUsageCard } from '../components/AppUsageCard';
import { PhoneScreenTimeCard } from './PhoneScreenTime';

export default function ScreenTime() {
  const { colors } = useTheme();
  const { cfg, update } = useConfig();
  const { go } = useNav();
  const perms = usePerms();
  const { apps } = useInstalledApps();
  const [usage, setUsage] = useState<Record<string, number>>({});
  const [usageErr, setUsageErr] = useState('');
  const [editPkg, setEditPkg] = useState<string | null>(null);

  useEffect(() => {
    if (!perms.usage) return;
    let alive = true;
    const f = async () => { try { const u = await native.getUsageToday(); if (alive) { setUsage(u); setUsageErr(''); } } catch (e: any) { if (alive) setUsageErr(e?.message ?? 'Usage unavailable'); } };
    f(); const id = setInterval(f, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [perms.usage]);

  const byPkg = useMemo(() => { const m: Record<string, (typeof apps extends (infer A)[] | null ? A : never)> = {}; (apps ?? []).forEach((a) => { m[a.pkg] = a; }); return m; }, [apps]);
  const setLimits = (l: LimitItem[]) => update({ limits: l });
  const patch = (pkg: string, p: Partial<LimitItem>) => setLimits(cfg.limits.map((l) => (l.pkg === pkg ? { ...l, ...p } : l)));
  const editing = cfg.limits.find((l) => l.pkg === editPkg);

  return (
    <ScreenContainer header={<AppHeader icon="hourglass" title="Screen Time" subtitle="Track and build a healthy routine" />}>
      <FadeIn><PhoneScreenTimeCard usageAccess={perms.usage} /></FadeIn>
      <SettingRow icon="leaf" title="Digital wellbeing" description="Short video limits and filters" onPress={() => go('wellbeing')} />

      <FadeIn index={1}>
        <GlassCard>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><T.Title>Screen Time Guardian</T.Title><StatusBadge tone={perms.usage ? 'success' : 'error'} label={perms.usage ? 'Usage access on' : 'Usage access off'} /></View>
          <T.Caption style={{ marginTop: spacing.xs }}>The island shows an alert while you’re over an app’s daily limit. It provides feedback without blocking or closing the app. Android usage updates may be delayed.</T.Caption>
          <View style={{ height: spacing.sm }} />
          <FeatureToggle icon="shield" label="Enable monitoring" value={cfg.guardEnabled} onChange={(v) => update({ guardEnabled: v })} />
          <StepperRow label="Remind every" value={cfg.remindMin} min={1} max={30} step={1} unit=" min" onChange={(v) => update({ remindMin: v })} />
          {!perms.usage && <><T.Caption>Usage Access is required. On the next screen open Meow Island and allow access.</T.Caption><View style={{ height: spacing.sm }} /><PrimaryButton title="Grant Usage Access" icon="lock" onPress={() => native.requestUsageAccess()} /></>}
          {!!usageErr && <ErrorState text={usageErr} />}
        </GlassCard>
      </FadeIn>

      <SectionLabel right={<PrimaryButton small icon="plus" title="Add apps" onPress={() => go('screentime/apps')} />}>Monitored apps</SectionLabel>
      {cfg.limits.length === 0 ? <EmptyState icon="hourglass" title="No apps selected" hint="Tap “Add apps” and pick the apps you want a daily limit for." /> :
        cfg.limits.map((l, i) => {
          const used = (usage[l.pkg] ?? 0) / 60000; const left = Math.max(0, l.limitMin - used); const over = used > l.limitMin;
          return (
            <FadeIn key={l.pkg} index={i}>
              <GlassCard tone={over && l.enabled ? 'error' : undefined} style={{ paddingVertical: spacing.sm }}>
                <AppUsageCard app={byPkg[l.pkg]} name={l.name} value={used} max={l.limitMin} tone={over ? 'error' : 'primary'}
                  label={perms.usage ? `${Math.floor(used)} / ${l.limitMin} min · ${over ? 'Over limit' : `${Math.ceil(left)} left`}` : `Limit ${l.limitMin} min/day`}
                  trailing={<View style={{ flexDirection: 'row', gap: spacing.xs }}>
                    <IconButton icon="edit" label={`Edit limit for ${l.name}`} onPress={() => setEditPkg(l.pkg)} size={34} />
                    <IconButton icon="trash" label={`Remove ${l.name}`} color={colors.error} size={34} onPress={() => Alert.alert('Stop monitoring?', `Remove the limit for ${l.name}?`, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => setLimits(cfg.limits.filter((x) => x.pkg !== l.pkg)) }])} />
                  </View>} />
                <FeatureToggle label={l.enabled ? 'Limit active' : 'Limit paused'} value={l.enabled} onChange={(v) => patch(l.pkg, { enabled: v })} />
              </GlassCard>
            </FadeIn>
          );
        })}

      <Sheet visible={!!editing} onClose={() => setEditPkg(null)} title={editing?.name ?? ''}>
        {editing && <View>
          <StepperRow label="Daily limit" value={editing.limitMin} min={1} max={480} step={5} unit=" min" onChange={(v) => patch(editing.pkg, { limitMin: v })} />
          <View style={{ height: spacing.sm }} />
          <ChipRow wrap value={editing.limitMin} onChange={(m) => patch(editing.pkg, { limitMin: m })} items={[1, 15, 30, 45, 60, 90, 120].map((m) => ({ k: m, label: `${m} min` }))} />
          <T.Caption style={{ marginVertical: spacing.sm }}>1 min is handy for testing the 😾 / 😺 behaviour.</T.Caption>
          <PrimaryButton title="Done" icon="check" onPress={() => setEditPkg(null)} />
        </View>}
      </Sheet>
    </ScreenContainer>
  );
}
