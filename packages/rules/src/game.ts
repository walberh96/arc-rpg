// The game itself, as pure functions: a character in, a new character and what was paid out.
// The server runs these and writes the result; a device only counts and confirms. docs/concept.md.

import { type Measured, type Rank, type Stat, XP_PER_CLEARED_DAY, XP_PER_QUEST, questGoal, statGain, toScale, xpToClear } from './scale.ts';
import { type Gear, type Limit, dayNumber, pickWorkouts, weekday } from './workouts.ts';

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

/** The day's four quests, or none on a rest day. A measured stat sizes its own quest; an unmeasured one uses the tier. */
export function issueQuests(c: Character, date: string): Quest[] {
  if (isRestDay(c, date)) return [];
  return pickWorkouts(c.limits, c.gear, date).map(wk => {
    const tier = TIERS[c.tier];
    const goal = c.measured[wk.stat]
      ? questGoal(wk.stat, c.stats[wk.stat], wk.scale)
      : wk.unit === 'minutes' ? tier.minutes : Math.max(5, Math.round((tier.reps * wk.scale) / 5) * 5);
    return { stat: wk.stat, workout: wk.id, unit: wk.unit, goal, progress: 0, confirmed: false };
  });
}

/** The start of a day: a training day that passed without being cleared ends the streak; a rest day does not. */
export function startDay(c: Character, date: string): { character: Character; quests: Quest[]; streakLost: number | null } {
  let missed = false;
  if (c.streak > 0 && c.lastCleared !== null)
    for (let n = dayNumber(c.lastCleared) + 1; n < dayNumber(date) && !missed; n++)
      missed = !c.restDays.includes((new Date(n * 86400000).getUTCDay() + 6) % 7);
  const character = missed ? { ...c, streak: 0 } : c;
  return { character, quests: issueQuests(character, date), streakLost: missed ? c.streak : null };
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
  return { ok: true, character: c, quests: after, paid };
}
