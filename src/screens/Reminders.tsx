import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { colors, layout, radius, spacing } from '../theme/tokens';
import { deleteReminder, completeReminder, listCompletedReminders, listReminders, Reminder } from '../core/db';
import { cancelReminder, scheduleReminder } from '../core/reminders';
import { cancelTimer, startTimer } from '../core/timers';
import { native, TimerInfo } from '../native';
import { AppHeader, ChipRow, EmptyState, ErrorState, FadeIn, Icon, LoadingState, PrimaryButton, PressableScale, ScreenContainer, SegmentedControl, Sheet, StepperRow, T, TextField } from '../components';
import { fmtWhen, ReminderCard } from '../components/ReminderCard';

type Filter = 'all' | 'notes' | 'timers' | 'done';
const clock = (ms: number) => { const t = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60; const p = (n: number) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`; };

export default function Reminders() {
  const [items, setItems] = useState<Reminder[] | null>(null);
  const [done, setDone] = useState<Reminder[]>([]);
  const [timers, setTimers] = useState<TimerInfo[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [now, setNow] = useState(Date.now());

  // sheet state (add / edit)
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'note' | 'timer'>('note');
  const [text, setText] = useState('');
  const [day, setDay] = useState(0);
  const [hh, setHh] = useState((new Date().getHours() + 1) % 24);
  const [mm, setMm] = useState(0);
  const [rep, setRep] = useState<Reminder['repeat']>('none');
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [tLabel, setTLabel] = useState('');
  const [mins, setMins] = useState(10);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setItems(await listReminders());
    try { setDone(await listCompletedReminders()); } catch { setDone([]); }
    native.getTimers().then(setTimers).catch(() => setTimers([]));
  }, []);
  useEffect(() => { load(); const id = setInterval(() => native.getTimers().then(setTimers).catch(() => {}), 8000); return () => clearInterval(id); }, [load]);
  useEffect(() => { if (!timers.length) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, [timers.length]);

  const when = () => { const d = new Date(); d.setDate(d.getDate() + day); d.setHours(hh, mm, 0, 0); return d; };
  const close = () => { setOpen(false); setText(''); setDay(0); setRep('none'); setEditing(null); setMsg(''); setTLabel(''); };
  const openNew = (m: 'note' | 'timer' = 'note') => { close(); setMode(m); setHh((new Date().getHours() + 1) % 24); setMm(0); setOpen(true); };

  const ensureNotifications = async () => { let perm = await Notifications.getPermissionsAsync(); if (!perm.granted) perm = await Notifications.requestPermissionsAsync(); return perm.granted; };

  const save = async () => {
    if (!text.trim()) return setMsg('Write a note first.');
    const d = when();
    if (rep === 'none' && d.getTime() <= Date.now() + 5000) return setMsg('Pick a time in the future.');
    try {
      if (!(await ensureNotifications())) return setMsg('Notifications are blocked. Enable them under Settings → Permissions.');
      if (editing) { await cancelReminder(editing); await deleteReminder(editing.id); }
      await scheduleReminder(text.trim(), d, rep);
      close(); await load();
    } catch (e: any) { setMsg(e?.message ?? String(e)); }
  };
  const saveTimer = async () => {
    try {
      if (!(await ensureNotifications())) return setMsg('Notifications are blocked, so the timer could not alert you. Enable them under Settings → Permissions.');
      await startTimer(tLabel, mins); close(); load();
    } catch (e: any) { setMsg(e?.message ?? String(e)); }
  };
  const edit = (r: Reminder) => {
    const d = new Date(r.at); const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    setEditing(r); setMode('note'); setText(r.text); setRep(r.repeat); setHh(d.getHours()); setMm(d.getMinutes());
    setDay(Math.max(0, Math.min(6, Math.round((new Date(d).setHours(0, 0, 0, 0) - t0.getTime()) / 86400000)))); setMsg(''); setOpen(true);
  };
  const remove = (r: Reminder) => Alert.alert('Delete reminder?', r.text, [{ text: 'Keep', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await cancelReminder(r); await deleteReminder(r.id); load(); } }]);
  const complete = async (r: Reminder) => { await cancelReminder(r); await completeReminder(r.id); load(); };

  const dayItems = useMemo(() => [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = new Date(); d.setDate(d.getDate() + i); return { k: i, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) }; }), [open]);   // eslint-disable-line react-hooks/exhaustive-deps

  type Row = { key: string; at: number; node: React.ReactNode };
  const rows: Row[] = [];
  if (filter !== 'notes' && filter !== 'done') timers.forEach((t) => rows.push({ key: 't' + t.id, at: t.endAt, node: <ReminderCard icon="timer" urgent title={t.label} when={`Ends in ${clock(t.endAt - now)}`} onDelete={async () => { await cancelTimer(t); load(); }} /> }));
  if (filter !== 'timers' && filter !== 'done') (items ?? []).forEach((r) => rows.push({ key: 'r' + r.id, at: r.at, node: <ReminderCard title={r.text} when={fmtWhen(r.at)} repeat={r.repeat} onToggle={() => complete(r)} onEdit={() => edit(r)} onDelete={() => remove(r)} /> }));
  if (filter === 'done') done.forEach((r) => rows.push({ key: 'd' + r.id, at: -r.at, node: <ReminderCard title={r.text} when={fmtWhen(r.at)} repeat={r.repeat} done onDelete={async () => { await deleteReminder(r.id); load(); }} /> }));
  rows.sort((a, b) => a.at - b.at);

  const empty = filter === 'timers' ? { t: 'No timers running', h: 'Tap + to start one. The island shows the time left while it is running.' }
    : filter === 'done' ? { t: 'Nothing completed yet', h: 'Reminders you tick off appear here.' }
    : filter === 'notes' ? { t: 'No reminders yet', h: 'Tap + to schedule one. It will notify you and expand the island.' }
    : { t: 'All clear', h: 'No reminders or timers. Tap + to add one.' };

  return (
    <View style={{ flex: 1 }}>
      <ScreenContainer contentStyle={{ paddingBottom: 96 }} header={<AppHeader icon="reminders" title="Reminders" subtitle="Notes and timers that alert you" />}>
        <SegmentedControl style={{ marginBottom: spacing.md }} value={filter} onChange={setFilter} items={[{ k: 'all', label: 'All' }, { k: 'notes', label: 'Notes' }, { k: 'timers', label: 'Timers' }, { k: 'done', label: 'Done' }]} />
        {items === null ? <LoadingState /> : rows.length === 0 ? <EmptyState icon="reminders" title={empty.t} hint={empty.h} /> : rows.map((r, i) => <FadeIn key={r.key} index={i}>{r.node}</FadeIn>)}
      </ScreenContainer>

      <PressableScale accessibilityRole="button" accessibilityLabel="Add reminder" onPress={() => openNew(filter === 'timers' ? 'timer' : 'note')}
        style={{ position: 'absolute', right: layout.headerGutter, bottom: spacing.xl, width: 60, height: 60, borderRadius: 30, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center', shadowColor: colors.secondary, shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
        <Icon name="plus" size={28} color="#fff" strokeWidth={2.6} />
      </PressableScale>

      <Sheet visible={open} onClose={close} title={editing ? 'Edit reminder' : mode === 'timer' ? 'New timer' : 'New reminder'} full>
        {!editing && <SegmentedControl style={{ marginBottom: spacing.md }} value={mode} onChange={(m) => { setMode(m); setMsg(''); }} items={[{ k: 'note', label: 'Reminder' }, { k: 'timer', label: 'Timer' }]} />}
        {mode === 'note' ? (
          <View>
            <TextField label="Note" value={text} onChangeText={setText} placeholder="What should I remind you about?" />
            <T.Caption style={{ marginTop: spacing.sm }}>Day</T.Caption>
            <ChipRow items={dayItems} value={day} onChange={setDay} />
            <StepperRow label="Hour" value={hh} min={0} max={23} step={1} onChange={setHh} />
            <StepperRow label="Minute" value={mm} min={0} max={55} step={5} onChange={setMm} />
            <T.Caption style={{ marginTop: spacing.sm }}>Repeat</T.Caption>
            <ChipRow wrap items={[{ k: 'none', label: 'Once' }, { k: 'daily', label: 'Daily' }, { k: 'weekly', label: 'Weekly' }]} value={rep} onChange={(k) => setRep(k as Reminder['repeat'])} />
            <T.Caption style={{ marginVertical: spacing.sm }}>{rep === 'none' ? `Fires ${fmtWhen(when().getTime())}` : `Repeats ${rep} at ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`}</T.Caption>
            {!!msg && <ErrorState text={msg} />}
            <PrimaryButton title={editing ? 'Save changes' : 'Schedule'} icon="check" onPress={save} />
          </View>
        ) : (
          <View>
            <TextField label="Label (optional)" value={tLabel} onChangeText={setTLabel} placeholder="e.g. Tea" />
            <StepperRow label="Duration" value={mins} min={1} max={180} step={5} unit=" min" onChange={setMins} />
            <ChipRow wrap items={[1, 5, 10, 25, 45].map((m) => ({ k: m, label: `${m}m` }))} value={mins} onChange={setMins} />
            <View style={{ height: spacing.md }} />
            {!!msg && <ErrorState text={msg} />}
            <PrimaryButton title="Start timer" icon="timer" onPress={saveTimer} />
          </View>
        )}
      </Sheet>
    </View>
  );
}
