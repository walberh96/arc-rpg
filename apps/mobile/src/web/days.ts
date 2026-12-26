// The days trained, as a grid of weeks. Pure, for the page and its test.
import { addDays, weekday } from '@rankborn/rules';
import type { DayRow } from '../lib/supabase';

export type Day = { day: string; quests: DayRow[]; done: number; ahead: boolean };
/** `weeks` whole weeks, Monday first: from the one the character was made in, or the last ones once there are more. */
export function daysOf(rows: DayRow[], since: string, today: string, weeks: number): Day[] {
  const by = new Map<string, DayRow[]>();
  for (const r of rows) by.set(r.day, [...(by.get(r.day) ?? []), r]);
  const monday = (day: string) => addDays(day, -weekday(day)), last = addDays(monday(today), -7 * (weeks - 1));
  const first = monday(since) > last ? monday(since) : last;
  return Array.from({ length: 7 * weeks }, (_, i) => {
    const day = addDays(first, i), quests = by.get(day) ?? [];
    return { day, quests, done: quests.filter(q => q.confirmed_at).length, ahead: day > today };
  });
}
export const isCleared = (d: Day): boolean => d.quests.length > 0 && d.done === d.quests.length;
