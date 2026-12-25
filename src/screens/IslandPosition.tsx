import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { spacing } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { Config, useConfig } from '../config';
import { useNav } from '../nav';
import { AppHeader, ChipRow, GlassCard, PrimaryButton, ScreenContainer, SecondaryButton, SegmentedControl, Slider, T } from '../components';
import { PanResponder } from 'react-native';

const MARGIN = 8, SCREEN_DP = 360;
type Draft = Pick<Config, 'fx' | 'fy' | 'w' | 'posArea'>;

/** Miniature phone: drag the pill to place the island. fx/fy are 0..1 fractions of the allowed range (same maths as before). */
function PositionPreview({ cfg, draft, setDraft }: { cfg: Config; draft: Draft; setDraft: (p: Partial<Draft>) => void }) {
  const { colors } = useTheme();
  const PW = 190, PH = 330, scale = PW / SCREEN_DP;
  const pw = Math.min(PW - 8, draft.w * scale), ph = Math.max(10, cfg.h * scale);
  const band = 26;
  const top = draft.posArea === 'usable' ? band : draft.posArea === 'statusbar' ? Math.max(0, (band - ph) / 2) : 0;
  const bottom = draft.posArea === 'screen' ? 0 : 14;
  const latest = useRef({ setDraft, top, bottom, ph });
  latest.current = { setDraft, top, bottom, ph };
  const base = useRef({ x: 0, y: 0 });
  const toFrac = (cx: number, ty: number) => {
    const L = latest.current; const m = MARGIN * scale;
    const fx = Math.min(1, Math.max(0, (cx - m) / (PW - 2 * m)));
    const range = PH - L.top - L.bottom - L.ph;
    const fy = Math.min(1, Math.max(0, range <= 0 ? 0 : (ty - L.top) / range));
    L.setDraft({ fx: Math.round(fx * 1000) / 1000, fy: Math.round(fy * 1000) / 1000 });
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { base.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY - latest.current.ph / 2 }; toFrac(base.current.x, base.current.y); },
    onPanResponderMove: (_, g) => toFrac(base.current.x + g.dx, base.current.y + g.dy),
  })).current;
  const m = MARGIN * scale;
  const left = Math.min(PW - pw, Math.max(0, m + draft.fx * (PW - 2 * m) - pw / 2));
  const topPx = top + draft.fy * Math.max(0, PH - top - bottom - ph);
  return (
    <View style={{ alignItems: 'center', marginVertical: spacing.sm }}>
      <View {...pan.panHandlers} accessibilityLabel="Drag to position the island" style={{ width: PW, height: PH, borderRadius: 32, borderWidth: 3, borderColor: colors.border, backgroundColor: '#0A0812', overflow: 'hidden' }}>
        {draft.posArea !== 'screen' && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: band, backgroundColor: colors.primarySoft }} />}
        {bottom > 0 && <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: bottom, backgroundColor: colors.primarySoft }} />}
        <View pointerEvents="none" style={{ position: 'absolute', left, top: topPx, width: pw, height: ph, borderRadius: cfg.r * scale, backgroundColor: cfg.bg, borderWidth: 1.5, borderColor: colors.primary }} />
        <View pointerEvents="none" style={{ position: "absolute", bottom: 26, left: 0, right: 0, alignItems: "center" }}><Text style={{ color: colors.textMuted, fontSize: 11 }}>drag the pill</Text></View>
      </View>
    </View>
  );
}

/** Position, size and alignment of the island. Edits are a draft until "Apply changes" writes them to the real config. */
export default function IslandPosition() {
  const { cfg, update } = useConfig();
  const { back } = useNav();
  const [draft, setDraftState] = useState<Draft>({ fx: cfg.fx, fy: cfg.fy, w: cfg.w, posArea: cfg.posArea });
  const setDraft = (p: Partial<Draft>) => setDraftState((d) => ({ ...d, ...p }));
  const changed = draft.fx !== cfg.fx || draft.fy !== cfg.fy || draft.w !== cfg.w || draft.posArea !== cfg.posArea;
  const align = draft.fx === 0 ? 'left' : draft.fx === 0.5 ? 'center' : draft.fx === 1 ? 'right' : '';

  return (
    <ScreenContainer header={<AppHeader title="Island position" subtitle="Adjust the position, size and alignment of the island on your screen." />}>
      <GlassCard>
        <PositionPreview cfg={cfg} draft={draft} setDraft={setDraft} />
        <SegmentedControl value={align} onChange={(k) => setDraft({ fx: k === 'left' ? 0 : k === 'right' ? 1 : 0.5 })} items={[{ k: 'left', label: 'Left' }, { k: 'center', label: 'Center' }, { k: 'right', label: 'Right' }]} />
        <T.Strong style={{ marginTop: spacing.lg }}>Size</T.Strong>
        <Slider label="Island width" value={draft.w} min={80} max={260} step={10} onChange={(w) => setDraft({ w })} />
        <T.Caption>Width {draft.w} dp. Height, corner radius and colours are under Settings → Island.</T.Caption>
        <T.Strong style={{ marginTop: spacing.lg }}>Vertical position</T.Strong>
        <Slider label="Vertical position" value={Math.round(draft.fy * 100)} min={0} max={100} step={5} onChange={(v) => setDraft({ fy: v / 100 })} />
        <T.Caption>{Math.round(draft.fy * 100)}% of the way down the allowed area.</T.Caption>
        <T.Strong style={{ marginTop: spacing.lg }}>Position relative to</T.Strong>
        <ChipRow wrap value={draft.posArea} onChange={(k) => setDraft({ posArea: k })} items={[{ k: 'statusbar', label: 'Status bar' }, { k: 'usable', label: 'Below bars' }, { k: 'screen', label: 'Full screen' }]} />
        <T.Caption>{draft.posArea === 'statusbar' ? 'Centred in the status-bar band (camera area), the closest an ordinary app can get. Android draws the clock and icons above app overlays, so the island sits in the free space between them.' : draft.posArea === 'usable' ? 'Always below the status bar / camera cutout and above the navigation bar.' : 'Uses the whole physical screen from the very top edge. Status-bar icons will still draw over the pill.'}</T.Caption>
      </GlassCard>
      <PrimaryButton icon="check" title="Apply changes" disabled={!changed} onPress={() => { update(draft); back(); }} />
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
        <SecondaryButton style={{ flex: 1 }} small title="Reset to default" onPress={() => setDraft({ fx: 0.5, fy: 0, posArea: 'statusbar' })} />
        <SecondaryButton style={{ flex: 1 }} small title="Discard" disabled={!changed} onPress={() => setDraftState({ fx: cfg.fx, fy: cfg.fy, w: cfg.w, posArea: cfg.posArea })} />
      </View>
    </ScreenContainer>
  );
}
