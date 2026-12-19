import { useCallback, useEffect, useRef, useState } from 'react';
import { addCoachMessage, clearCoachMessages, CoachMessage, listCoachMessages, pruneCoachMessages } from '../core/db';
import { buildPrompt, LIMITS } from '../core/coach/prompt';
import { MEDICAL_REPLY, screenModelReply, screenUserMessage, visiblePrefix } from '../core/coach/safety';
import { llm, llmAvailable, llmEvents, LlmDone, LlmStatus } from '../native';

export type Phase = 'checking' | 'unavailable' | 'unsupported' | 'needs-model' | 'ready';
export type Msg = CoachMessage & { pending?: boolean };
export type Importing = { done: number; total: number } | null;

const SAMPLING = { temperature: 0.7, topK: 40, topP: 0.95 };
const UI_MS = 80;   // how often streamed text is pushed into React state

/** State and actions of the Meow Coach chat: history, safety screening, model lifecycle and streaming. All inference happens on the phone. */
export function useCoach() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [status, setStatus] = useState<LlmStatus | null>(null);
  const [checked, setChecked] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);      // text of the reply being written; null when no reply is in flight
  const [waking, setWaking] = useState(false);                  // model is being loaded into memory
  const [importing, setImporting] = useState<Importing>(null);
  const [notice, setNotice] = useState('');

  const reqId = useRef('');
  const acc = useRef('');
  const flagged = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const msgsRef = useRef<Msg[]>([]);
  msgsRef.current = msgs;

  const refresh = useCallback(async () => {
    try { setStatus(await llm.status()); } catch { /* keep the previous status */ }
    setChecked(true);
  }, []);

  const finish = useCallback(async (d: LlmDone) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const text = acc.current.trim();
    reqId.current = '';
    let saved: CoachMessage | null = null;
    if (flagged.current || (text && !screenModelReply(text).ok)) saved = await addCoachMessage('assistant', MEDICAL_REPLY, 'safety');
    else if (d.status === 'error') setNotice(d.error || 'Something went wrong while answering.');
    else if (text) saved = await addCoachMessage('assistant', text, 'chat');
    else if (d.status === 'done') setNotice('I could not come up with an answer. Try rephrasing.');
    acc.current = ''; flagged.current = false;
    setDraft(null);
    if (saved) setMsgs((m) => [...m, saved!]);
    pruneCoachMessages().catch(() => {});
  }, []);

  useEffect(() => {
    listCoachMessages().then(setMsgs).catch(() => {});
    refresh();
    if (!llmAvailable) return;
    const subs = [
      llmEvents.addListener('llmToken', (e: { id: string; text: string }) => {
        if (e.id !== reqId.current || flagged.current) return;
        acc.current += e.text;
        if (!screenModelReply(acc.current).ok) { flagged.current = true; llm.cancel(e.id); setDraft(''); return; }   // stop a reply that turns into medical advice
        if (!timer.current) timer.current = setTimeout(() => { timer.current = null; setDraft(visiblePrefix(acc.current, false)); }, UI_MS);
      }),
      llmEvents.addListener('llmDone', (e: LlmDone) => { if (e.id === reqId.current) finish(e); }),
      llmEvents.addListener('llmState', (e: Partial<LlmStatus>) => setStatus((s) => (s ? { ...s, ...e } : s))),
      llmEvents.addListener('llmImportProgress', (e: { done: number; total: number }) => setImporting({ done: e.done, total: e.total })),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      if (timer.current) clearTimeout(timer.current);
      if (reqId.current) llm.cancel(reqId.current);
    };
  }, [finish, refresh]);

  const phase: Phase = !llmAvailable ? 'unavailable' : !checked ? 'checking' : !status || !status.supported ? 'unsupported' : !status.modelPresent ? 'needs-model' : 'ready';
  const generating = draft !== null;

  const send = useCallback(async (raw: string) => {
    const text = raw.trim().slice(0, LIMITS.maxInputChars);
    if (!text || generating || waking) return;
    setNotice('');
    const screen = screenUserMessage(text);
    // Safety first: emergencies, self-harm, diagnosis and medicine questions get a fixed answer and never reach the model (so this also works without the model).
    const history = msgsRef.current.filter((m) => m.kind === 'chat').map((m) => ({ role: m.role, text: m.text }));
    const safeReply = 'reply' in screen ? screen.reply : '';
    const um = await addCoachMessage('user', text, safeReply ? 'safety' : 'chat');
    setMsgs((m) => [...m, um]);
    if (safeReply) {
      const am = await addCoachMessage('assistant', safeReply, 'safety');
      setMsgs((m) => [...m, am]);
      return;
    }
    if (phase !== 'ready') { setNotice(phase === 'needs-model' ? 'Add the model file first, then ask again.' : 'The on-device model is not available on this phone.'); return; }
    setDraft('');
    try {
      if (!status?.loaded) { setWaking(true); await llm.load(); }
    } catch (e: any) {
      setWaking(false); setDraft(null); setNotice(e?.message || 'Could not start the model.'); refresh(); return;
    }
    setWaking(false);
    const { prompt } = buildPrompt(history, text);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    reqId.current = id; acc.current = ''; flagged.current = false;
    try { await llm.generate(id, prompt, SAMPLING); }
    catch (e: any) { reqId.current = ''; setDraft(null); setNotice(e?.message || 'Could not start the reply.'); }
  }, [generating, waking, phase, status, refresh]);

  const stop = useCallback(() => { if (reqId.current) llm.cancel(reqId.current); }, []);

  const clear = useCallback(async () => {
    if (reqId.current) llm.cancel(reqId.current);
    await clearCoachMessages();
    setMsgs([]); setNotice('');
  }, []);

  const importModel = useCallback(async () => {
    setNotice(''); setImporting({ done: 0, total: 0 });
    try { const s = await llm.importModel(); if (s) setStatus(s); }
    catch (e: any) { setNotice(e?.message || 'Could not add the model.'); }
    setImporting(null); refresh();
  }, [refresh]);

  const deleteModel = useCallback(async () => {
    try { const s = await llm.deleteModel(); if (s) setStatus(s); } catch (e: any) { setNotice(e?.message || 'Could not delete the model.'); }
    refresh();
  }, [refresh]);

  return { msgs, draft, generating, waking, status, phase, importing, notice, setNotice, send, stop, clear, importModel, cancelImport: llm.cancelImport, deleteModel, refresh };
}
