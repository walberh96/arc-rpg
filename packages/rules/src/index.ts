// The rules of docs/concept.md as plain functions: one source for the phone, the server and the web.
// A number that changes here changes in docs/concept.md first.

export * from './units.ts';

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

// shortcut: past the last row (the S bar) the line stops at 18; extend the rows when ranks go past S.
function along(rows: [number, number][], x: number, from: 0 | 1, to: 0 | 1): number {
  for (let i = 1; i < rows.length; i++) {
    if (x <= rows[i][from]) {
      const a = rows[i - 1], b = rows[i];
      return a[to] + ((b[to] - a[to]) * (x - a[from])) / (b[from] - a[from]);
    }
  }
  return rows[rows.length - 1][to];
}

/** What the body measured (reps or minutes) as the stat's number, never under 1. */
export const toScale = (stat: Measured, measured: number): number =>
  Math.max(1, Math.floor(along(SCALE[stat], measured, 0, 1) + 1e-9));

/** A stat's number as what the body does: Strength 6 is 60 push-ups in one go. */
export const fromScale = (stat: Measured, value: number): number => Math.round(along(SCALE[stat], value, 1, 0));

/** XP to clear level n. */
export const xpToClear = (level: number): number => 500 + 100 * (level - 1);

export const XP_PER_QUEST = 100;
export const XP_PER_CLEARED_DAY = 200;

/** Share of a point a confirmed quest moves its stat: fast when the stat is low, slow when it is high. */
export const statGain = (value: number): number => Math.min(0.5, 0.5 / value);

/** Today's quest for a measured stat: reps for Strength, Core and Agility, minutes for Stamina. */
export function questGoal(stat: Measured, value: number, workoutScale = 1): number {
  const body = fromScale(stat, value);
  if (stat === 'sta') return Math.max(10, body);
  return Math.max(10, Math.round((2 * body * workoutScale) / 5) * 5);
}

/** The rank whose exam the stats open now, or null: every stat at or above the next rank's bar. */
export function openExam(stats: Record<Stat, number>, rank: Rank): Rank | null {
  const next = RANKS[RANKS.indexOf(rank) + 1] as Exclude<Rank, 'E'> | undefined;
  if (!next) return null;
  return Object.values(stats).every(v => v >= RANK_BARS[next]) ? next : null;
}

/** Share of a point every stat loses on the nth day in a row without a confirmed quest, rest days aside. */
export const slipOnIdleDay = (n: number): number => (n <= 7 ? 0 : n <= 14 ? 0.1 : 0.2);
