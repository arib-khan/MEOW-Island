import React from 'react';
import { usePerms } from '../native';
import { useConfig } from '../config';
import { useNav } from '../nav';
import { AppHeader, FadeIn, IconName, ScreenContainer, SettingRow, StatusBadge } from '../components';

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
    { icon: 'brush', title: 'Appearance', desc: 'Colors, ears and island style', to: 'settings/appearance' },
    { icon: 'bell', title: 'Notifications', desc: 'Island and reminder alerts', to: 'settings/notifications' },
    { icon: 'chart', title: 'App monitoring', desc: 'Choose apps to track', to: 'settings/monitoring' },
    { icon: 'bluetooth', title: 'Device settings', desc: 'Pair and manage your ESP32 display', to: 'device' },
    { icon: 'shield', title: 'Permissions', desc: missing ? `${missing} permission${missing === 1 ? '' : 's'} not granted` : 'All permissions granted', to: 'settings/permissions', trailing: <StatusBadge tone={missing ? 'warning' : 'success'} label={missing ? 'Review' : 'OK'} /> },
    { icon: 'info', title: 'About', desc: 'Version, credits and licence', to: 'settings/about' },
  ];
  return (
    <ScreenContainer header={<AppHeader icon="settings" title="Settings" subtitle="Make Meow Island yours" />}>
      {rows.map((r, i) => <FadeIn key={r.to} index={i}><SettingRow icon={r.icon} title={r.title} description={r.desc} trailing={r.trailing} chevron onPress={() => go(r.to)} /></FadeIn>)}
    </ScreenContainer>
  );
}
