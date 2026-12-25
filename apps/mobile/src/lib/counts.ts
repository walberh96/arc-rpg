// How far each quest has got on this phone, the timer that runs, and telling the server.
import { type Counts, counted, isDone, keyOf, timed, unheard } from './day';
import { read, write } from './store';
import { Offline, rows, type ServerQuest, supabase, type Today } from './supabase';

/** How far a quest has got on this phone, kept as it is counted, so closing the app loses nothing. */
const counts = (day: string): Counts => { const kept = read<Counts>('counts'); return kept?.day === day ? kept : { day, at: {} }; };
export const readCount = (day: string, q: ServerQuest): number => Math.min(q.goal, unheard(counts(day))[keyOf(q)] ?? q.progress);
export const writeCount = (day: string, q: ServerQuest, n: number, when?: number): void => write('counts', counted(counts(day), keyOf(q), n, when));
/** What an answer asked for then can't hold yet. */
export const mineSince = (day: string, asked: number): Record<string, number> => unheard(counts(day), asked);
/** When each was counted, by quest and workout. */
export const countedAt = (day: string): Record<string, number> => counts(day).when ?? {};

/** When the timer that is running started, so it goes on while the phone sleeps or the app is closed. */
export const readTimer = (day: string, q: ServerQuest): number | null => { const { since } = counts(day); return since?.key === keyOf(q) ? since.from : null; };
export const writeTimer = (day: string, q: ServerQuest, from: number | null): void => write('counts', timed(counts(day), keyOf(q), from));
export const timerRuns = (): boolean => !!read<Counts>('counts')?.since;
/** A timer ends with its quest: confirmed on the watch, swapped, its day over. */
export function endTimer(open: ServerQuest[]): void {
  const kept = read<Counts>('counts');
  if (kept?.since && !open.some(q => keyOf(q) === kept.since!.key)) write('counts', timed(kept, kept.since.key, null));
}

let telling: Promise<void> | null = null;
/** Tells the server the counts it does not have, one at a time, so the last one stands there too. Throws when it can't be reached: they go with the next one. */
export const tellCounts = (): Promise<void> => (telling ??= tell().finally(() => { telling = null; }));
async function tell(): Promise<void> {
  for (;;) {
    const today = read<Today>('today'), left = today ? unheard(counts(today.day)) : {};
    const q = today?.quests.find(x => !isDone(x) && left[keyOf(x)] !== undefined);
    if (!q) return;
    const key = keyOf(q), n = left[key];
    // Of this workout: a count that arrives after a swap must not land on the new one. A refusal is an answer too: that quest is closed.
    await rows(supabase.from('quests').update({ progress: Math.min(q.goal, n) }).eq('id', q.id).eq('workout', q.workout)).catch(e => { if (e instanceof Offline) throw e; });
    const now = counts(today!.day);
    if (now.at[key] === n) write('counts', { ...now, heard: { ...now.heard, [key]: Date.now() } });
  }
}
