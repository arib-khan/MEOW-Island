import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Linking, ScrollView, Text, View } from 'react-native';
import { radius, spacing, typography } from '../theme/tokens';
import { useTheme } from '../theme/theme';
import { useCoach, Msg } from '../hooks/useCoach';
import { DISCLAIMER_LONG, DISCLAIMER_SHORT } from '../core/coach/safety';
import {
  AppHeader, ChatInput, DayDivider, FadeIn, GhostDangerButton, GlassCard, Icon, IconButton, MessageBubble, PressableScale, PrimaryButton, ScreenContainer, SecondaryButton, Sheet, sameDay,
  StatusBadge, T, TypingIndicator, UsageProgressBar,
} from '../components';

const MODEL_PAGE = 'https://huggingface.co/litert-community/Gemma3-1B-IT';
const SUGGESTIONS = [
  'Help me build a wind-down routine for better sleep',
  'Easy ways to move more on a busy day',
  'How can I cut down my screen time?',
  'Tips to stay focused and beat procrastination',
  'How do I make a new habit stick?',
];
const mb = (b: number) => `${Math.round(b / 1048576)} MB`;

type Row = { key: string; msg: Msg; showDay: boolean };

function Notice({ text, onClose }: { text: string; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${text}. Dismiss`} onPress={onClose}
      style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', backgroundColor: colors.errorSoft, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm }}>
      <Icon name="warn" size={18} color={colors.error} />
      <Text style={[typography.caption, { color: colors.text, flex: 1 }]}>{text}</Text>
      <Icon name="close" size={16} color={colors.textMuted} />
    </PressableScale>
  );
}

function DisclaimerCard() {
  const { colors } = useTheme();
  return (
    <GlassCard elevated style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Icon name="info" size={20} color={colors.primary} />
        <T.Caption style={{ flex: 1, color: colors.text }}>{DISCLAIMER_LONG}</T.Caption>
      </View>
    </GlassCard>
  );
}

export default function Coach() {
  const { colors } = useTheme();
  const c = useCoach();
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState(false);
  const { phase, status, msgs, draft } = c;

  const submit = useCallback((t?: string) => {
    const v = (t ?? text).trim();
    if (!v) return;
    setText('');
    c.send(v);
  }, [c, text]);

  const confirmClear = () => Alert.alert('Clear chat?', 'This deletes the whole conversation from this phone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => c.clear() }]);
  const confirmDelete = () => Alert.alert('Delete the model?', `This frees about ${status ? mb(status.modelBytes) : '530 MB'}. You can add the file again later.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => c.deleteModel() }]);

  // Newest first, because the list is inverted (it stays pinned to the latest message without any scroll code).
  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (let i = msgs.length - 1; i >= 0; i--) out.push({ key: String(msgs[i].id), msg: msgs[i], showDay: i === 0 || !sameDay(msgs[i - 1].ts, msgs[i].ts) });
    return out;
  }, [msgs]);

  const typing = c.waking || (draft !== null && !draft);
  const busy = c.generating || c.waking;
  const empty = msgs.length === 0 && draft === null;

  const header = (
    <AppHeader title="Meow Coach" subtitle="On-device lifestyle coach"
      right={<View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <IconButton icon="sliders" size={40} label="Model settings" onPress={() => setSheet(true)} />
        <IconButton icon="trash" size={40} label="Clear chat" disabled={msgs.length === 0} onPress={confirmClear} />
      </View>} />
  );

  const setup = phase === 'needs-model' ? (
    <GlassCard tone="primary">
      <T.Title>Add the AI model (one time)</T.Title>
      <T.Caption style={{ marginTop: 6 }}>
        Meow Coach runs Google’s Gemma 3 1B model (about 530 MB) entirely on this phone, so chats stay private and work without internet. The model file is not bundled with the app.
      </T.Caption>
      <T.Caption style={{ marginTop: 8 }}>
        1. Open the model page, accept Google’s Gemma terms, and download gemma3-1b-it-int4.task.{'\n'}2. Come back and choose that file.
      </T.Caption>
      {c.importing ? (
        <View style={{ marginTop: spacing.md }}>
          <UsageProgressBar value={c.importing.done} max={c.importing.total > 0 ? c.importing.total : Math.max(c.importing.done, 1)} />
          <T.Caption style={{ marginTop: 6 }}>{c.importing.total > 0 ? `Copying… ${mb(c.importing.done)} of ${mb(c.importing.total)}` : 'Starting…'}</T.Caption>
          <SecondaryButton title="Cancel" small style={{ marginTop: spacing.sm }} onPress={c.cancelImport} />
        </View>
      ) : (
        <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <PrimaryButton title="Choose model file" icon="file" onPress={c.importModel} />
          <SecondaryButton title="Open model page" icon="link" onPress={() => Linking.openURL(MODEL_PAGE).catch(() => {})} />
        </View>
      )}
    </GlassCard>
  ) : phase === 'unsupported' ? (
    <GlassCard tone="warning"><T.Strong>This phone can’t run the model</T.Strong><T.Caption style={{ marginTop: 4 }}>Meow Coach needs a 64-bit ARM Android phone with at least 4 GB of RAM (8 GB recommended). Safety messages above still work.</T.Caption></GlassCard>
  ) : phase === 'unavailable' ? (
    <GlassCard tone="warning"><T.Strong>Update needed</T.Strong><T.Caption style={{ marginTop: 4 }}>This build of the app does not include the on-device model yet. Install the latest build to chat.</T.Caption></GlassCard>
  ) : null;

  return (
    <ScreenContainer scroll={false} header={header}>
      {empty ? (
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.lg }}>
          <FadeIn>
            <View style={{ alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.md }}>
              <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="cat" size={24} color={colors.primary} /></View>
              <T.Title style={{ marginTop: spacing.md }}>How can I help today?</T.Title>
              <T.Caption style={{ textAlign: 'center', marginTop: 4 }}>Ask me about sleep, activity, screen time, productivity and everyday habits.</T.Caption>
            </View>
            <DisclaimerCard />
            {setup}
            {(phase === 'ready' || phase === 'needs-model') && (
              <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
                {SUGGESTIONS.map((s) => (
                  <PressableScale key={s} accessibilityRole="button" accessibilityLabel={s} onPress={() => submit(s)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md }}>
                    <Icon name="message" size={16} color={colors.primary} />
                    <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{s}</Text>
                  </PressableScale>
                ))}
              </View>
            )}
          </FadeIn>
        </ScrollView>
      ) : (
        <FlatList
          style={{ flex: 1 }} inverted data={rows} keyExtractor={(r) => r.key} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          initialNumToRender={14} maxToRenderPerBatch={10} windowSize={7} removeClippedSubviews
          ListHeaderComponent={<>
            {draft ? <MessageBubble role="assistant" text={draft} /> : null}
            {typing ? <TypingIndicator label={c.waking ? 'Loading local model…' : undefined} /> : null}
          </>}
          ListFooterComponent={<>{phase !== 'ready' ? <View style={{ marginTop: spacing.md }}>{setup}</View> : null}<DisclaimerCard /></>}
          renderItem={({ item }) => (
            <View>
              {item.showDay && <DayDivider ts={item.msg.ts} />}
              <MessageBubble role={item.msg.role} text={item.msg.text} ts={item.msg.ts} safety={item.msg.kind === 'safety' && item.msg.role === 'assistant'} />
            </View>
          )} />
      )}

      {!!c.notice && <Notice text={c.notice} onClose={() => c.setNotice('')} />}
      <ChatInput value={text} onChange={setText} onSend={() => submit()} onStop={c.stop} generating={c.generating} disabled={c.waking} />
      <Text style={[typography.micro, { color: colors.textMuted, textAlign: 'center', marginTop: 6, marginBottom: spacing.sm }]}>{DISCLAIMER_SHORT} In an emergency, call your local emergency number.</Text>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="On-device model">
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T.Strong>{status?.modelName ?? 'Gemma 3 1B Instruct (INT4)'}</T.Strong>
            <StatusBadge tone={status?.loaded ? 'success' : status?.modelPresent ? 'primary' : 'muted'} label={status?.loaded ? 'In memory' : status?.modelPresent ? 'On this phone' : 'Not added'} />
          </View>
          {status?.modelPresent && <T.Caption>{mb(status.modelBytes)}{status.external ? ' · used from the app’s external folder' : ''}</T.Caption>}
          <T.Caption>Runs offline with {status?.runtime ?? 'MediaPipe'} {status?.runtimeVersion ?? ''}. It loads when you send a message and is released from memory when idle or when the phone needs RAM.{status ? ` Free memory: ${status.ramAvailMb} of ${status.ramTotalMb} MB.` : ''}</T.Caption>
          {c.importing ? <View><UsageProgressBar value={c.importing.done} max={c.importing.total > 0 ? c.importing.total : Math.max(c.importing.done, 1)} /><T.Caption style={{ marginTop: 6 }}>Copying… {mb(c.importing.done)}</T.Caption></View> : (
            <>
              <SecondaryButton title={status?.modelPresent ? 'Replace model file' : 'Choose model file'} icon="file" onPress={c.importModel} />
              {status?.modelPresent && !status.external && <GhostDangerButton title="Delete model" icon="trash" onPress={confirmDelete} />}
            </>
          )}
          <T.Caption style={{ marginTop: 4 }}>Developers can also copy the file with adb to {status?.importDir || 'the app’s external files/models folder'}.</T.Caption>
        </View>
      </Sheet>
    </ScreenContainer>
  );
}
