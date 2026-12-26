// What the page shows, read straight from the tables: row-level security answers only with the person's own rows, and
// a read never issues a day. Only the phone does that, because it says where the person is.
import { type Character, QUEST_STATS, addDays, isRestDay, startDay } from '@rankborn/rules';
import { useCallback, useEffect, useState } from 'react';
import { localDay } from '../lib/day';
import { type DayRow, type Lifetime, readLifetime, rows, sayError, supabase, type Today } from '../lib/supabase';

type Person = { name: string; units: Today['units']; height_cm: number | null; weight_kg: number | null; timezone: string; state: Character };
type QuestRow = DayRow & { id: string; progress: number; swapped_from: string | null; cut: boolean };
export type SheetData = {
  today: Today;
  /** False while the phone has not opened yet today: the quests are the ones it will be sent. */
  issued: boolean;
  year: DayRow[]; lifetime: Lifetime[];
};

/** The date where the person is. A browser older than their zone answers with its own. */
const dateIn = (timeZone: string): string => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch { return localDay(); }
};

async function readSheet(): Promise<SheetData | null> {
  const [who] = await rows<Person>(supabase.from('characters').select('name, units, height_cm, weight_kg, timezone, state'));
  if (!who) return null;
  const here = dateIn(who.timezone), half = addDays(here, -185);
  const quests = (from: string, to: string) =>
    rows<QuestRow>(supabase.from('quests').select('id, day, stat, workout, unit, goal, progress, confirmed_at, swapped_from, cut').gte('day', from).lt('day', to).order('day'));
  // In two halves: the API answers with 1,000 rows at most.
  const [older, newer, lifetime] = await Promise.all([quests(addDays(here, -371), half), quests(half, addDays(here, 2)), readLifetime()]);
  const year = [...older, ...newer], last = year.at(-1)?.day ?? here, day = last > here ? last : here;
  const mine = year.filter(q => q.day === day);
  const today = {
    day, name: who.name, units: who.units, heightCm: who.height_cm, weightKg: who.weight_kg, rest: isRestDay(who.state, day), character: who.state,
    quests: mine.length
      ? QUEST_STATS.flatMap(stat => mine.filter(q => q.stat === stat).map(q => ({ ...q, confirmed: !!q.confirmed_at, swappedFrom: q.swapped_from })))
      : startDay(who.state, day).quests.map(q => ({ ...q, id: q.stat, swappedFrom: null })),
  };
  return { today, issued: mine.length > 0, year, lifetime };
}

/** The sheet, kept up with the phone: it is read again when a quest or the character changes, and when the tab is looked at. */
export function useSheet(userId: string) {
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'none' | 'failed'>('loading');
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    readSheet().then(s => { setSheet(s); setState(s ? 'ready' : 'none'); }, e => { setNote(sayError(e)); setState('failed'); });
  }, []);
  useEffect(() => {
    load();
    let soon: ReturnType<typeof setTimeout>;
    const changed = () => { clearTimeout(soon); soon = setTimeout(load, 300); }; // a confirmation changes several rows at once
    const looked = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', looked);
    const mine = { schema: 'public', filter: `user_id=eq.${userId}` };
    const live = supabase.channel('sheet')
      .on('postgres_changes', { ...mine, event: 'INSERT', table: 'quests' }, changed)
      .on('postgres_changes', { ...mine, event: 'UPDATE', table: 'quests' }, changed)
      .on('postgres_changes', { ...mine, event: 'UPDATE', table: 'characters' }, changed)
      .subscribe();
    return () => { clearTimeout(soon); document.removeEventListener('visibilitychange', looked); supabase.removeChannel(live); };
  }, [load, userId]);
  return { sheet, state, note, load };
}
