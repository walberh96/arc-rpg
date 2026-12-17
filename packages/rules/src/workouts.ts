// The workouts, and which four a day issues. docs/concept.md, "Workouts".
// This table is a stand-in for a real database: 29 workouts, to be grown and reviewed by a trainer.

import type { Measured } from './scale.ts';

/** What a person can't do, for an injury or for good. */
export type Limit = 'run' | 'impact' | 'floor' | 'knees' | 'push' | 'hands' | 'stand';
/** Equipment a person owns. None is needed. */
export type Gear = 'dumbbells' | 'barbell' | 'pullup' | 'bands' | 'kettlebell' | 'rope';

export type Workout = {
  id: string;
  name: string;
  stat: Measured;
  /** Every Stamina workout is in minutes; the rest are in reps. */
  unit: 'reps' | 'minutes';
  /** What it asks of the body: a workout is out when the person has one of these limits. */
  needs: Limit[];
  gear?: Gear;
  /** The muscles it works. */
  focus: string;
  /** Share of the stat's rep count that this workout asks for. */
  scale: number;
  /** 0 is the main pool, 1 an adapted workout, 2 the last resort that needs nothing. */
  pool: 0 | 1 | 2;
  /** Done outside, so "I can't go outside" rules it out for the day. */
  outdoor?: boolean;
};

const w = (
  id: string, name: string, stat: Measured, needs: Limit[], focus: string,
  more: { scale?: number; gear?: Gear; pool?: 0 | 1 | 2; outdoor?: boolean } = {},
): Workout => ({
  id, name, stat, unit: stat === 'sta' ? 'minutes' : 'reps', needs, focus,
  scale: more.scale ?? 1, pool: more.pool ?? 0, ...(more.gear ? { gear: more.gear } : {}), ...(more.outdoor ? { outdoor: true } : {}),
});

export const WORKOUTS: Workout[] = [
  w('pushups', 'Push-ups', 'str', ['floor', 'push', 'hands'], 'chest'),
  w('pikepush', 'Pike push-ups', 'str', ['floor', 'push', 'hands'], 'shoulders', { scale: 0.5 }),
  w('dips', 'Chair dips', 'str', ['push', 'hands'], 'triceps', { scale: 0.6 }),
  w('pullups', 'Pull-ups', 'str', ['hands'], 'back', { scale: 0.2, gear: 'pullup' }),
  w('dbpress', 'Dumbbell press', 'str', ['push', 'hands'], 'shoulders', { scale: 0.5, gear: 'dumbbells' }),
  w('dbcurl', 'Dumbbell curls', 'str', ['hands'], 'biceps', { scale: 0.5, gear: 'dumbbells' }),
  w('bench', 'Bench press', 'str', ['push', 'hands'], 'chest', { scale: 0.4, gear: 'barbell' }),
  w('kbswing', 'Kettlebell swings', 'str', ['hands', 'stand'], 'hips and back', { scale: 0.6, gear: 'kettlebell' }),
  w('bandrows', 'Band rows', 'str', ['hands'], 'back', { scale: 0.6, gear: 'bands' }),
  w('wallpush', 'Wall push-ups', 'str', ['push', 'stand', 'hands'], 'chest', { pool: 1 }),
  w('leglifts', 'Seated leg lifts', 'str', [], 'thighs', { pool: 2 }),

  w('situps', 'Sit-ups', 'cor', ['floor'], 'abs'),
  w('legraises', 'Leg raises', 'cor', ['floor'], 'lower abs', { scale: 0.6 }),
  w('bicycles', 'Bicycle crunches', 'cor', ['floor'], 'obliques'),
  w('hangraise', 'Hanging raises', 'cor', ['hands'], 'abs', { scale: 0.3, gear: 'pullup' }),
  w('kneeraise', 'Knee raises', 'cor', ['stand'], 'abs', { pool: 1 }),
  w('twists', 'Seated twists', 'cor', [], 'obliques', { pool: 2 }),

  w('squats', 'Squats', 'agi', ['knees', 'stand'], 'legs'),
  w('lunges', 'Lunges', 'agi', ['knees', 'stand'], 'legs and glutes'),
  w('jumpsquat', 'Jump squats', 'agi', ['knees', 'stand', 'impact'], 'legs', { scale: 0.5 }),
  w('jumprope', 'Jump rope', 'agi', ['impact', 'stand', 'hands'], 'calves', { scale: 2, gear: 'rope' }),
  w('sidesteps', 'Side steps', 'agi', ['stand'], 'hips', { pool: 1 }),
  w('punches', 'Seated punches', 'agi', ['hands'], 'shoulders', { pool: 1 }),
  w('toetaps', 'Toe taps', 'agi', [], 'calves', { pool: 2 }),

  w('run', 'Run', 'sta', ['run', 'impact', 'stand'], 'heart and lungs', { outdoor: true }),
  w('stairs', 'Stair climb', 'sta', ['knees', 'stand'], 'heart and legs'),
  w('walk', 'Brisk walk', 'sta', ['stand'], 'heart and lungs', { pool: 1, outdoor: true }),
  w('armbike', 'Arm cycling', 'sta', ['hands'], 'heart and arms', { pool: 1 }),
  w('march', 'Seated march', 'sta', [], 'heart and lungs', { pool: 2 }),
];

export const getWorkout = (id: string): Workout | undefined => WORKOUTS.find(x => x.id === id);

/** The order a day's quests are issued in. */
export const QUEST_STATS: Measured[] = ['str', 'cor', 'agi', 'sta'];

/** The workouts a person draws from for one stat: the lowest pool that has one they can do. So there is always a quest. */
export function poolFor(stat: Measured, limits: Limit[], gear: Gear[]): Workout[] {
  const can = WORKOUTS.filter(x => x.stat === stat && !x.needs.some(n => limits.includes(n)) && (!x.gear || gear.includes(x.gear)));
  const best = Math.min(...can.map(x => x.pool));
  return can.filter(x => x.pool === best);
}

/** A calendar date, "2026-12-17", as a count of days. */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

/** Monday is 0, Sunday is 6. */
export const weekday = (date: string): number => (new Date(dayNumber(date) * 86400000).getUTCDay() + 6) % 7;

/** One workout per stat, rotating through its pool by date, so two days in a row differ when there is a choice. */
export function pickWorkouts(limits: Limit[], gear: Gear[], date: string): Workout[] {
  return QUEST_STATS.map((stat, i) => {
    const pool = poolFor(stat, limits, gear);
    return pool[(dayNumber(date) + i * 3) % pool.length];
  });
}
