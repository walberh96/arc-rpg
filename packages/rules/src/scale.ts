// Stats, ranks and levels: the one scale every stat shares, and what a quest asks and pays. docs/concept.md.

export type Stat = 'str' | 'cor' | 'agi' | 'sta' | 'res';
export type Measured = Exclude<Stat, 'res'>;
export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export const RANKS: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
export const RANK_BARS: Record<Exclude<Rank, 'E'>, number> = { D: 3, C: 5, B: 8, A: 12, S: 18 };

// One scale for every stat: rows of [what the body does, the number], a straight line between rows.
// Strength and Core: reps in one go. Agility: reps in a minute. Stamina: minutes without stopping.
const IN_ONE_GO: [number, number][] = [[0, 0], [10, 1], [30, 3], [50, 5], [80, 8], [120, 12], [180, 18]];
const SCALE: Record<Measured, [number, number][]> = {
  str: IN_ONE_GO,
  cor: IN_ONE_GO,
  agi: [[0, 0], [10, 1], [30, 3], [40, 5], [50, 8], [60, 12], [70, 18]],
  sta: [[0, 0], [3, 1], [10, 3], [20, 5], [30, 8], [45, 12], [60, 18]],
};

/** The straight line between two rows; past the last row it goes on at the same pace. */
function along(rows: [number, number][], x: number, from: 0 | 1, to: 0 | 1): number {
  let i = 1;
  while (i < rows.length - 1 && x > rows[i][from]) i++;
  const a = rows[i - 1], b = rows[i];
  return a[to] + ((b[to] - a[to]) * (x - a[from])) / (b[from] - a[from]);
}

/** What the body measured (reps or minutes) as a place on the scale, fraction and all, never under 1. */
export const measure = (stat: Measured, measured: number): number => Math.max(1, along(SCALE[stat], measured, 0, 1));

/** The same as the stat's number: rounded down. */
export const toScale = (stat: Measured, measured: number): number => Math.floor(measure(stat, measured) + 1e-9);

/** A place on the scale as what the body does, not rounded: Strength 6 is 60 push-ups in one go. */
export const bodyOf = (stat: Measured, value: number): number => along(SCALE[stat], value, 1, 0);
export const fromScale = (stat: Measured, value: number): number => Math.round(bodyOf(stat, value));

/** XP to clear level n. */
export const xpToClear = (level: number): number => 500 + 100 * (level - 1);

export const XP_PER_QUEST = 100;
export const XP_PER_CLEARED_DAY = 200;
/** What one placed point adds to its stat's quest, or to the day's bonus when it is on Resolve. */
export const XP_PER_PLACED_POINT = 2;

/** Share of a point a confirmed quest moves its stat. Slow on purpose: between two tests it is an estimate. */
const GAIN: Record<Measured, number> = { str: 0.04, cor: 0.04, agi: 0.04, sta: 0.08 };
export const statGain = (stat: Stat, value: number): number => (stat === 'res' ? Math.min(0.5, 0.5 / value) : GAIN[stat]);

/** The most a day asks for, before the workout's scale. Core bends the lower back, so it stops sooner. */
const CEILING: Record<Measured, number> = { str: 200, cor: 120, agi: 200, sta: 45 };
/** What a day asks of a measured stat before the workout's scale: twice its reps, or its minutes, up to a ceiling. */
export const dayAmount = (stat: Measured, value: number): number => Math.min(CEILING[stat], bodyOf(stat, value) * (stat === 'sta' ? 1 : 2));

/** A day's amount as one workout's goal: reps by 5, Stamina by the minute and never over an hour, a hold by the half minute. */
export function questGoal(wk: { stat: Measured; unit: 'reps' | 'minutes'; scale: number }, amount: number, leastReps = 10): number {
  const n = amount * wk.scale;
  if (wk.unit === 'reps') return Math.max(leastReps, Math.round(n / 5) * 5);
  return wk.stat === 'sta' ? Math.min(60, Math.max(10, Math.round(n))) : Math.max(1, Math.round(n * 2) / 2);
}

/** A set of a rep quest: a fifth of it, about two fifths of what the body does in one go, by fives once it is large. */
export const setSize = (goal: number): number => Math.max(1, goal >= 50 ? Math.round(goal / 25) * 5 : Math.round(goal / 5));
/** How heavy a quest with a weight is: one the person could lift this many times without stopping. */
export const loadFor = (goal: number): number => Math.max(15, Math.round(setSize(goal) * 2.5));

/** "It's too much today": two thirds of a goal. */
export function cutGoal(quest: { stat: Measured; unit: 'reps' | 'minutes'; goal: number }): number {
  const n = (quest.goal * 2) / 3;
  if (quest.unit === 'reps') return quest.goal > 10 ? Math.round(n / 5) * 5 : Math.round(n);
  return quest.stat === 'sta' ? Math.round(n) : Math.max(0.5, Math.round(n * 2) / 2);
}

/** The rank whose exam the stats open now, or null: every stat at or above the next rank's bar. */
export function openExam(stats: Record<Stat, number>, rank: Rank): Exclude<Rank, 'E'> | null {
  const next = nextRank(rank);
  return next && Object.values(stats).every(v => v >= RANK_BARS[next]) ? next : null;
}

export const nextRank = (rank: Rank): Exclude<Rank, 'E'> | null =>
  (RANKS[RANKS.indexOf(rank) + 1] as Exclude<Rank, 'E'> | undefined) ?? null;

/** Idle training days in a row before the stats slip; it is also the break after which quests ease in again. */
export const IDLE_DAYS = 7;
/** What is left of a stat after some days of slipping: it loses 1/150 of itself a day. */
export const slipped = (value: number, days: number): number => Math.max(1, value * (149 / 150) ** days);
