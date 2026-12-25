import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Config } from '../config';
import { Icon } from './Icon';
import { Equalizer } from './Graphics';

/** A scaled-up drawing of the real island using the user's own size, radius and colours. The outline identifies the running state. */
export function IslandPreview({ cfg, running, playing, title }: { cfg: Config; running: boolean; playing: boolean; title?: string }) {
  const { colors } = useTheme();
  const k = 1.9;
  const w = Math.min(248, cfg.w * k), h = Math.max(40, cfg.h * k), r = Math.min(h / 2, cfg.r * k);
  const border = running ? colors.primary : colors.border;
  const ear = { position: 'absolute' as const, top: -7, width: 14, height: 14, borderRadius: 3, backgroundColor: cfg.bg, borderWidth: 1.5, borderColor: border, transform: [{ rotate: '45deg' }] };
  return (
    <View accessibilityLabel={`Island preview, ${running ? 'running' : 'stopped'}`} style={{ alignItems: 'center', justifyContent: 'center', height: h + 24 }}>
      <View style={{ width: w, height: h }}>
        {cfg.ears && <><View style={[ear, { left: r * 0.7 }]} /><View style={[ear, { right: r * 0.7 }]} /></>}
        <View style={{
          width: w, height: h, borderRadius: r, backgroundColor: cfg.bg, borderWidth: 1.5, borderColor: border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: h * 0.3, overflow: 'hidden',
          opacity: running ? 1 : 0.8,
        }}>
          <Icon name="cat" size={Math.round(h * 0.42)} color={running ? colors.primary : colors.textMuted} />
          {playing ? <Equalizer playing bars={11} height={Math.round(h * 0.4)} color={cfg.fg} />
            : <Text numberOfLines={1} style={{ color: cfg.fg, opacity: 0.8, fontSize: 12, fontWeight: '600', flexShrink: 1, marginHorizontal: 8 }}>{title || (running ? 'Island idle' : 'Island off')}</Text>}
          <Icon name={playing ? 'music' : 'zap'} size={Math.round(h * 0.38)} color={running ? colors.accent : colors.textMuted} />
        </View>
      </View>
    </View>
  );
}
