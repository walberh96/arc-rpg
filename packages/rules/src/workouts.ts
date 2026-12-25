// The workouts, and which ones a person draws from. docs/concept.md, "Workouts".
// How each one is done is in howto.ts. Still to be reviewed by a trainer or a physiotherapist.

import type { Measured } from './scale.ts';

/** What a person can't do, for an injury or for good. */
export type Limit = 'run' | 'impact' | 'floor' | 'knees' | 'back' | 'push' | 'hands' | 'stand' | 'legs';
export const LIMITS: Limit[] = ['run', 'impact', 'floor', 'knees', 'back', 'push', 'hands', 'stand', 'legs'];
/** Everything some limits rule out: legs that don't move do nothing that runs, jumps, kneels, stands or gets down on the floor. */
export const ruledOut = (limits: Limit[]): Limit[] => (limits.includes('legs') ? [...limits, 'run', 'impact', 'floor', 'knees', 'stand'] : limits);
/** Equipment a person owns. None is needed. */
export type Gear = 'dumbbells' | 'barbell' | 'pullup' | 'bands' | 'kettlebell' | 'rope' | 'bike';
export const GEAR: Gear[] = ['dumbbells', 'barbell', 'pullup', 'bands', 'kettlebell', 'rope', 'bike'];
/** Whether a workout is done with a weight, so its quest has to say how heavy. */
export const isLoaded = (wk: Workout): boolean => wk.gear === 'dumbbells' || wk.gear === 'barbell' || wk.gear === 'kettlebell';

export type Workout = {
  id: string;
  name: string;
  stat: Measured;
  /** Every Stamina workout is in minutes, and so is a hold (a plank); the rest are in reps. */
  unit: 'reps' | 'minutes';
  /** What it asks of the body: a workout is out when the person has one of these limits. */
  needs: Limit[];
  gear?: Gear;
  /** The muscles it works. */
  focus: string;
  /** Share of the day's amount (reps, or Stamina's minutes) that this workout asks for. */
  scale: number;
  /** 0 is the main pool, 1 an adapted workout, 2 one done in a chair. */
  pool: 0 | 1 | 2;
  /** The stat's number that unlocks it. */
  from: number;
  /** The last number it is given at: past it an easier workout leaves the pool. */
  to: number;
  /** Done outside, so "I can't go outside" rules it out for the day. */
  outdoor?: boolean;
};

type More = { scale?: number; gear?: Gear; from?: number; to?: number; outdoor?: boolean; hold?: boolean };
const one = (stat: Measured, pool: 0 | 1 | 2) => (id: string, name: string, needs: Limit[], focus: string, more: More = {}): Workout => ({
  id, name, stat, unit: stat === 'sta' || more.hold ? 'minutes' : 'reps', needs, focus,
  scale: more.scale ?? 1, pool, from: more.from ?? 1, to: more.to ?? Infinity,
  ...(more.gear ? { gear: more.gear } : {}), ...(more.outdoor ? { outdoor: true } : {}),
});
const str = one('str', 0), cor = one('cor', 0), agi = one('agi', 0), sta = one('sta', 0);

// The order is the order of the rotation: it alternates what is worked, and keeps the jumps of Agility apart.
export const WORKOUTS: Workout[] = [
  str('kneepush', 'Knee push-ups', ['floor', 'knees', 'push', 'hands'], 'chest', { to: 2 }),
  str('supermans', 'Supermans', ['floor', 'back'], 'back', { scale: 0.4, to: 4 }),
  str('inclinepush', 'Incline push-ups', ['push', 'hands', 'stand'], 'chest', { to: 2 }),
  str('bridges', 'Glute bridges', ['floor'], 'glutes', { to: 6 }),
  str('pushups', 'Push-ups', ['floor', 'push', 'hands'], 'chest', { from: 2 }),
  str('deadhang', 'Dead hang', ['hands', 'stand'], 'grip and back', { scale: 0.02, hold: true, gear: 'pullup', to: 3 }),
  str('dbrow', 'Dumbbell rows', ['back', 'hands'], 'back', { scale: 0.5, gear: 'dumbbells' }),
  str('dips', 'Chair dips', ['push', 'hands', 'legs'], 'triceps', { scale: 0.4, from: 3, to: 5 }),
  str('snowangels', 'Reverse snow angels', ['floor'], 'upper back', { scale: 0.5, from: 2 }),
  str('pikepush', 'Pike push-ups', ['floor', 'push', 'hands'], 'shoulders', { scale: 0.5, from: 4 }),
  str('pullups', 'Pull-ups', ['hands', 'stand'], 'back', { scale: 0.2, gear: 'pullup', from: 4 }),
  str('dbpress', 'Dumbbell press', ['push', 'hands'], 'shoulders', { scale: 0.5, gear: 'dumbbells' }),
  str('bandrows', 'Band rows', ['hands'], 'back', { scale: 0.6, gear: 'bands' }),
  str('bench', 'Bench press', ['push', 'hands'], 'chest', { scale: 0.4, gear: 'barbell', from: 3 }),
  str('singlebridge', 'Single-leg bridges', ['floor'], 'glutes', { scale: 0.5, from: 4 }),
  str('widepush', 'Wide push-ups', ['floor', 'push', 'hands'], 'chest', { scale: 0.8, from: 3 }),
  str('barrow', 'Barbell rows', ['back', 'hands', 'stand'], 'back', { scale: 0.4, gear: 'barbell', from: 3 }),
  str('diamondpush', 'Diamond push-ups', ['floor', 'push', 'hands'], 'triceps', { scale: 0.5, from: 5 }),
  str('dbcurl', 'Dumbbell curls', ['hands'], 'biceps', { scale: 0.5, gear: 'dumbbells' }),
  str('declinepush', 'Decline push-ups', ['floor', 'push', 'hands'], 'upper chest', { scale: 0.7, from: 6 }),
  str('kbdeadlift', 'Kettlebell deadlifts', ['back', 'hands', 'stand'], 'hips and back', { scale: 0.5, gear: 'kettlebell' }),
  str('bandpress', 'Band chest press', ['push', 'hands'], 'chest', { scale: 0.6, gear: 'bands' }),
  str('dbdeadlift', 'Dumbbell deadlifts', ['back', 'hands', 'stand'], 'back of the legs', { scale: 0.5, gear: 'dumbbells' }),
  str('hindupush', 'Hindu push-ups', ['floor', 'back', 'push', 'hands'], 'shoulders and chest', { scale: 0.4, from: 7 }),
  str('chinups', 'Chin-ups', ['hands', 'stand'], 'back and biceps', { scale: 0.2, gear: 'pullup', from: 4 }),
  str('ohp', 'Overhead press', ['back', 'push', 'hands', 'stand'], 'shoulders', { scale: 0.3, gear: 'barbell', from: 3 }),
  str('deadlift', 'Deadlifts', ['back', 'hands', 'stand'], 'back and legs', { scale: 0.25, gear: 'barbell', from: 3 }),
  str('dbfloorpress', 'Dumbbell floor press', ['floor', 'push', 'hands'], 'chest', { scale: 0.5, gear: 'dumbbells' }),
  str('bandpull', 'Band pull-aparts', ['hands'], 'upper back', { scale: 0.6, gear: 'bands' }),
  str('plyopush', 'Explosive push-ups', ['floor', 'push', 'hands', 'impact'], 'chest', { scale: 0.3, from: 9 }),
  str('kbswing', 'Kettlebell swings', ['back', 'hands', 'stand'], 'hips and back', { scale: 0.6, gear: 'kettlebell', from: 3 }),
  str('archerpush', 'Archer push-ups', ['floor', 'push', 'hands'], 'chest', { scale: 0.3, from: 10 }),
  str('negpull', 'Slow pull-up lowers', ['hands', 'stand'], 'back', { scale: 0.15, gear: 'pullup', from: 2, to: 8 }),
  one('str', 1)('wallpush', 'Wall push-ups', ['push', 'stand', 'hands'], 'chest'),
  one('str', 1)('goodmorning', 'Good mornings', ['back', 'stand'], 'lower back', { scale: 0.6 }),
  one('str', 1)('chairpush', 'Chair push-ups', ['push', 'hands'], 'triceps and shoulders', { scale: 0.25 }),
  one('str', 2)('leglifts', 'Seated leg lifts', ['legs'], 'thighs'),
  one('str', 2)('towelpull', 'Towel pulls', ['hands'], 'upper back and arms', { scale: 0.4 }),
  one('str', 2)('squeezes', 'Shoulder blade squeezes', [], 'upper back', { scale: 0.6 }),

  cor('crunches', 'Crunches', ['floor', 'back'], 'abs', { scale: 1.2, to: 3 }),
  cor('birddog', 'Bird dogs', ['floor', 'knees', 'hands'], 'lower back', { scale: 0.6, to: 4 }),
  cor('plank', 'Plank', ['floor', 'push'], 'the whole core', { scale: 0.025, hold: true }),
  cor('heeltouch', 'Heel touches', ['floor', 'back'], 'obliques', { scale: 1.2, to: 4 }),
  cor('deadbug', 'Dead bugs', ['floor'], 'deep abs', { scale: 0.6, to: 5 }),
  cor('situps', 'Sit-ups', ['floor', 'back'], 'abs', { from: 2 }),
  cor('sideplank', 'Side plank', ['floor', 'push'], 'obliques', { scale: 0.025, hold: true, from: 3 }),
  cor('legraises', 'Leg raises', ['floor', 'back'], 'lower abs', { scale: 0.6, from: 3 }),
  cor('bicycles', 'Bicycle crunches', ['floor', 'back'], 'obliques', { from: 2 }),
  cor('hangraise', 'Hanging knee raises', ['back', 'hands', 'stand'], 'abs', { scale: 0.3, gear: 'pullup', from: 3 }),
  cor('climbers', 'Mountain climbers', ['floor', 'push', 'hands'], 'abs and shoulders', { scale: 1.5, from: 3 }),
  cor('reversecrunch', 'Reverse crunches', ['floor', 'back'], 'lower abs', { scale: 0.7, from: 2 }),
  cor('russian', 'Russian twists', ['floor', 'back'], 'obliques', { scale: 1.2, from: 3 }),
  cor('hollow', 'Hollow hold', ['floor', 'back'], 'deep abs', { scale: 0.015, hold: true, from: 5 }),
  cor('flutter', 'Flutter kicks', ['floor', 'back'], 'lower abs', { scale: 1.2, from: 3 }),
  cor('vups', 'V-ups', ['floor', 'back'], 'abs', { scale: 0.3, from: 6 }),
  cor('toesbar', 'Toes to bar', ['back', 'hands', 'stand'], 'abs', { scale: 0.1, gear: 'pullup', from: 9 }),
  one('cor', 1)('kneeraise', 'Standing knee raises', ['stand'], 'abs'),
  one('cor', 1)('sidecrunch', 'Standing side crunches', ['back', 'stand'], 'obliques'),
  one('cor', 2)('twists', 'Seated twists', ['back'], 'obliques'),
  one('cor', 2)('kneetucks', 'Seated knee tucks', ['back', 'legs'], 'abs', { scale: 0.5 }),
  one('cor', 2)('sidebends', 'Seated side bends', ['back'], 'obliques'),
  one('cor', 2)('braces', 'Belly braces', [], 'deep abs', { scale: 0.4 }),

  agi('chairsquat', 'Chair squats', ['knees', 'stand'], 'legs', { to: 2 }),
  agi('calfraises', 'Calf raises', ['stand'], 'calves', { scale: 1.2 }),
  agi('burpees', 'Burpees', ['knees', 'stand', 'impact', 'floor', 'back', 'push', 'hands'], 'the whole body', { scale: 0.3, from: 5 }),
  agi('stepups', 'Step-ups', ['knees', 'stand'], 'legs and glutes'),
  agi('jacks', 'Jumping jacks', ['impact', 'stand'], 'the whole body', { scale: 2, from: 2 }),
  agi('squats', 'Squats', ['knees', 'stand'], 'legs', { from: 2 }),
  agi('splitjump', 'Jumping lunges', ['knees', 'stand', 'impact'], 'legs and glutes', { scale: 0.5, from: 7 }),
  agi('bandwalk', 'Band side walks', ['stand'], 'hips', { gear: 'bands' }),
  agi('wallsit', 'Wall sit', ['knees', 'stand'], 'thighs', { scale: 0.03, hold: true }),
  agi('jumprope', 'Jump rope', ['impact', 'stand', 'hands'], 'calves', { scale: 2, gear: 'rope', from: 2 }),
  agi('revlunges', 'Reverse lunges', ['knees', 'stand'], 'legs and glutes', { from: 2 }),
  agi('highknees', 'High knees', ['impact', 'stand'], 'legs and heart', { scale: 2, from: 2 }),
  agi('goblet', 'Goblet squats', ['knees', 'back', 'stand', 'hands'], 'legs', { scale: 0.5, gear: 'dumbbells', from: 3 }),
  agi('sidelunges', 'Side lunges', ['knees', 'stand'], 'inner thighs', { scale: 0.8, from: 3 }),
  agi('jumpsquat', 'Jump squats', ['knees', 'stand', 'impact'], 'legs', { scale: 0.5, from: 4 }),
  agi('lunges', 'Lunges', ['knees', 'stand'], 'legs and glutes', { from: 3 }),
  agi('kbgoblet', 'Kettlebell squats', ['knees', 'back', 'stand', 'hands'], 'legs', { scale: 0.5, gear: 'kettlebell', from: 3 }),
  agi('skaters', 'Skater jumps', ['knees', 'stand', 'impact'], 'glutes and hips', { from: 4 }),
  agi('dblunges', 'Dumbbell lunges', ['knees', 'back', 'stand', 'hands'], 'legs and glutes', { scale: 0.5, gear: 'dumbbells', from: 5 }),
  agi('pistolbox', 'One-leg chair squats', ['knees', 'stand'], 'legs', { scale: 0.25, from: 9 }),
  one('agi', 1)('sidesteps', 'Side steps', ['stand'], 'hips', { scale: 2 }),
  one('agi', 1)('punches', 'Seated punches', ['hands'], 'shoulders', { scale: 3 }),
  one('agi', 1)('standmarch', 'March in place', ['stand'], 'legs', { scale: 3 }),
  one('agi', 2)('toetaps', 'Toe taps', ['legs'], 'shins and thighs', { scale: 3 }),
  one('agi', 2)('seatedjacks', 'Seated jacks', ['legs'], 'the whole body', { scale: 2 }),
  one('agi', 2)('armcircles', 'Arm circles', [], 'shoulders', { scale: 2 }),
  one('agi', 2)('armdrives', 'Running arms', [], 'shoulders and upper back', { scale: 3 }),

  sta('runwalk', 'Run and walk', ['run', 'impact', 'stand'], 'heart and lungs', { outdoor: true, to: 3 }),
  sta('dance', 'Dance', ['stand'], 'heart and legs', { scale: 1.5, to: 4 }),
  sta('walk', 'Brisk walk', ['stand'], 'heart and lungs', { scale: 2, outdoor: true, to: 4 }),
  sta('stairs', 'Stair climb', ['knees', 'stand'], 'heart and legs', { from: 2 }),
  sta('run', 'Run', ['run', 'impact', 'stand'], 'heart and lungs', { outdoor: true, from: 3 }),
  sta('cycling', 'Bike ride', ['hands', 'legs'], 'heart and legs', { scale: 1.5, gear: 'bike', outdoor: true }),
  sta('shadowbox', 'Shadow boxing', ['stand', 'hands'], 'heart and arms', { from: 2 }),
  sta('packwalk', 'Backpack walk', ['back', 'stand'], 'heart and back', { scale: 1.5, outdoor: true, from: 4 }),
  sta('hillrun', 'Hill runs', ['run', 'impact', 'stand'], 'heart and legs', { scale: 0.6, outdoor: true, from: 6 }),
  one('sta', 1)('armbike', 'Arm cycling', ['hands'], 'heart and arms'),
  one('sta', 1)('chairbox', 'Seated boxing', ['hands'], 'heart and arms'),
  one('sta', 2)('march', 'Seated march', ['legs'], 'heart and lungs', { scale: 2 }),
  one('sta', 2)('chairdance', 'Chair dancing', [], 'heart and arms', { scale: 1.5 }),
];

export const getWorkout = (id: string): Workout | undefined => WORKOUTS.find(x => x.id === id);

/** The order a day's quests are issued in. */
export const QUEST_STATS: Measured[] = ['str', 'cor', 'agi', 'sta'];

type Body = { limits: Limit[]; gear: Gear[] };
export const canDo = (who: Body, wk: Workout): boolean =>
  !wk.needs.some(n => ruledOut(who.limits).includes(n)) && (!wk.gear || who.gear.includes(wk.gear));

/** Fewer than these to alternate, and the days repeat the same movement. */
const ENOUGH = 3;
const jumps = (wk?: Workout): boolean => wk?.stat === 'agi' && wk.needs.includes('impact');
/**
 * The workouts a person draws from for one stat: what they can do and the stat's number has unlocked, from
 * the main pool. While there are fewer than three, the ones it has outgrown come back, and then the next
 * pools join. Each stat has one that needs nothing, so there is always a quest. Two jumps never sit side by
 * side: limits can take out what the table keeps between them, so the second waits for something gentler.
 */
export function poolFor(stat: Measured, who: Body, value: number, allowed: (wk: Workout) => boolean = () => true): Workout[] {
  const open = WORKOUTS.filter(wk => wk.stat === stat && wk.from <= value && canDo(who, wk) && allowed(wk));
  const pool: Workout[] = [], held: Workout[] = [];
  for (const level of [0, 1, 2]) {
    if (pool.length >= ENOUGH) break;
    const here = open.filter(wk => wk.pool === level), fits = here.filter(wk => value <= wk.to);
    for (const wk of pool.length + fits.length >= ENOUGH ? fits : here) {
      if (jumps(wk) && jumps(pool.at(-1))) { held.push(wk); continue; }
      pool.push(wk);
      if (!jumps(wk)) pool.push(...held.splice(0, 1));
    }
  }
  return pool;
}

/** A calendar date, "2026-12-17", as a count of days. */
export function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}
/** The date some days after another, or before it. */
export const addDays = (date: string, days: number): string => new Date((dayNumber(date) + days) * 86400000).toISOString().slice(0, 10);

/** Monday is 0, Sunday is 6. */
export const weekday = (date: string): number => (new Date(dayNumber(date) * 86400000).getUTCDay() + 6) % 7;

/** How many training days there are up to a date, for a week with these rest days. The rotation counts them. */
export function trainingDay(restDays: number[], date: string): number {
  const today = weekday(date), weeks = (dayNumber(date) + 3 - today) / 7; // 1970-01-01 was a Thursday
  const rests = new Set(restDays);
  let days = weeks * (7 - rests.size);
  for (let d = 0; d < today; d++) if (!rests.has(d)) days++;
  return days;
}
