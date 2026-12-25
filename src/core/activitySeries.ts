import { DayRec, ymd } from './health';

export type ActivityPoint = { key: string; label: string; value: number | null; partial: boolean; today: boolean };
/** Calendar arithmetic and actual stored readings only. Missing records are null, not zero. */
export function activitySeries(now: Date, count: number, days: Record<string, DayRec>, live?: { day: string; steps: number; partial: boolean; hasToday: boolean }): ActivityPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - count + 1 + i);
    const key = ymd(date);
    const today = i === count - 1;
    const record = today && live?.day === key
      ? (live.hasToday ? { s: live.steps, p: live.partial } : undefined)
      : days[key];
    return { key, label: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), value: record ? record.s : null, partial: !!record?.p, today };
  });
}
/** Round the y-axis scale upward; never truncate measured values. */
export function chartScale(values: (number | null)[], floor = 1) {
  const max = Math.max(floor, ...values.filter((n): n is number => n !== null));
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
  return Math.ceil(max / magnitude * 2) / 2 * magnitude;
}
