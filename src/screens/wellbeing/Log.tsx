import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { wb } from '../../native';
import { useWellbeing } from '../../wellbeing';
import { ErrorState, GlassCard, SecondaryButton, T } from '../../components';
import { WbPage } from './shared';

export default function Log() {
  const { status, refresh } = useWellbeing();
  const [log, setLog] = useState<string | null>(null);
  return (
    <WbPage title="Detection log" subtitle="For troubleshooting">
      <GlassCard>
        <T.Caption>Event names only (no usernames, captions or links). Useful if counting or blocking stops working after an Instagram or YouTube update.</T.Caption>
        {status && <T.Caption style={{ marginTop: spacing.sm }}>{`Checked ${status.evals} times since the guard started, matched a feed ${status.matches} times${status.lastError ? '. Last error: ' + status.lastError : '.'}`}</T.Caption>}
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }}>
          <SecondaryButton small title={log == null ? 'Show log' : 'Refresh log'} onPress={async () => setLog((await wb.getDiagnosticLog()) || '(empty)')} />
          <SecondaryButton small title="Clear counts" onPress={() => Alert.alert('Clear all Reels & Shorts history?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: async () => { await wb.clearShortsStats(); refresh(); } }])} />
        </View>
        {log != null && <View style={{ marginTop: spacing.md }}><ErrorState text={log} /></View>}
      </GlassCard>
    </WbPage>
  );
}
