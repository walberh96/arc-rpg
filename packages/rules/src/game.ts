// The game itself, as pure functions: a character in, a new character and what was paid out.
// The server runs these and writes the result; a device only counts and confirms. docs/concept.md.

import { type Exam, refreshExam } from './exam.ts';
import { type Measured, type Rank, type Stat, XP_PER_CLEARED_DAY, XP_PER_QUEST, questGoal, slipOnIdleDay, statGain, toScale, xpToClear } from './scale.ts';
import { type Gear, type Limit, type Workout, WORKOUTS, dayNumber, getWorkout, pickWorkouts, weekday } from './workouts.ts';

/** The quest size for a stat that has not been measured yet. It holds until the first test. */
export const TIERS = {
  starter: { reps: 10, minutes: 10 },
  standard: { reps: 50, minutes: 20 },
  full: { reps: 100, minutes: 40 },
} as const;
export type Tier = keyof typeof TIERS;

export const POINTS_PER_LEVEL = 3;
export const POINTS_PER_STREAK_MARK = 5;
export const STREAK_MARKS = [7, 14, 30, 60, 100, 200, 365];

export type Character = {
  level: number;
  /** XP toward the next level. */
  xp: number;
  /** Points to place freely, not placed yet. */
  points: number;
  rank: Rank;
  streak: number;
  /** The last day whose four quests were all confirmed, "2026-12-17", or null. */
  lastCleared: string | null;
  /** The measured part of each stat, on the common scale, 1 or more. */
  stats: Record<Stat, number>;
  /** How far each stat is toward its next point, 0 to 1. */
  progress: Record<Stat, number>;
  /** Points placed by hand: shown with the stat, kept apart from it. */
  placed: Record<Stat, number>;
  /** Whether a test has measured the stat. Until it has, its quest uses the tier. */
  measured: Record<Measured, boolean>;
  tier: Tier;
  limits: Limit[];
  gear: Gear[];
  /** Days of the week with no quest: 0 is Monday, 6 is Sunday. One or two. */
  restDays: number[];
  /** The last day a quest was confirmed, or the first day issued; idle days count from it. Missing on older characters. */
  lastActive?: string | null;
  /** How many idle days have already made the stats slip since lastActive. */
  slipped?: number;
  /** The next rank's exam once the stats open it, or null. */
  exam?: Exam | null;
};

export type Quest = {
  stat: Measured;
  /** A workout's id. */
  workout: string;
  unit: 'reps' | 'minutes';
  goal: number;
  progress: number;
  confirmed: boolean;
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

const zero = (): Record<Stat, number> => ({ str: 0, cor: 0, agi: 0, sta: 0, res: 0 });

/** A character at level 1 and rank E, its stats from the test. */
export function createCharacter(input: { test?: Test; tier?: Tier; limits?: Limit[]; gear?: Gear[]; restDays?: number[] }): Character {
  const test = input.test ?? {};
  const restDays = [...new Set(input.restDays ?? [6])].sort();
  if (restDays.length < 1 || restDays.length > 2 || restDays.some(d => !Number.isInteger(d) || d < 0 || d > 6))
    throw new RangeError('one or two rest days, each from 0 (Monday) to 6 (Sunday)');
  const stat = (id: Measured) => (test[id] === undefined ? 1 : toScale(id, test[id]));
  return {
    level: 1, xp: 0, points: 0, rank: 'E', streak: 0, lastCleared: null,
    stats: { str: stat('str'), cor: stat('cor'), agi: stat('agi'), sta: stat('sta'), res: Math.max(1, Math.min(7, Math.floor(test.res ?? 1))) },
    progress: zero(), placed: zero(),
    measured: { str: test.str !== undefined, cor: test.cor !== undefined, agi: test.agi !== undefined, sta: test.sta !== undefined },
    tier: input.tier ?? 'starter',
    limits: input.limits ?? [], gear: input.gear ?? [], restDays,
  };
}

export const isRestDay = (c: Pick<Character, 'restDays'>, date: string): boolean => c.restDays.includes(weekday(date));

/** A workout as a quest for this character: a measured stat sizes it; an unmeasured one uses the tier. */
function questFor(c: Character, wk: Workout): Quest {
  const tier = TIERS[c.tier];
  const goal = c.measured[wk.stat]
    ? questGoal(wk.stat, c.stats[wk.stat], wk.scale)
    : wk.unit === 'minutes' ? tier.minutes : Math.max(5, Math.round((tier.reps * wk.scale) / 5) * 5);
  return { stat: wk.stat, workout: wk.id, unit: wk.unit, goal, progress: 0, confirmed: false };
}

/** The day's four quests, or none on a rest day. */
export function issueQuests(c: Character, date: string): Quest[] {
  if (isRestDay(c, date)) return [];
  return pickWorkouts(c.limits, c.gear, date).map(wk => questFor(c, wk));
}

/** Takes a share of a point from every stat; a stat never falls under 1. */
function slip(c: Character, amount: number) {
  for (const id of Object.keys(c.stats) as Stat[]) {
    c.progress[id] -= amount;
    while (c.progress[id] < 0) {
      if (c.stats[id] > 1) { c.stats[id]--; c.progress[id] += 1; } else c.progress[id] = 0;
    }
  }
}

const isRestDayNumber = (c: Character, n: number) => c.restDays.includes((new Date(n * 86400000).getUTCDay() + 6) % 7);

/**
 * The start of a day: a training day that passed without being cleared ends the streak; a rest day
 * does not. After 7 idle training days in a row every stat slips (slipOnIdleDay). The exam moves on.
 */
export function startDay(c: Character, date: string): { character: Character; quests: Quest[]; streakLost: number | null; slipped: number } {
  let missed = false;
  if (c.streak > 0 && c.lastCleared !== null)
    for (let n = dayNumber(c.lastCleared) + 1; n < dayNumber(date) && !missed; n++) missed = !isRestDayNumber(c, n);
  const character: Character = { ...c, stats: { ...c.stats }, progress: { ...c.progress }, streak: missed ? 0 : c.streak };

  let idle = 0, slipped = 0;
  const from = c.lastActive ?? date;
  for (let n = dayNumber(from) + 1; n < dayNumber(date); n++) if (!isRestDayNumber(c, n)) idle++;
  for (let k = (c.slipped ?? 0) + 1; k <= idle; k++) slipped += slipOnIdleDay(k);
  if (slipped > 0) slip(character, slipped);
  character.lastActive = from;
  character.slipped = Math.max(c.slipped ?? 0, idle);
  character.exam = refreshExam(character, date);

  return { character, quests: issueQuests(character, date), streakLost: missed ? c.streak : null, slipped };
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
  const gain = statGain(c.stats[id]);
  let rose: number | null = null;
  c.progress[id] += gain;
  while (c.progress[id] >= 1 - 1e-9) {
    c.progress[id] = Math.max(0, c.progress[id] - 1);
    c.stats[id]++;
    rose = c.stats[id];
  }
  return { gain, rose };
}

/**
 * The person says "I did it" on one of the day's quests. Reps can be confirmed outright; a timed quest
 * must have reached its goal. The fourth confirmation clears the day. Nothing is paid twice: a
 * confirmed quest is refused.
 */
export function confirmQuest(before: Character, quests: Quest[], stat: Measured, date: string): Confirmed {
  const at = quests.findIndex(q => q.stat === stat);
  if (at < 0) return { ok: false, reason: 'no-quest' };
  if (quests[at].confirmed) return { ok: false, reason: 'already-confirmed' };
  if (quests[at].unit === 'minutes' && quests[at].progress < quests[at].goal - 1e-9) return { ok: false, reason: 'under-goal' };

  const c: Character = { ...before, stats: { ...before.stats }, progress: { ...before.progress } };
  const after = quests.map((q, i) => (i === at ? { ...q, progress: q.goal, confirmed: true } : q));
  const moved = train(c, stat);
  const paid: Paid = { xp: XP_PER_QUEST, stat, statGain: moved.gain, statRose: moved.rose, levels: [], points: 0, day: null };

  if (after.every(q => q.confirmed)) {
    const resolve = train(c, 'res');
    c.streak++;
    c.lastCleared = date;
    const streakMark = STREAK_MARKS.includes(c.streak);
    if (streakMark) paid.points += POINTS_PER_STREAK_MARK;
    paid.xp += XP_PER_CLEARED_DAY;
    paid.day = { xp: XP_PER_CLEARED_DAY, resolveGain: resolve.gain, resolveRose: resolve.rose, streak: c.streak, streakMark };
  }

  c.xp += paid.xp;
  while (c.xp >= xpToClear(c.level)) {
    c.xp -= xpToClear(c.level);
    c.level++;
    paid.levels.push(c.level);
    paid.points += POINTS_PER_LEVEL;
  }
  c.points += paid.points;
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

/** Measuring a stat again: it can raise the stat, never lower it, and the stat counts as measured from then on. */
export function retest(c: Character, stat: Measured, measured: number, date: string): Character {
  const value = toScale(stat, measured);
  const raised = value > c.stats[stat];
  const next: Character = {
    ...c, stats: { ...c.stats, [stat]: Math.max(c.stats[stat], value) }, progress: { ...c.progress, [stat]: raised ? 0 : c.progress[stat] },
    measured: { ...c.measured, [stat]: true },
  };
  next.exam = refreshExam(next, date);
  return next;
}

/** Changes what the person can't do, the gear they own or their rest days. It shapes the days from tomorrow on. */
export function updateCharacter(c: Character, change: { limits?: Limit[]; gear?: Gear[]; restDays?: number[] }): Character {
  const made = createCharacter({ limits: change.limits ?? c.limits, gear: change.gear ?? c.gear, restDays: change.restDays ?? c.restDays });
  return { ...c, limits: made.limits, gear: made.gear, restDays: made.restDays };
}

/** Why a quest can't be done today: one of what the workout needs, its gear, or going outside. */
export type SwapReason = Limit | 'gear' | 'outside';

export function swapReasons(workout: string): SwapReason[] {
  const wk = getWorkout(workout);
  if (!wk) return [];
  return [...wk.needs, ...(wk.gear ? ['gear' as const] : []), ...(wk.outdoor ? ['outside' as const] : [])];
}

/**
 * "I can't do this today": another workout for the same stat that the reason does not rule out, from the
 * lowest pool that has one, rotating by date. For today only: the lasting limits do not change, and the new
 * quest starts at zero. Null when the reason does not apply to the quest, or it is confirmed.
 */
export function swapQuest(c: Character, quest: Quest, reason: SwapReason, date: string): Quest | null {
  if (quest.confirmed || !swapReasons(quest.workout).includes(reason)) return null;
  const can = WORKOUTS.filter(wk =>
    wk.stat === quest.stat && wk.id !== quest.workout &&
    !wk.needs.some(n => c.limits.includes(n) || n === reason) &&
    (!wk.gear || (reason !== 'gear' && c.gear.includes(wk.gear))) &&
    !(reason === 'outside' && wk.outdoor));
  if (!can.length) return null;
  const best = Math.min(...can.map(wk => wk.pool));
  const pool = can.filter(wk => wk.pool === best);
  return questFor(c, pool[dayNumber(date) % pool.length]);
}
