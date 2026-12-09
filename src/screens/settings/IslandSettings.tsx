import React from 'react';
import { useConfig } from '../../config';
import { useNav } from '../../nav';
import { FeatureToggle, GlassCard, SettingRow, StepperRow, T } from '../../components';
import { SettingsPage } from './SettingsPage';

/** Island: where it sits, how big it is, and how it behaves. */
export default function IslandSettings() {
  const { cfg, update } = useConfig();
  const { go } = useNav();
  return (
    <SettingsPage title="Island" subtitle="Position, size and behaviour">
      <SettingRow icon="sliders" title="Position and alignment" description="Drag the island, pick left, centre or right" onPress={() => go('settings/position')} />
      <GlassCard>
        <T.Title>Size and shape</T.Title>
        <StepperRow label="Width" value={cfg.w} min={80} max={260} step={10} unit=" dp" onChange={(v) => update({ w: v })} />
        <StepperRow label="Height" value={cfg.h} min={24} max={60} step={2} unit=" dp" onChange={(v) => update({ h: v })} />
        <StepperRow label="Corner radius" value={cfg.r} min={6} max={40} step={2} unit=" dp" onChange={(v) => update({ r: v })} />
        <StepperRow label="Expanded time" value={cfg.expandMs / 1000} min={2} max={15} step={1} unit=" s" onChange={(v) => update({ expandMs: v * 1000 })} />
        <StepperRow label="Animation speed" value={cfg.animMs} min={0} max={800} step={40} unit=" ms" onChange={(v) => update({ animMs: v })} />
        <T.Caption>Animations also follow Android’s “Remove animations” setting. Swipe down/up on the island to expand/collapse it, sideways to dismiss.</T.Caption>
      </GlassCard>
      <GlassCard>
        <T.Title>Behaviour</T.Title>
        <FeatureToggle icon="film" label="Hide island during full-screen video" hint="Best effort. Needs Usage Access; works when a playing video app is in landscape or (YouTube-type apps) hides the system bars." value={cfg.hideFullscreen} onChange={(v) => update({ hideFullscreen: v })} />
        <FeatureToggle icon="music" label="Music on island" hint="Real media session: title, artist, artwork and working controls." value={cfg.musicEnabled} onChange={(v) => update({ musicEnabled: v })} />
        <FeatureToggle icon="cat" label="Animated music widget" hint="The equalizer on the music player widget moves only while music is actually playing. Off: it stays still, and the widget still shows the track, the lyrics and works as a remote." value={cfg.dancingCat} onChange={(v) => update({ dancingCat: v })} />
      </GlassCard>
    </SettingsPage>
  );
}
