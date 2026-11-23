/**
 * Compatibility layer. The design system lives in ./theme/tokens and ./components; this file keeps the old import names
 * (C, Card, Btn, Chip, Toggle, ...) working for screens that have not moved to the new components, mapped onto the new palette.
 */
import React from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, radius, spacing, typography } from './theme/tokens';
import { CatMascot } from './components/Graphics';
import { DangerButton, EmptyState, ErrorState, FeatureToggle, GlassCard, LoadingState, PrimaryButton, SecondaryButton, StatusBadge, T } from './components/Base';
import { StepperRow } from './components/Controls';
import type { IconName } from './components/Icon';

export { useReduceMotion } from './hooks/useReduceMotion';

export const C = { bg: colors.bg, card: colors.surface, card2: colors.elevated, text: colors.text, sub: colors.textMuted, accent: colors.primary, accent2: colors.accent, onAccent: colors.onPrimary, ok: colors.success, bad: colors.error, warn: colors.warning, line: colors.border };
type Ch = { children: React.ReactNode };

export const Card = ({ children, style }: Ch & { style?: StyleProp<ViewStyle> }) => <GlassCard style={style}>{children}</GlassCard>;
export const H = ({ children }: Ch) => <T.Title style={{ marginBottom: spacing.sm }}>{children}</T.Title>;
export const Sub = ({ children }: Ch) => <T.Caption>{children}</T.Caption>;
export const Body = ({ children }: Ch) => <T.Body>{children}</T.Body>;
export const Btn = ({ title, onPress, kind = 'primary', disabled, small }: { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; small?: boolean }) =>
  kind === 'danger' ? <DangerButton title={title} onPress={onPress} disabled={disabled} small={small} /> : kind === 'ghost' ? <SecondaryButton title={title} onPress={onPress} disabled={disabled} small={small} /> : <PrimaryButton title={title} onPress={onPress} disabled={disabled} small={small} />;
export const Chip = ({ ok, label }: { ok: boolean; label: string }) => <StatusBadge tone={ok ? 'success' : 'error'} label={label} />;
export const Toggle = ({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) => <FeatureToggle label={label} hint={hint} value={value} onChange={onChange} />;
export const Stepper = (p: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) => <StepperRow {...p} />;
export const Empty = ({ icon, title, hint }: { icon: string; title: string; hint?: string }) => <EmptyState icon={'search' as IconName} title={title} hint={hint} />;
export const Loading = ({ label }: { label?: string }) => <LoadingState label={label} />;
export const ErrorBox = ({ text }: { text: string }) => <ErrorState text={text} />;
export const CatLogo = ({ size = 38 }: { size?: number }) => <CatMascot size={size} />;

/** Legacy style sheet some screens read (`s.row`, `s.body`, ...). */
export const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
  h: { color: colors.text, ...typography.heading, marginBottom: spacing.sm },
  sub: { color: colors.textMuted, ...typography.caption },
  body: { color: colors.text, ...typography.body },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginVertical: 2 },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.elevated, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  stepT: { color: colors.text, fontSize: 20, fontWeight: '700' },
});
