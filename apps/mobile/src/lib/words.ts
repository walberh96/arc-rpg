// The app's numbers as words, said the same way on every screen, in the System log, in a notification and on a widget.
import {
  type Character, type ExamTask, type Limit, type Measured, POINTS_PER_LEVEL, POINTS_PER_RANK, POINTS_PER_STREAK_MARK, type Stat, type SwapReason, type Units,
  type Unlock, benchmark, bodyAt, formatAmount, formatLift, formatWeight, getWorkout, inBody, isMeasured,
} from '@arc-rpg/rules';
import type { LogEvent, ServerQuest } from './supabase';
import { RANK_NAME, STAT_NAME } from './theme.ts';

export const nameOf = (workout: string): string => getWorkout(workout)?.name ?? workout;
/** A workout's name inside a sentence. */
export const lower = (workout: string): string => { const n = nameOf(workout); return n[0].toLowerCase() + n.slice(1); };
export const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

/** "Dec 17", from a calendar date. */
export const shortDay = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
/** "Thursday". */
export const weekdayName = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
/** Monday first, as the rest days count them. */
export const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Minutes as "14:05". */
export const clock = (min: number): string => {
  const s = Math.max(0, Math.round(min * 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What a quest is, under its name: its stat and what it works, or what changed about it today. */
export const aboutQuest = (q: Pick<ServerQuest, 'stat' | 'workout' | 'cut'> & { swappedFrom?: string | null }): string =>
  `${STAT_NAME[q.stat]}, ${q.swappedFrom ? `instead of ${lower(q.swappedFrom)}` : q.cut ? 'cut for today' : getWorkout(q.workout)?.focus ?? ''}`;

const DOING: Record<string, string> = { run: 'running', stairs: 'climbing stairs', walk: 'brisk walking', armbike: 'arm cycling', march: 'seated marching' };
/** A measurement in the body: "60 push-ups in one go", "35 squats in a minute", "15 minutes of running without stopping". */
export const bodyText = (stat: Measured, workout: string, n: number): string =>
  stat === 'sta' ? `${plural(n, 'minute')} of ${DOING[workout] ?? lower(workout)} without stopping` : `${n} ${lower(workout)} ${stat === 'agi' ? 'in a minute' : 'in one go'}`;

/** What a stat's number is in this body: what the test measured, or about what, once quests have moved it since. */
export function meaning(c: Character, stat: Stat): string {
  if (stat === 'res') return 'Grows each day you clear all four quests';
  const test = c.tests[stat];
  if (!test) return 'Not measured yet';
  const workout = benchmark(stat, c).id, day = shortDay(test.day);
  if (!isMeasured(c, stat)) return `${test.n} ${lower(test.workout)} on ${day}. Your limits changed since: measure it with ${lower(workout)}, and its quest grows again`;
  const now = inBody(stat, workout, bodyAt(c, stat));
  return `${now === Math.round(test.n) ? `${bodyText(stat, workout, now)}, measured ${day}` : `About ${bodyText(stat, workout, now)}. Measured ${test.n} on ${day}`}${test.over >= 0.5 ? '. Its quests follow this until it catches up' : ''}`;
}

/** An exam's task: "30 push-ups in one go", "Bench press, 105 lb once". */
export const taskText = (t: Pick<ExamTask, 'stat' | 'workout' | 'unit' | 'target'>, units: Units): string =>
  t.unit === 'kg' ? `${nameOf(t.workout)}, ${formatLift(t.target, units)} once` : bodyText(t.stat, t.workout, t.target);
export const resultText = (n: number, unit: ExamTask['unit'], units: Units): string => (unit === 'kg' ? formatLift(n, units) : formatAmount(n, unit));

export const LIMIT_NAME: Record<Limit, string> = {
  run: 'Running', impact: 'Jumping or high impact', floor: 'Getting down on the floor', knees: 'Squatting or kneeling', back: 'Bending or loading my back',
  push: 'Pushing or holding myself up with my arms', hands: 'Using my hands or wrists', stand: 'Exercising on my feet', legs: 'Moving my legs',
};
/** Why not today, as the person would say it. */
export const REASON: Record<SwapReason, string> = {
  run: "I can't run today", impact: "I can't jump today", floor: "I can't get down on the floor today", knees: 'My knees hurt today', back: 'My back hurts today',
  push: "I can't push with my arms today", hands: 'My hands or wrists hurt today', stand: "I can't be on my feet today", legs: "I can't move my legs today",
  gear: "I don't have my gear with me", outside: "I can't go outside",
};

/** One line of the System log: what happened, and what it changed. Null for what the log keeps to itself. */
export function eventText({ kind, data: d }: LogEvent, units: Units): { title: string; detail?: string } | null {
  switch (kind) {
    case 'character-created': return { title: 'Character created' };
    case 'day-issued': return { title: 'Daily quest issued', detail: d.quests.map((q: { workout: string; goal: number; unit: 'reps' | 'minutes' }) => `${nameOf(q.workout)}, ${formatAmount(q.goal, q.unit)}`).join('. ') };
    case 'quest-confirmed': {
      const { paid } = d, day = paid.day ? `Day cleared, ${paid.day.streak}-day streak. ` : '', level = paid.levels?.length ? `Level ${paid.levels.at(-1)}. ` : '';
      const rose = paid.statRose ? `${STAT_NAME[paid.stat as Stat]} rose to ${paid.statRose}. ` : '';
      return { title: `${nameOf(d.quest)} confirmed, +${paid.xp} XP`, detail: (day + level + rose).trim() || undefined };
    }
    case 'quest-swapped': return { title: `${nameOf(d.from)} swapped for ${lower(d.to)}`, detail: REASON[d.reason as SwapReason] };
    case 'quest-cut': return { title: `${nameOf(d.quest)} cut to ${formatAmount(d.to, d.unit)}`, detail: `It asked for ${formatAmount(d.from, d.unit)}` };
    case 'streak-lost': return { title: `Streak ended at ${plural(d.streak, 'day')}`, detail: 'A training day passed without being cleared' };
    case 'stats-slipped': return { title: 'Stats slipped', detail: slipText(d) };
    case 'point-placed': return { title: `Point placed on ${STAT_NAME[d.stat as Stat]}` };
    case 'retested': return { title: `${STAT_NAME[d.stat as Stat]} measured: ${d.measured}`, detail: d.after > d.before ? `It rose from ${d.before} to ${d.after}` : `It stays at ${d.after}` };
    case 'weight-logged': return { title: `Weight logged: ${formatWeight(d.kg, units)}` };
    case 'exam-opened': return { title: `Rank ${d.rank} exam open` };
    case 'exam-started': return { title: `Rank ${d.rank} exam started` };
    case 'exam-task': return { title: `Exam task confirmed`, detail: `${taskText(d as ExamTask, units)}` };
    case 'exam-passed': return { title: `Rank ${d.rank} earned`, detail: `${RANK_NAME[d.rank as keyof typeof RANK_NAME]}. 5 stat points to place` };
    case 'exam-failed': return { title: `Rank ${d.rank} exam failed`, detail: `It asked for ${taskText(d as ExamTask, units)}. You managed ${resultText(d.got, d.unit, units)}` };
    case 'rest-started': return { title: 'Full rest started', detail: 'No quests, and the streak holds' };
    case 'rest-ended': return { title: 'Full rest ended' };
    case 'settings-changed': return { title: 'Settings changed' };
    default: return null;
  }
}
/** "Strength 6 to 5, Core 5 to 4", or what a slip smaller than a point says. */
export function slipText(d: Record<string, any>): string { // eslint-disable-line @typescript-eslint/no-explicit-any
  const fell = (Object.keys(d.before ?? {}) as Stat[]).filter(s => d.after[s] < d.before[s]).map(s => `${STAT_NAME[s]} ${d.before[s]} to ${d.after[s]}`);
  return fell.length ? fell.join(', ') : 'A little, on every stat. No number changed';
}

/** Something still ahead: what it is, and what is left for it. */
export function unlockText(u: Unlock): { title: string; detail: string } {
  switch (u.kind) {
    case 'level': return { title: `Level ${u.level}`, detail: `${fmt(u.xp)} XP to go. It gives ${POINTS_PER_LEVEL} stat points` };
    case 'streak': return { title: `${u.mark} days in a row`, detail: `${plural(u.days, 'day')} to go. It gives ${POINTS_PER_STREAK_MARK} stat points` };
    case 'rank': return {
      title: `Rank ${u.rank}, ${RANK_NAME[u.rank]}`,
      detail: u.short.length ? `Its exam opens when every stat measures ${u.short[0].bar}. Short: ${u.short.map(s => `${STAT_NAME[s.stat]} ${s.value}`).join(', ')}` : `Your stats clear the bar. Its exam gives ${POINTS_PER_RANK} stat points`,
    };
    case 'workout': return { title: nameOf(u.workout), detail: `Joins your quests when ${STAT_NAME[u.stat]} measures ${u.at}` };
  }
}
