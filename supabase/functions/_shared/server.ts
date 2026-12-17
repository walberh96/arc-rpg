// What the three functions share: the rules, the database, who is asking, and which day it is for them.

import postgres from 'npm:postgres@3.4.11';
import * as rules from '../../../packages/rules/src/index.ts';

export { rules };

/** A direct connection as the tables' owner: each request does its reads and writes in one transaction. */
export const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
export type Tx = postgres.TransactionSql;

export const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Refusing a request: thrown inside a transaction so it rolls back, turned into a response by `serve`. */
export class Refusal extends Error {
  constructor(public status: number, public reason: string) { super(reason); }
}

/** The signed-in person's id, checked with the auth server, or a 401. */
async function userOf(req: Request): Promise<string> {
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { authorization: req.headers.get('authorization') ?? '', apikey: Deno.env.get('SUPABASE_ANON_KEY')! },
  });
  const user = res.ok ? await res.json() : null;
  if (!user?.id) throw new Refusal(401, 'not-signed-in');
  return user.id;
}

/** Runs a function for a signed-in POST and answers with its result, or with the refusal it threw. */
export function serve(handler: (userId: string, body: Record<string, unknown>) => Promise<unknown>): void {
  Deno.serve(async req => {
    try {
      if (req.method !== 'POST') throw new Refusal(405, 'post-only');
      const userId = await userOf(req);
      const body = await req.json().catch(() => ({}));
      return json(200, await handler(userId, body && typeof body === 'object' ? body : {}));
    } catch (e) {
      if (e instanceof Refusal) return json(e.status, { error: e.reason });
      console.error(e);
      return json(500, { error: 'server-error' });
    }
  });
}

/** The calendar date where the person is, "2026-12-17". */
export const dateIn = (timezone: string, now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

type QuestRow = { id: string; stat: rules.Measured; workout: string; unit: 'reps' | 'minutes'; goal: string; progress: string; confirmed_at: Date | null; swapped_from: string | null };
export type Quest = rules.Quest & { id: string; swappedFrom: string | null };
const fromRow = (r: QuestRow): Quest =>
  ({ id: r.id, stat: r.stat, workout: r.workout, unit: r.unit, goal: Number(r.goal), progress: Number(r.progress), confirmed: r.confirmed_at !== null, swappedFrom: r.swapped_from });

/** The person's character, locked until the transaction ends, so two requests of theirs take turns. */
export type Profile = { name: string; units: 'imperial' | 'metric'; heightCm: number | null; weightKg: number | null };

export async function lockCharacter(tx: Tx, userId: string): Promise<{ state: rules.Character; timezone: string; name: string; profile: Profile }> {
  const [row] = await tx`select state, timezone, name, units, height_cm, weight_kg from public.characters where user_id = ${userId} for update`;
  if (!row) throw new Refusal(404, 'no-character');
  const profile: Profile = { name: row.name, units: row.units, heightCm: row.height_cm === null ? null : Number(row.height_cm), weightKg: row.weight_kg === null ? null : Number(row.weight_kg) };
  return { state: row.state, timezone: row.timezone, name: row.name, profile };
}

export const saveState = (tx: Tx, userId: string, state: rules.Character) =>
  tx`update public.characters set state = ${tx.json(state as never)}, updated_at = now() where user_id = ${userId}`;

export const log = (tx: Tx, userId: string, kind: string, data: unknown) =>
  tx`insert into public.events (user_id, kind, data) values (${userId}, ${kind}, ${tx.json(data as never)})`;

export async function questsOf(tx: Tx, userId: string, day: string): Promise<Quest[]> {
  const rows = await tx<QuestRow[]>`select id, stat, workout, unit, goal, progress, confirmed_at, swapped_from from public.quests where user_id = ${userId} and day = ${day}`;
  return rules.QUEST_STATS.flatMap(stat => rows.filter(r => r.stat === stat).map(fromRow));
}

/**
 * The day's quests, issued the first time they are asked for. A training day that passed without
 * being cleared ends the streak here; a rest day issues nothing.
 */
export async function ensureDay(tx: Tx, userId: string, state: rules.Character, day: string): Promise<{ state: rules.Character; quests: Quest[]; rest: boolean }> {
  const rest = rules.isRestDay(state, day);
  const have = await questsOf(tx, userId, day);
  if (have.length) return { state, quests: have, rest };
  // Each start of a day may move the exam, the idle count or the stats: the state is saved every time.
  const started = rules.startDay(state, day);
  await saveState(tx, userId, started.character);
  if (started.streakLost !== null) await log(tx, userId, 'streak-lost', { streak: started.streakLost });
  if (started.slipped > 0) await log(tx, userId, 'stats-slipped', { by: started.slipped });
  if (!started.quests.length) return { state: started.character, quests: [], rest };
  for (const q of started.quests)
    await tx`insert into public.quests (user_id, day, stat, workout, unit, goal) values (${userId}, ${day}, ${q.stat}, ${q.workout}, ${q.unit}, ${q.goal})`;
  await log(tx, userId, 'day-issued', { day, quests: started.quests.map(q => ({ workout: q.workout, goal: q.goal, unit: q.unit })) });
  return { state: started.character, quests: await questsOf(tx, userId, day), rest };
}

/** What every function answers with: the day, the person, the character and the day's quests. */
export async function todayOf(tx: Tx, userId: string) {
  const { state, timezone, profile } = await lockCharacter(tx, userId);
  const day = dateIn(timezone);
  const today = await ensureDay(tx, userId, state, day);
  return { day, ...profile, rest: today.rest, character: today.state, quests: today.quests };
}

export const LIMITS = ['run', 'impact', 'floor', 'knees', 'push', 'hands', 'stand'];
export const GEAR = ['dumbbells', 'barbell', 'pullup', 'bands', 'kettlebell', 'rope'];
/** What a test may claim. */
export const TEST_MAX = { str: 500, cor: 500, agi: 200, sta: 300, res: 7 };

export const listOf = (value: unknown, allowed: string[], what: string): string[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some(v => !allowed.includes(v))) throw new Refusal(422, `bad-${what}`);
  return [...new Set(value)];
};
export const positive = (value: unknown, max: number, what: string): number | null => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !(value > 0 && value <= max)) throw new Refusal(422, `bad-${what}`);
  return value;
};
