import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { radius, spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { Media, native } from '../native';
import { ErrorState, GlassCard, IconButton, SecondaryButton, T } from './Base';
import { Icon } from './Icon';

const time = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Real media-session artwork and remote actions. No player or lyric data is fabricated. */
export function MusicPlayerCard({ media: m, progress, permission = true }: { media: Media; progress: number; permission?: boolean }) {
  const { colors } = useTheme();
  const [err, setErr] = useState('');
  async function control(action: 'prev' | 'next' | 'play' | 'pause') {
    setErr('');
    try { await native.mediaControl(action); } catch { setErr('Playback could not be controlled. Open your music app and try again.'); }
  }
  if (!m.active) {
    return <GlassCard><View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' }}><Icon name="music" size={22} color={colors.textMuted} /></View>
      <View style={{ flex: 1 }}><T.Strong>Now playing</T.Strong><T.Caption>{permission ? 'Play something in your music app to see it here.' : 'Notification access is needed to read playback.'}</T.Caption></View>
    </View>{!permission && <SecondaryButton title="Allow notification access" onPress={() => native.requestNotificationAccess()} style={{ marginTop: spacing.md }} />}</GlassCard>;
  }
  const hasDuration = Number.isFinite(m.duration) && m.duration! > 0;
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return <GlassCard>
    <T.Caption style={{ marginBottom: spacing.md }}>{m.playing ? 'Now playing' : 'Paused'}</T.Caption>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.elevated, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {m.art ? <Image source={{ uri: 'data:image/jpeg;base64,' + m.art }} style={{ width: 76, height: 76 }} accessibilityLabel="Album artwork" /> : <Icon name="music" size={28} color={colors.primary} />}
      </View>
      <View style={{ flex: 1 }}><T.Title>{m.title || 'Unknown title'}</T.Title><T.Caption>{m.artist || 'Unknown artist'}</T.Caption></View>
    </View>
    {hasDuration && <View style={{ marginTop: spacing.lg }}>
      <View accessibilityRole="progressbar" accessibilityLabel="Playback progress" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }} style={{ height: 4, backgroundColor: colors.border, borderRadius: 2 }}><View style={{ width: `${p * 100}%`, height: 4, backgroundColor: colors.primary, borderRadius: 2 }} /></View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs }}><T.Caption>{time(p * m.duration!)}</T.Caption><T.Caption>{time(m.duration!)}</T.Caption></View>
    </View>}
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, marginTop: spacing.md }}>
      {!!m.canPrev && <IconButton icon="prev" label="Previous track" onPress={() => control('prev')} />}
      <IconButton icon={m.playing ? 'pause' : 'play'} label={m.playing ? 'Pause' : 'Play'} onPress={() => control(m.playing ? 'pause' : 'play')} size={52} color={colors.onPrimary} bg={colors.primary} />
      {!!m.canNext && <IconButton icon="next" label="Next track" onPress={() => control('next')} />}
    </View>
    {!!err && <ErrorState text={err} />}
  </GlassCard>;
}
