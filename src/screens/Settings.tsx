import React from 'react';
import { usePerms } from '../native';
import { useConfig } from '../config';
import { useNav } from '../nav';
import { AppHeader, SectionLabel, IconName, ScreenContainer, SettingRow, StatusBadge } from '../components';

/** Settings hub: one row per area. Every control from the previous single-page Settings lives in one of these pages. */
export default function Settings() {
  const { go } = useNav();
  const { cfg } = useConfig();
  const p = usePerms();
  const missing = [p.overlay, p.notif, p.listener, p.usage, p.exact, p.battery].filter((x) => !x).length;
  const rows: { icon: IconName; title: string; desc: string; to: string; trailing?: React.ReactNode }[] = [
    { icon: 'sliders', title: 'Island', desc: 'Position, size and behavior', to: 'settings/island' },
    { icon: 'layers', title: 'Overlay layer', desc: 'Manage overlay and permissions', to: 'settings/overlay', trailing: <StatusBadge tone={p.overlay ? 'success' : 'error'} label={cfg.layer === 'topmost' ? 'Topmost' : 'Standard'} dot={false} /> },
    { icon: 'grid', title: 'Home screen widgets', desc: 'Add clocks, steps and more', to: 'settings/widgets' },
    { icon: 'brush', title: 'Appearance', desc: 'App theme and island style', to: 'settings/appearance' },
    { icon: 'bell', title: 'Notifications', desc: 'Island and reminder alerts', to: 'settings/notifications' },
    { icon: 'chart', title: 'App monitoring', desc: 'Choose apps to track', to: 'settings/monitoring' },
    { icon: 'bluetooth', title: 'Device settings', desc: 'Pair and manage your ESP32 display', to: 'device' },
    { icon: 'shield', title: 'Permissions', desc: missing ? `${missing} permission${missing === 1 ? '' : 's'} not granted` : 'All permissions granted', to: 'settings/permissions', trailing: <StatusBadge tone={missing ? 'warning' : 'success'} label={missing ? 'Review' : 'OK'} /> },
    { icon: 'info', title: 'About', desc: 'Version, credits and licence', to: 'settings/about' },
  ];
  return (
    <ScreenContainer header={<AppHeader title="More" subtitle="Tools and preferences" />}>
      <SectionLabel>Tools</SectionLabel>
      <SettingRow icon="reminders" title="Reminders & timers" description="Plan your day" onPress={() => go('reminders')} />
      <SettingRow icon="leaf" title="Digital wellbeing" description="Manage short videos and website filters" onPress={() => go('wellbeing')} />
      <SettingRow icon="message" title="Meow Coach" description="Private, on-device lifestyle guidance" onPress={() => go('coach')} />
      <SectionLabel>Settings</SectionLabel>
      {rows.map((r) => <SettingRow key={r.to} icon={r.icon} title={r.title} description={r.desc} trailing={r.trailing} chevron onPress={() => go(r.to)} />)}
    </ScreenContainer>
  );
}
