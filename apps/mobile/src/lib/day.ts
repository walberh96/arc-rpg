// The day on this phone, and what is left of it. Pure, so the notices, the widgets and their tests use the same.
import { dayNumber, type Quest } from '@rankborn/rules';

/** Today's date on this phone, "2026-12-25". */
export const localDay = (now = new Date()): string => new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
/** Where this phone is: its time zone, and how far it is from UTC, for a server that does not know that zone yet. */
export function whereabouts(now = new Date()): { timezone: string; offset: string } {
  const m = -now.getTimezoneOffset(), two = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  return { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, offset: `${m < 0 ? '-' : '+'}${two(m / 60)}:${two(m % 60)}` };
}
/** The phone holds an older day than today: without signal its quests cannot be confirmed any more. */
export const isStale = (t: { day: string }, now = new Date()): boolean => dayNumber(t.day) < dayNumber(localDay(now));

/** One weight a day, as the server keeps them: the day's last. */
export const lastOfEachDay = (samples: { at: Date; kg: number }[]): { day: string; kg: number }[] =>
  Object.entries(Object.fromEntries([...samples].sort((a, b) => a.at.getTime() - b.at.getTime()).map(s => [localDay(s.at), Math.round(s.kg * 100) / 100])))
    .map(([day, kg]) => ({ day, kg }));
/** The minutes of some workouts. Those that overlap are one kept by two apps, and the longest counts. */
export function minutesOf(workouts: { from: Date; to: Date; minutes: number }[]): number {
  let total = 0, longest = 0, end = -Infinity;
  for (const w of [...workouts].sort((a, b) => a.from.getTime() - b.from.getTime())) {
    if (w.from.getTime() >= end) { total += longest; longest = 0; }
    longest = Math.max(longest, w.minutes);
    end = Math.max(end, w.to.getTime());
  }
  return total + longest;
}

/** A quest as a device shows it: `waiting` is confirmed on this phone and not yet at the server, for want of signal. */
type Shown = Quest & { id?: string; waiting?: boolean };
export const isDone = (q: Shown): boolean => q.confirmed || !!q.waiting;
/** How far each quest has got, when that was counted, when the server said it had it, and the timer that is running: one
 *  at a time. All by quest and workout. */
export type Counts = { day: string; at: Record<string, number>; when?: Record<string, number>; heard?: Record<string, number>; since?: { key: string; from: number } | null };
export const keyOf = (q: { id: string; workout: string }): string => `${q.id} ${q.workout}`;
/** The phone and the watch each keep theirs, with the time it was counted: the last one stands, so an undo does too. */
export const counted = (counts: Counts, key: string, n: number, when = Date.now()): Counts =>
  ({ ...counts, at: { ...counts.at, [key]: n }, when: { ...counts.when, [key]: when }, heard: Object.fromEntries(Object.entries(counts.heard ?? {}).filter(([k]) => k !== key)) });
/** The counts of this phone that the server did not have yet when it was asked, so its answer can't hold them. Without a time: the ones it still does not have. */
export const unheard = (counts: Counts, asked = Infinity): Record<string, number> =>
  Object.fromEntries(Object.entries(counts.at).filter(([key]) => !((counts.heard?.[key] ?? Infinity) < asked)));
/** A day the server answered with, and on top of it what this phone did that the answer can't hold: its counts, and the
 *  confirmations that wait for signal. */
export function withMine<T extends { quests: (Quest & { id: string; waiting?: boolean })[] }>(t: T, counts: Record<string, number>, waiting: string[]): T {
  return {
    ...t, quests: t.quests.map(q => {
      const waits = !q.confirmed && waiting.includes(q.id);
      return q.confirmed ? q : { ...q, waiting: waits, progress: waits ? q.goal : Math.min(q.goal, counts[keyOf(q)] ?? q.progress) };
    }),
  };
}
/** A timer starts, or with null stops. What the one before it ran goes into its quest's count, so no minute is lost or
 *  counted twice: one thing is done at a time, and a start for another quest ends it. */
export function timed(counts: Counts, key: string, from: number | null, now = Date.now()): Counts {
  const was = counts.since, kept = was ? counted(counts, was.key, (counts.at[was.key] ?? 0) + Math.max(0, now - was.from) / 60000, now) : counts;
  return { ...kept, since: from === null ? null : { key, from } };
}
/** The day's effort, 0 to 1: the only heat there is. */
export const heatOf = (quests: Shown[]): number =>
  quests.length ? quests.reduce((a, q) => a + (isDone(q) ? 1 : Math.min(1, q.progress / q.goal)), 0) / quests.length : 0;
/** The next quest that is still open, in the day's order, after one of them or from the start. */
export const nextQuest = <Q extends Shown>(quests: Q[], after?: string): Q | undefined => {
  // A day not issued yet has no ids: none of its quests is the one to go on after.
  const open = quests.filter(q => !isDone(q) && (!after || q.id !== after)), from = after ? quests.findIndex(q => q.id === after) : -1;
  return open.find(q => quests.indexOf(q) > from) ?? open[0];
};
