// Measuring: the benchmark of each stat, measuring one again, and the rank exams, which are the same
// measurement at the next rank's bar. docs/concept.md, "One scale for every stat" and "Ranks and exams".

import type { Character } from './game.ts';
import { type Measured, type Rank, RANK_BARS, type Stat, bodyOf, measure, openExam } from './scale.ts';
import { type Workout, canDo, dayNumber, getWorkout } from './workouts.ts';

export const POINTS_PER_RANK = 5;
/** Days to wait after a failed exam. */
export const EXAM_RETRY_DAYS = 3;
/** The bench press for ranks B and up: a fixed weight, or a share of the body weight once one is logged. */
const LIFT: Partial<Record<Rank, { kg: number; ofBody: number }>> = { B: { kg: 45, ofBody: 0.6 }, A: { kg: 67.5, ofBody: 0.9 }, S: { kg: 102.5, ofBody: 1.25 } };
/**
 * What measures each stat: the first of these the person can do, and how many of it are worth one of the
 * first (3 seated punches for a squat). The last of each needs nothing. The worths are estimates.
 */
const BENCHMARKS: Record<Measured, Record<string, number>> = {
  str: { pushups: 1, inclinepush: 1.5, chairpush: 0.5, leglifts: 2, squeezes: 1 },
  cor: { situps: 1, kneeraise: 3, twists: 3, braces: 0.5 },
  agi: { squats: 1, sidesteps: 2, punches: 3, toetaps: 3, armcircles: 3 },
  sta: { run: 1, stairs: 1, walk: 3, armbike: 2, march: 3, chairdance: 3 },
};
export const benchmark = (stat: Measured, who: Pick<Character, 'limits' | 'gear'>): Workout =>
  Object.keys(BENCHMARKS[stat]).map(id => getWorkout(id)!).find(wk => canDo(who, wk))!;
/** What a result of one of a stat's benchmarks is on the scale, fraction and all. */
export const onScale = (stat: Measured, workout: string, n: number): number => measure(stat, n / BENCHMARKS[stat][workout]);
/** A place on the scale as that benchmark shows it: Agility 3 is 30 squats in a minute, or 90 seated punches. */
export const inBody = (stat: Measured, workout: string, value: number): number => Math.round(bodyOf(stat, value) * BENCHMARKS[stat][workout]);
/** The most a test may claim: well over the last rank's bar, with any stand-in. Resolve's is days of a week. */
export const TEST_MAX: Record<Stat, number> = { str: 1000, cor: 1000, agi: 400, sta: 600, res: 7 };

type Tested = Pick<Character, 'tests' | 'limits' | 'gear'>;
/** Whether the workout that measured the stat is the one that would today. A limit added or lifted can bring another. */
export const isMeasured = (c: Tested, stat: Measured): boolean => c.tests[stat]?.workout === benchmark(stat, c).id;
/** Where the body is on the scale: the stat, or under it when the last test came out lower. */
export const bodyAt = (c: Tested & Pick<Character, 'stats' | 'progress'>, stat: Measured): number =>
  Math.max(1, c.stats[stat] + c.progress[stat] - (c.tests[stat]?.over ?? 0));

/**
 * Measuring a stat again: it can raise the stat, never lower it, and the result is kept as what the body
 * did that day. The exam moves on with the day, so call refreshExam after it.
 */
export function measured(c: Character, stat: Measured, n: number, date: string): Character {
  const workout = benchmark(stat, c).id, value = onScale(stat, workout, n), before = c.stats[stat] + c.progress[stat], first = !c.tests[stat];
  const now = Math.max(value, before), whole = Math.floor(now + 1e-9);
  return {
    ...c,
    stats: { ...c.stats, [stat]: whole }, progress: { ...c.progress, [stat]: Math.max(0, now - whole) },
    tests: { ...c.tests, [stat]: { n, day: date, workout, over: now - value } },
    // The first test is where the stat starts: before it there was nothing to compare with.
    start: first ? { ...c.start, [stat]: Math.floor(value + 1e-9) } : c.start,
  };
}

export type ExamTask = {
  stat: Measured;
  workout: string;
  /** Reps (in one go; for Agility, in a minute), minutes without stopping, or a lift in kg. */
  unit: 'reps' | 'minutes' | 'kg';
  target: number;
  done: boolean;
};

export type Exam = {
  rank: Exclude<Rank, 'E'>;
  /** open: the card on Today. on: being taken today. wait: failed, the next attempt waits. */
  state: 'open' | 'on' | 'wait';
  /** The day it was taken (on), or failed (wait). */
  day: string | null;
  tasks: ExamTask[];
  /** What fell short, while waiting; null when the day ran out. */
  miss: { stat: Measured; workout: string; unit: ExamTask['unit']; got: number; target: number } | null;
};

/** The exam as the day finds it: a day that ran out fails it, a wait that is over reopens it, stats that clear a bar open one. */
export function refreshExam(c: Character, date: string): Exam | null {
  let exam = c.exam;
  if (exam?.state === 'on' && exam.day !== null && dayNumber(exam.day) < dayNumber(date)) exam = { ...exam, state: 'wait', miss: null };
  if (exam?.state === 'wait' && exam.day !== null && dayNumber(date) >= dayNumber(exam.day) + EXAM_RETRY_DAYS) exam = null;
  if (exam && exam.state !== 'open') return exam;
  const next = openExam(c.stats, c.rank);
  return next ? { rank: next, state: 'open', day: null, tasks: [], miss: null } : null;
}

/** The tasks: the bar of the next rank on each stat's benchmark, and the bench press from rank B with a barbell. */
export function examTasks(c: Character, rank: Exclude<Rank, 'E'>, weightKg: number | null): ExamTask[] {
  const tasks: ExamTask[] = (Object.keys(BENCHMARKS) as Measured[]).map(stat => {
    const wk = benchmark(stat, c);
    return { stat, workout: wk.id, unit: wk.unit, target: inBody(stat, wk.id, RANK_BARS[rank]), done: false };
  });
  const lift = LIFT[rank];
  if (lift && canDo(c, getWorkout('bench')!)) {
    const kg = weightKg ? lift.ofBody * weightKg : lift.kg;
    tasks.push({ stat: 'str', workout: 'bench', unit: 'kg', target: Math.round(kg / 2.5) * 2.5, done: false });
  }
  return tasks;
}

/** Starts the open exam today. */
export function startExam(c: Character, date: string, weightKg: number | null): Character {
  const exam = refreshExam(c, date);
  if (exam?.state !== 'open' || c.resting) throw new RangeError('no open exam');
  return { ...c, exam: { ...exam, state: 'on', day: date, tasks: examTasks(c, exam.rank, weightKg) } };
}

export type ExamResult = { character: Character; outcome: 'task' | 'passed' | 'failed' };

/**
 * One task of today's exam, with what the person really managed. At the target or over it the task is done;
 * short of it the exam fails and the next attempt waits, and the stat stays. The last task done passes the
 * exam, which grants the rank and 5 points.
 */
export function examTask(c: Character, date: string, index: number, got: number): ExamResult {
  const exam = c.exam;
  if (exam?.state !== 'on' || exam.day !== date) throw new RangeError('no exam today');
  const task = exam.tasks[index];
  if (!task || task.done) throw new RangeError('no such task');
  if (got < task.target) {
    const { stat, workout, unit, target } = task;
    return { character: { ...c, exam: { ...exam, state: 'wait', miss: { stat, workout, unit, got, target } } }, outcome: 'failed' };
  }
  // People stop at the bar: what is not over where the body already was is no measurement of it. Nor is a workout that a
  // limit changed since then no longer measures the stat with.
  const { stat, workout } = task, says = workout === benchmark(stat, c).id && (!isMeasured(c, stat) || onScale(stat, workout, got) > bodyAt(c, stat));
  const after = says ? measured(c, stat, got, date) : c;
  const tasks = exam.tasks.map((t, i) => (i === index ? { ...t, done: true } : t));
  if (!tasks.every(t => t.done)) return { character: { ...after, exam: { ...exam, tasks } }, outcome: 'task' };
  const passed: Character = { ...after, rank: exam.rank, points: c.points + POINTS_PER_RANK, exam: null };
  return { character: { ...passed, exam: refreshExam(passed, date) }, outcome: 'passed' };
}
