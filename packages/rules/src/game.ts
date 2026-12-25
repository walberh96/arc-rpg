// The game itself, as pure functions: a character in, a new character and what was paid out.
// The server runs these and writes the result; a device only counts and confirms. docs/concept.md.

import { type Exam, bodyAt, isMeasured, measured, refreshExam } from './exam.ts';
import {
  IDLE_DAYS, type Measured, RANK_BARS, type Rank, type Stat, XP_PER_CLEARED_DAY, XP_PER_PLACED_POINT, XP_PER_QUEST,
  cutGoal, dayAmount, nextRank, questGoal, slipped, statGain, xpToClear,
} from './scale.ts';
import {
  type Gear, LIMITS, type Limit, QUEST_STATS, WORKOUTS, type Workout, addDays, canDo, getWorkout, poolFor, ruledOut, trainingDay, weekday,
} from './workouts.ts';

/** The day's size for a stat that has not been measured yet, and the stat number its workouts are drawn at. */
export const TIERS = {
  starter: { reps: 10, minutes: 10, at: 1 },
  standard: { reps: 50, minutes: 20, at: 3 },
  full: { reps: 100, minutes: 40, at: 5 },
} as const;
export type Tier = keyof typeof TIERS;

export const POINTS_PER_LEVEL = 3;
export const POINTS_PER_STREAK_MARK = 5;
export const STREAK_MARKS = [7, 14, 30, 60, 100, 200, 365];
/** The share of the quest the first training days ask for, at the start and after a long break. */
const EASE = [0.6, 0.7, 0.8, 0.9];

export type Character = {
  /** The day it was made. */
  since: string;
  level: number;
  /** XP toward the next level. */
  xp: number;
  /** Points to place freely, not placed yet. */
  points: number;
  rank: Rank;
  streak: number;
  /** The longest streak so far. */
  best: number;
  /** The last day whose four quests were all confirmed, "2026-12-17", or null. */
  lastCleared: string | null;
  /** The measured part of each stat, on the common scale, 1 or more. */
  stats: Record<Stat, number>;
  /** How far each stat is toward its next point, 0 to 1. */
  progress: Record<Stat, number>;
  /** Points placed by hand: shown with the stat, kept apart from it. Each adds XP to its stat's quest. */
  placed: Record<Stat, number>;
  /** The last test of each stat: reps or minutes, the day, the workout, and how far the stat's number was over it. */
  tests: Partial<Record<Measured, { n: number; day: string; workout: string; over: number }>>;
  /** Each stat at its first measurement, to draw against where it is now. */
  start: Record<Stat, number>;
  tier: Tier;
  limits: Limit[];
  gear: Gear[];
  /** Days of the week with no quest: 0 is Monday, 6 is Sunday. One or two. */
  restDays: number[];
  /** The rest days it had before, each through its last day, oldest first: a change counts from the day after it. */
  restBefore?: { days: number[]; through: string }[];
  /** The day a full rest began, for an injury or an illness, or null. It pauses the quests and holds the streak. */
  resting: string | null;
  /** The last day a quest was confirmed, or null. Idle days count from it. */
  lastActive: string | null;
  /** Training days with a confirmed quest since the start or the last long break: the quest eases in with them. */
  trained: number;
  /** How many idle days have already made the stats slip since lastActive. */
  slipped: number;
  /** The next rank's exam once the stats open it, or null. */
  exam: Exam | null;
};

export type Quest = {
  stat: Measured;
  /** A workout's id. */
  workout: string;
  unit: 'reps' | 'minutes';
  goal: number;
  progress: number;
  confirmed: boolean;
  /** "It's too much today": cut to two thirds. It pays, and does not move its stat. */
  cut: boolean;
  /** Why it was swapped today, each time it was. */
  reasons?: SwapReason[];
};

/** What the starting test measured. A stat left out starts at 1 and counts as not measured. */
export type Test = {
  /** Reps in one go. */
  str?: number;
  /** Reps in one go. */
  cor?: number;
  /** Reps in one minute. */
  agi?: number;
  /** Minutes without stopping. */
  sta?: number;
  /** Days trained in the last week, 0 to 7. */
  res?: number;
};

const each = (n: number): Record<Stat, number> => ({ str: n, cor: n, agi: n, sta: n, res: n });
const STATS = Object.keys(each(0)) as Stat[];

const checkRestDays = (days: number[]): number[] => {
  const restDays = Array.isArray(days) ? [...new Set(days)].sort() : [];
  if (restDays.length < 1 || restDays.length > 2 || restDays.some(d => !Number.isInteger(d) || d < 0 || d > 6))
    throw new RangeError('one or two rest days, each from 0 (Monday) to 6 (Sunday)');
  return restDays;
};

/** A character at level 1 and rank E, its stats from the test. */
export function createCharacter(input: { test?: Test; tier?: Tier; limits?: Limit[]; gear?: Gear[]; restDays?: number[] }, date: string): Character {
  const test = input.test ?? {};
  const res = Math.max(1, Math.min(7, Math.floor(test.res ?? 1)));
  let c: Character = {
    since: date, level: 1, xp: 0, points: 0, rank: 'E', streak: 0, best: 0, lastCleared: null,
    stats: { ...each(1), res }, progress: each(0), placed: each(0), tests: {}, start: { ...each(1), res },
    tier: input.tier ?? 'starter', limits: input.limits ?? [], gear: input.gear ?? [], restDays: checkRestDays(input.restDays ?? [6]),
    resting: null, lastActive: null, trained: 0, slipped: 0, exam: null,
  };
  for (const stat of QUEST_STATS) if (test[stat] !== undefined) c = measured(c, stat, test[stat], date);
  return c;
}

type Week = Pick<Character, 'restDays' | 'restBefore'>;
/** The rest days a date has, or had. */
const restDaysOn = (c: Week, date: string): number[] => c.restBefore?.find(r => date <= r.through)?.days ?? c.restDays;
export const isRestDay = (c: Week, date: string): boolean => restDaysOn(c, date).includes(weekday(date));

/** How many training days there are up to a date. The rotation counts them, so it goes on where it was when the rest days change. */
function trainingDays(c: Week, date: string): number {
  let count = 0, from = '1969-12-29'; // the Monday every week of rest days counts from
  for (const { days, through } of [...(c.restBefore ?? []), { days: c.restDays, through: date }]) {
    const to = date <= through ? date : addDays(through, 1);
    count += trainingDay(days, to) - trainingDay(days, from);
    if (to === date) break;
    from = to;
  }
  return count;
}

/** The number a stat's workouts are drawn at: where the body is, or the tier's while nobody has measured it as it is now. */
function drawnAt(c: Character, stat: Measured): number {
  if (isMeasured(c, stat)) return Math.floor(bodyAt(c, stat) + 1e-9);
  // A number that came from another workout says nothing about the ones a lifted limit brings back.
  return c.tests[stat] ? TIERS[c.tier].at : Math.max(c.stats[stat], TIERS[c.tier].at);
}

/** A workout as a quest for this character: a measured stat sizes it, an unmeasured one uses the tier, and the first days ease in. */
function questFor(c: Character, wk: Workout, date: string): Quest {
  const { stat } = wk, tier = TIERS[c.tier];
  const ease = EASE[c.trained - (c.lastActive === date ? 1 : 0)] ?? 1; // today's confirmations do not change today
  const goal = isMeasured(c, stat)
    ? questGoal(wk, dayAmount(stat, bodyAt(c, stat)) * ease)
    : questGoal(wk, (stat === 'sta' ? tier.minutes : tier.reps) * ease, 5);
  return { stat, workout: wk.id, unit: wk.unit, goal, progress: 0, confirmed: false, cut: false };
}

const rotated = (pool: Workout[], c: Character, stat: Measured, date: string): Workout =>
  pool[(trainingDays(c, date) + QUEST_STATS.indexOf(stat) * 3) % pool.length];

/** The day's four quests, or none on a rest day or during a full rest. */
export function issueQuests(c: Character, date: string): Quest[] {
  if (c.resting || isRestDay(c, date)) return [];
  return QUEST_STATS.map(stat => questFor(c, rotated(poolFor(stat, c, drawnAt(c, stat)), c, stat, date), date));
}

/** The training days strictly between two dates. */
const trainingDaysBetween = (c: Character, from: string, to: string): number =>
  Math.max(0, trainingDays(c, to) - trainingDays(c, addDays(from, 1)));

/**
 * The start of a day: a training day that passed without being cleared ends the streak; a rest day or a full
 * rest does not. After 7 idle training days in a row every stat slips and the quests ease in again. The exam
 * moves on.
 */
export function startDay(c: Character, date: string): { character: Character; quests: Quest[]; streakLost: number | null; slippedDays: number } {
  const missed = !c.resting && c.streak > 0 && c.lastCleared !== null && trainingDaysBetween(c, c.lastCleared, date) > 0;
  const idle = trainingDaysBetween(c, c.lastActive ?? c.since, date);
  const slippedDays = Math.max(0, idle - IDLE_DAYS) - c.slipped;

  const character: Character = { ...c, stats: { ...c.stats }, progress: { ...c.progress }, tests: { ...c.tests }, streak: missed ? 0 : c.streak };
  if (slippedDays > 0) {
    for (const id of STATS) {
      const was = c.stats[id] + c.progress[id], now = slipped(was, slippedDays), test = id === 'res' ? undefined : c.tests[id];
      character.stats[id] = Math.floor(now);
      character.progress[id] = now - character.stats[id];
      // What the number is over the last test falls with it, or the body's part would lose for both.
      if (id !== 'res' && test) character.tests[id] = { ...test, over: test.over * now / was };
    }
    character.slipped += slippedDays;
  }
  if (idle >= IDLE_DAYS) character.trained = 0;
  character.exam = refreshExam(character, date);
  return { character, quests: issueQuests(character, date), streakLost: missed ? c.streak : null, slippedDays: Math.max(0, slippedDays) };
}

/** What one confirmation paid. */
export type Paid = {
  /** All the XP of this confirmation: the quest's, and the day's bonus when it cleared the day. */
  xp: number;
  stat: Measured;
  /** The share of a point the stat moved. */
  statGain: number;
  /** The stat's new value when it gained a point, else null. */
  statRose: number | null;
  /** The workouts the new value unlocked for this person. */
  unlocked: string[];
  /** Each level reached. */
  levels: number[];
  /** Points to place granted: by the levels and by a streak mark. */
  points: number;
  /** Set when this confirmation cleared the day. */
  day: null | { xp: number; resolveGain: number; resolveRose: number | null; streak: number; streakMark: boolean };
};

export type Confirmed =
  | { ok: true; character: Character; quests: Quest[]; paid: Paid }
  | { ok: false; reason: 'no-quest' | 'already-confirmed' | 'under-goal' };

/** Moves a stat by its gain and reports the new value if it gained a point. */
function train(c: Character, id: Stat): { gain: number; rose: number | null } {
  const gain = statGain(id, c.stats[id]);
  c.progress[id] += gain;
  if (c.progress[id] < 1 - 1e-9) return { gain, rose: null };
  c.progress[id] = Math.max(0, c.progress[id] - 1);
  return { gain, rose: ++c.stats[id] };
}

/**
 * The person says "I did it" on one of the day's quests. Reps can be confirmed outright; a timed quest
 * must have reached its goal. The fourth confirmation clears the day. Nothing is paid twice: a
 * confirmed quest is refused.
 */
export function confirmQuest(before: Character, quests: Quest[], stat: Measured, date: string): Confirmed {
  const quest = quests.find(q => q.stat === stat);
  if (!quest || before.resting) return { ok: false, reason: 'no-quest' };
  if (quest.confirmed) return { ok: false, reason: 'already-confirmed' };
  if (quest.unit === 'minutes' && quest.progress < quest.goal - 1e-9) return { ok: false, reason: 'under-goal' };

  const c: Character = { ...before, stats: { ...before.stats }, progress: { ...before.progress } };
  const after = quests.map(q => (q === quest ? { ...q, progress: q.goal, confirmed: true } : q));
  const moved = quest.cut ? { gain: 0, rose: null } : train(c, stat);
  const paid: Paid = {
    xp: XP_PER_QUEST + XP_PER_PLACED_POINT * c.placed[stat], stat, statGain: moved.gain, statRose: moved.rose,
    unlocked: WORKOUTS.filter(wk => wk.stat === stat && wk.pool === 0 && wk.from > drawnAt(before, stat) && wk.from <= drawnAt(c, stat) && canDo(c, wk)).map(wk => wk.id),
    levels: [], points: 0, day: null,
  };

  if (after.every(q => q.confirmed)) {
    const resolve = train(c, 'res'), xp = XP_PER_CLEARED_DAY + XP_PER_PLACED_POINT * c.placed.res;
    c.streak++;
    c.best = Math.max(c.best, c.streak);
    c.lastCleared = date;
    const streakMark = STREAK_MARKS.includes(c.streak);
    if (streakMark) paid.points += POINTS_PER_STREAK_MARK;
    paid.xp += xp;
    paid.day = { xp, resolveGain: resolve.gain, resolveRose: resolve.rose, streak: c.streak, streakMark };
  }

  c.xp += paid.xp;
  while (c.xp >= xpToClear(c.level)) {
    c.xp -= xpToClear(c.level);
    c.level++;
    paid.levels.push(c.level);
    paid.points += POINTS_PER_LEVEL;
  }
  c.points += paid.points;
  if (c.lastActive !== date) c.trained++;
  c.lastActive = date;
  c.slipped = 0;
  c.exam = refreshExam(c, date);
  return { ok: true, character: c, quests: after, paid };
}

/** Places one free point on a stat. It sits beside what the body measures, never in it. */
export function placePoint(c: Character, stat: Stat): Character {
  if (c.points < 1) throw new RangeError('no points to place');
  return { ...c, points: c.points - 1, placed: { ...c.placed, [stat]: c.placed[stat] + 1 } };
}

/** Measuring a stat again, any time: the exam may open with it. */
export function retest(c: Character, stat: Measured, n: number, date: string): Character {
  const next = measured(c, stat, n, date);
  return { ...next, exam: refreshExam(next, date) };
}

/** Changes what the person can't do, the gear they own or their rest days. It shapes the days from tomorrow on. */
export function updateCharacter(c: Character, change: { limits?: Limit[]; gear?: Gear[]; restDays?: number[] }, date: string): Character {
  const next = { ...c, limits: change.limits ?? c.limits, gear: change.gear ?? c.gear };
  if (change.restDays === undefined) return next;
  // Today keeps the ones it began with. A change made earlier today never counted.
  const before = (c.restBefore ?? []).filter(r => r.through < date);
  return { ...next, restDays: checkRestDays(change.restDays), restBefore: [...before, { days: restDaysOn(c, date), through: date }] };
}

/**
 * A full rest, for an injury or an illness: no quests, and the streak holds until the person ends it. An exam
 * being taken ends, and waits like a failed one. Stats still slip after 7 idle days, because the body does.
 */
export function startRest(c: Character, date: string): Character {
  if (c.resting) throw new RangeError('already resting');
  return { ...c, resting: date, exam: c.exam?.state === 'on' ? { ...c.exam, state: 'wait', day: date, miss: null } : c.exam };
}
export function endRest(c: Character, date: string): Character {
  if (!c.resting) throw new RangeError('not resting');
  const yesterday = addDays(date, -1);
  // The days of the rest are not days missed: the streak goes on from yesterday.
  const held = c.lastCleared !== null && c.lastCleared < yesterday ? yesterday : c.lastCleared;
  return { ...c, resting: null, lastCleared: c.streak > 0 ? held : c.lastCleared };
}

/** Why a quest can't be done today: one of what the workout needs, its gear, or going outside. */
export type SwapReason = Limit | 'gear' | 'outside';

/** What a reason rules out for the day. Knees or a back that hurt feel a jump or a run as much as a squat or a sit-up. */
function rulesOut(reason: SwapReason, wk: Workout): boolean {
  if (reason === 'gear') return !!wk.gear;
  if (reason === 'outside') return !!wk.outdoor;
  const limits = reason === 'knees' || reason === 'back' ? [reason, 'impact', 'run'] : ruledOut([reason]);
  return wk.needs.some(n => limits.includes(n));
}

/** The reasons a workout can be turned down for. A run is asked about as a run, not as a jump, and standing as feet, not as legs. */
export function swapReasons(workout: string): SwapReason[] {
  const wk = getWorkout(workout);
  if (!wk) return [];
  const asked = (r: SwapReason) => (r === 'legs' ? wk.needs.includes('legs') : r !== 'impact' || !wk.needs.includes('run'));
  return ([...LIMITS, 'gear', 'outside'] as const).filter(r => rulesOut(r, wk) && asked(r));
}

/**
 * "I can't do this today": another workout for the same stat that the reason does not rule out, nor any
 * given for it before, drawn as any day's is. For today only: the lasting limits do not change, and the new
 * quest starts at zero. Null when the reason does not apply to the quest, or it is confirmed.
 */
export function swapQuest(c: Character, quest: Quest, reason: SwapReason, date: string): Quest | null {
  if (quest.confirmed || !swapReasons(quest.workout).includes(reason)) return null;
  const reasons = [...(quest.reasons ?? []), reason];
  const pool = poolFor(quest.stat, c, drawnAt(c, quest.stat), wk => wk.id !== quest.workout && !reasons.some(r => rulesOut(r, wk)));
  return pool.length ? { ...questFor(c, rotated(pool, c, quest.stat, date), date), reasons } : null;
}

/** "It's too much for me today": the quest cut to two thirds, once. Null when it is confirmed or already cut. */
export const cutQuest = (quest: Quest): Quest | null => {
  if (quest.confirmed || quest.cut) return null;
  const goal = cutGoal(quest);
  return { ...quest, goal, progress: Math.min(quest.progress, goal), cut: true };
};

/** What comes next, nearest first within each kind: a level, a streak mark, the rank's exam, a workout for each stat. */
export type Unlock =
  | { kind: 'level'; level: number; xp: number }
  | { kind: 'streak'; mark: number; days: number }
  | { kind: 'rank'; rank: Exclude<Rank, 'E'>; short: { stat: Stat; value: number; bar: number }[] }
  | { kind: 'workout'; stat: Measured; workout: string; at: number };

export function nextUnlocks(c: Character): Unlock[] {
  const next: Unlock[] = [{ kind: 'level', level: c.level + 1, xp: xpToClear(c.level) - c.xp }];
  const mark = STREAK_MARKS.find(m => m > c.streak);
  if (mark) next.push({ kind: 'streak', mark, days: mark - c.streak });
  const rank = nextRank(c.rank);
  if (rank) next.push({ kind: 'rank', rank, short: STATS.filter(s => c.stats[s] < RANK_BARS[rank]).map(stat => ({ stat, value: c.stats[stat], bar: RANK_BARS[rank] })) });
  for (const stat of QUEST_STATS) {
    if (c.tests[stat] && !isMeasured(c, stat)) continue; // its number is another workout's: it is measured again first
    const at = drawnAt(c, stat);
    const wk = WORKOUTS.filter(x => x.stat === stat && x.pool === 0 && x.from > at && canDo(c, x)).sort((a, b) => a.from - b.from)[0];
    if (wk) next.push({ kind: 'workout', stat, workout: wk.id, at: wk.from });
  }
  return next;
}
