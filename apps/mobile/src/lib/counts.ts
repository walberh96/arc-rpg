// How far each quest has got on this phone, and the timer that runs.
import { type Counts, counted, keyOf, timed } from './day';
import { read, write } from './store';
import type { ServerQuest } from './supabase';

/** How far a quest has got on this phone, kept as it is counted, so closing the app loses nothing. */
const counts = (day: string): Counts => { const kept = read<Counts>('counts'); return kept?.day === day ? kept : { day, at: {} }; };
export const readCount = (day: string, q: ServerQuest): number => Math.min(q.goal, Math.max(q.progress, counts(day).at[keyOf(q)] ?? 0));
export const writeCount = (day: string, q: ServerQuest, n: number, when?: number): void => write('counts', counted(counts(day), keyOf(q), n, when));
/** When each was counted, by quest and workout. */
export const countedAt = (day: string): Record<string, number> => counts(day).when ?? {};
/** When the timer that is running started, so it goes on while the phone sleeps or the app is closed. */
export const readTimer = (day: string, q: ServerQuest): number | null => { const { since } = counts(day); return since?.key === keyOf(q) ? since.from : null; };
export const writeTimer = (day: string, q: ServerQuest, from: number | null): void => write('counts', timed(counts(day), keyOf(q), from));
