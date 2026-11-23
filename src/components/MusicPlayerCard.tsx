import React from 'react';
import { Image, View } from 'react-native';
import { colors, radius, spacing } from '../theme/tokens';
import { Media, native } from '../native';
import { GlassCard, IconButton, T } from './Base';
import { Icon } from './Icon';
import { Equalizer } from './Graphics';

/** "Now playing" card for the Home dashboard. Controls are only enabled where the player exposes them. */
export function MusicPlayerCard({ media: m, progress }: { media: Media; progress: number }) {
  if (!m.active) {
    return (
      <GlassCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center' }}><Icon name="music" size={24} color={colors.textMuted} /></View>
          <View style={{ flex: 1 }}><T.Strong>Now playing</T.Strong><T.Caption>Nothing is playing. Start music in any player and it appears here and on the island. This needs Notification access.</T.Caption></View>
        </View>
      </GlassCard>
    );
  }
  return (
    <GlassCard>
      <T.Caption style={{ marginBottom: spacing.sm }}>Now playing</T.Caption>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.elevated, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          {m.art ? <Image source={{ uri: 'data:image/jpeg;base64,' + m.art }} style={{ width: 64, height: 64 }} /> : <Icon name="music" size={26} color={colors.primary} />}
        </View>
        <View style={{ flex: 1 }}>
          <T.Strong numberOfLines={1}>{m.title || 'Unknown title'}</T.Strong>
          <T.Caption numberOfLines={1}>{m.artist || 'Unknown artist'}</T.Caption>
          <View style={{ marginTop: 6 }}><Equalizer playing={!!m.playing} bars={14} height={14} /></View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {!!m.canPrev && <IconButton icon="prev" label="Previous" onPress={() => native.mediaControl('prev')} size={38} />}
          <IconButton icon={m.playing ? 'pause' : 'play'} label={m.playing ? 'Pause' : 'Play'} onPress={() => native.mediaControl(m.playing ? 'pause' : 'play')} size={48} color={colors.onPrimary} bg={colors.primary} />
          {!!m.canNext && <IconButton icon="next" label="Next" onPress={() => native.mediaControl('next')} size={38} />}
        </View>
      </View>
      <View style={{ height: 4, backgroundColor: colors.border, borderRadius: 2, marginTop: spacing.md }}><View style={{ width: `${progress * 100}%`, height: 4, backgroundColor: colors.primary, borderRadius: 2 }} /></View>
    </GlassCard>
  );
}
