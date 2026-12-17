// Rank exams: every stat at or above the next rank's bar opens the exam; every task confirmed in one day
// passes it. docs/concept.md, "Ranks and exams".

import type { Character } from './game.ts';
import { type Measured, type Rank, RANK_BARS, RANKS, fromScale, openExam } from './scale.ts';
import { dayNumber, getWorkout, poolFor } from './workouts.ts';

export const POINTS_PER_RANK = 5;
/** Days to wait after a failed exam. */
export const EXAM_RETRY_DAYS = 3;
/** The bench press for ranks B and up: a fixed weight, or a share of the body weight once one is logged. */
const LIFT: Partial<Record<Rank, { kg: number; ofBody: number }>> = { B: { kg: 45, ofBody: 0.6 }, A: { kg: 67.5, ofBody: 0.9 }, S: { kg: 102.5, ofBody: 1.25 } };
/** The benchmark of each stat, as the starting test measured it. */
const BENCHMARK: Record<Measured, string> = { str: 'pushups', cor: 'situps', agi: 'squats', sta: 'run' };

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
  miss: { stat: Measured; workout: string; got: number; target: number } | null;
};

/** The exam as the day finds it: a day that ran out fails it, a wait that is over reopens it, stats that clear a bar open one. */
export function refreshExam(c: Character, date: string): Exam | null {
  let exam = c.exam ?? null;
  if (exam?.state === 'on' && exam.day !== null && dayNumber(exam.day) < dayNumber(date)) exam = { ...exam, state: 'wait', miss: null };
  if (exam?.state === 'wait' && exam.day !== null && dayNumber(date) >= dayNumber(exam.day) + EXAM_RETRY_DAYS) exam = null;
  if (exam && exam.state !== 'open') return exam;
  const next = openExam(c.stats, c.rank);
  return next ? { rank: next as Exclude<Rank, 'E'>, state: 'open', day: null, tasks: [], miss: null } : null;
}

/** The tasks: the bar of the next rank on each stat's benchmark, or on the first workout the person can do. */
export function examTasks(c: Character, rank: Exclude<Rank, 'E'>, weightKg: number | null): ExamTask[] {
  const bar = RANK_BARS[rank];
  const tasks: ExamTask[] = (Object.keys(BENCHMARK) as Measured[]).map(stat => {
    const own = getWorkout(BENCHMARK[stat])!;
    const wk = own.needs.some(n => c.limits.includes(n)) ? poolFor(stat, c.limits, c.gear)[0] : own;
    const body = fromScale(stat, bar);
    return { stat, workout: wk.id, unit: wk.unit, target: wk.unit === 'minutes' ? body : Math.max(1, Math.round(body * wk.scale)), done: false };
  });
  const lift = LIFT[rank];
  if (lift && c.gear.includes('barbell') && !c.limits.includes('push') && !c.limits.includes('hands')) {
    const kg = weightKg ? lift.ofBody * weightKg : lift.kg;
    tasks.push({ stat: 'str', workout: 'bench', unit: 'kg', target: Math.round(kg / 2.5) * 2.5, done: false });
  }
  return tasks;
}

/** Starts the open exam today. */
export function startExam(c: Character, date: string, weightKg: number | null): Character {
  const exam = refreshExam(c, date);
  if (exam?.state !== 'open') throw new RangeError('no open exam');
  return { ...c, exam: { ...exam, state: 'on', day: date, tasks: examTasks(c, exam.rank, weightKg) } };
}

export type ExamResult = { character: Character; outcome: 'task' | 'passed' | 'failed' };

/**
 * One task of today's exam: done, or what the person really managed. Falling short fails the exam and the
 * next attempt waits; the last task done passes it, which grants the rank and 5 points.
 */
export function examTask(c: Character, date: string, index: number, got?: number): ExamResult {
  const exam = c.exam;
  if (exam?.state !== 'on' || exam.day !== date) throw new RangeError('no exam today');
  const task = exam.tasks[index];
  if (!task || task.done) throw new RangeError('no such task');
  if (got !== undefined && got < task.target)
    return { character: { ...c, exam: { ...exam, state: 'wait', miss: { stat: task.stat, workout: task.workout, got, target: task.target } } }, outcome: 'failed' };
  const tasks = exam.tasks.map((t, i) => (i === index ? { ...t, done: true } : t));
  if (tasks.every(t => t.done)) {
    const passed: Character = { ...c, rank: exam.rank, points: c.points + POINTS_PER_RANK, exam: null };
    return { character: { ...passed, exam: refreshExam(passed, date) }, outcome: 'passed' };
  }
  return { character: { ...c, exam: { ...exam, tasks } }, outcome: 'task' };
}

export const nextRank = (rank: Rank): Rank | null => RANKS[RANKS.indexOf(rank) + 1] ?? null;
