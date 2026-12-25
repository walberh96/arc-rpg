// What the functions share: the rules, the database, who is asking, and which day it is for them.

import postgres from 'npm:postgres@3.4.11';
import * as rules from '../../../packages/rules/src/index.ts';

export { rules };

/** A direct connection as the tables' owner: each request does its reads and writes in one transaction. */
export const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 });
export type Tx = postgres.TransactionSql;

// Any page may ask: what answers is the person's own token, never a cookie.
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info' };
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } });

/** Refusing a request: thrown inside a transaction so it rolls back, turned into a response by `serve`. */
export class Refusal extends Error {
  constructor(public status: number, public reason: string) { super(reason); }
}

/** The signed-in person's id, checked with the auth server through the key they came with, or a 401. */
async function userOf(req: Request): Promise<string> {
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { authorization: req.headers.get('authorization') ?? '', apikey: req.headers.get('apikey') ?? '' },
  }).catch(() => null);
  // An auth server that is down or busy has not said no: a 401 would sign the person out of a good session.
  if (!res || res.status === 429 || res.status >= 500) throw new Refusal(503, 'try-again');
  const user = res.ok ? await res.json() : null;
  if (!user?.id) throw new Refusal(401, 'not-signed-in');
  return user.id;
}

/** Runs a function for a signed-in POST and answers with its result, or with the refusal it threw. */
export function serve(handler: (userId: string, body: Record<string, unknown>) => Promise<unknown>): void {
  Deno.serve(async req => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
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

/** The calendar date where the person is, "2026-12-17". Throws on a time zone this server does not know. */
export const dateIn = (timezone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** Where the phone says it is: its zone, or how far it is from UTC ("-03:00") when it knows a newer zone than this server. */
export function timezoneOf(zone: unknown, offset?: unknown): string {
  for (const value of [zone, offset])
    try { if (typeof value === 'string' && value) { dateIn(value); return value; } } catch { /* the next, or refused below */ }
  throw new Refusal(422, 'bad-timezone');
}

type QuestRow = {
  id: string; stat: rules.Measured; workout: string; unit: 'reps' | 'minutes'; goal: string; progress: string;
  confirmed_at: Date | null; swapped_from: string | null; cut: boolean; reasons: rules.SwapReason[];
};
export type Quest = rules.Quest & { id: string; swappedFrom: string | null };
const fromRow = (r: QuestRow): Quest => ({
  id: r.id, stat: r.stat, workout: r.workout, unit: r.unit, goal: Number(r.goal), progress: Number(r.progress),
  confirmed: r.confirmed_at !== null, swappedFrom: r.swapped_from, cut: r.cut, reasons: r.reasons,
});

type Profile = { name: string; units: 'imperial' | 'metric'; heightCm: number | null; weightKg: number | null };
export type Person = { state: rules.Character; day: string; profile: Profile };

/**
 * The person's character, locked until the transaction ends, so two requests of theirs take turns; and the
 * day it is for them. A day that was issued stays until the next one: flying west does not bring back
 * yesterday.
 */
export async function lockCharacter(tx: Tx, userId: string): Promise<Person> {
  const [row] = await tx`select state, timezone, name, units, height_cm, weight_kg from public.characters where user_id = ${userId} for update`;
  if (!row) throw new Refusal(404, 'no-character');
  const [{ last }] = await tx`select to_char(max(day), 'YYYY-MM-DD') as last from public.quests where user_id = ${userId}`;
  const here = dateIn(row.timezone), number = (n: string | null) => (n === null ? null : Number(n));
  return {
    state: row.state, day: last > here ? last : here,
    profile: { name: row.name, units: row.units, heightCm: number(row.height_cm), weightKg: number(row.weight_kg) },
  };
}

export const log = (tx: Tx, userId: string, kind: string, data: unknown) =>
  tx`insert into public.events (user_id, kind, data) values (${userId}, ${kind}, ${tx.json(data as never)})`;

/** Writes the character the rules answered with, and says so in the log when an exam opened with it. */
export async function saveState(tx: Tx, userId: string, before: rules.Character, after: rules.Character): Promise<void> {
  await tx`update public.characters set state = ${tx.json(after as never)}, updated_at = now() where user_id = ${userId}`;
  if (after.exam?.state === 'open' && before.exam?.state !== 'open') await log(tx, userId, 'exam-opened', { rank: after.exam.rank });
}

export async function questsOf(tx: Tx, userId: string, day: string): Promise<Quest[]> {
  const rows = await tx<QuestRow[]>`select id, stat, workout, unit, goal, progress, confirmed_at, swapped_from, cut, reasons from public.quests where user_id = ${userId} and day = ${day}`;
  return rules.QUEST_STATS.flatMap(stat => rows.filter(r => r.stat === stat).map(fromRow));
}

/** One of today's quests, by its id. Someone else's answers as if it did not exist. */
export async function questOf(tx: Tx, userId: string, day: string, id: unknown): Promise<{ quest: Quest; quests: Quest[] }> {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Refusal(422, 'bad-quest-id');
  const quests = await questsOf(tx, userId, day), quest = quests.find(q => q.id === id);
  if (quest) return { quest, quests };
  const [old] = await tx`select 1 from public.quests where id = ${id} and user_id = ${userId}`;
  throw old ? new Refusal(409, 'day-closed') : new Refusal(404, 'no-quest');
}

/**
 * The day's quests, issued the first time they are asked for. A training day that passed without
 * being cleared ends the streak here; a rest day issues nothing.
 */
async function ensureDay(tx: Tx, userId: string, state: rules.Character, day: string): Promise<{ state: rules.Character; quests: Quest[] }> {
  const have = await questsOf(tx, userId, day);
  if (have.length) return { state, quests: have };
  // Each start of a day may move the exam, the idle count or the stats: the state is saved every time.
  const { character, quests, streakLost, slippedDays } = rules.startDay(state, day);
  await saveState(tx, userId, state, character);
  if (streakLost !== null) await log(tx, userId, 'streak-lost', { streak: streakLost });
  if (slippedDays > 0) await log(tx, userId, 'stats-slipped', { days: slippedDays, before: state.stats, after: character.stats });
  if (!quests.length) return { state: character, quests: [] };
  for (const q of quests)
    await tx`insert into public.quests (user_id, day, stat, workout, unit, goal) values (${userId}, ${day}, ${q.stat}, ${q.workout}, ${q.unit}, ${q.goal})`;
  await log(tx, userId, 'day-issued', { day, quests: quests.map(q => ({ workout: q.workout, goal: q.goal, unit: q.unit })) });
  return { state: character, quests: await questsOf(tx, userId, day) };
}

/** What a function answers with: the day, the person, the character and the day's quests. */
export async function todayOf(tx: Tx, userId: string) {
  const { state, day, profile } = await lockCharacter(tx, userId);
  const today = await ensureDay(tx, userId, state, day);
  return { day, ...profile, rest: rules.isRestDay(today.state, day), character: today.state, quests: today.quests };
}

/** Logs weights, one a day: what the person types wins over what Apple Health says. The last one is the body weight. */
export async function logWeights(tx: Tx, userId: string, entries: { day: string; kg: number }[], source: 'app' | 'health'): Promise<void> {
  for (const { day, kg } of entries)
    await tx`insert into public.weights (user_id, day, kg, source) values (${userId}, ${day}, ${kg}, ${source})
      on conflict (user_id, day) do update set kg = excluded.kg, source = excluded.source
      where excluded.source = 'app' or weights.source = 'health'`;
  await tx`update public.characters set weight_kg = (select kg from public.weights where user_id = ${userId} order by day desc limit 1) where user_id = ${userId}`;
}

export const nameOf = (value: unknown): string => {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 24 || /\p{Cc}/u.test(name)) throw new Refusal(422, 'bad-name');
  return name;
};
export const unitsOf = (value: unknown): 'imperial' | 'metric' => {
  if (value !== 'imperial' && value !== 'metric') throw new Refusal(422, 'bad-units');
  return value;
};
export const listOf = <T extends string>(value: unknown, allowed: T[], what: string): T[] => {
  if (!Array.isArray(value) || value.some(v => !allowed.includes(v))) throw new Refusal(422, `bad-${what}`);
  return [...new Set(value)];
};
export const numberOf = (value: unknown, min: number, max: number, what: string): number => {
  if (typeof value !== 'number' || !(value >= min && value <= max)) throw new Refusal(422, `bad-${what}`);
  return value;
};
/** Runs a rule, and turns what it throws when the move is not allowed into a refusal. */
export const rule = <T>(f: () => T, status: number, reason: string): T => {
  try { return f(); } catch (e) { if (e instanceof RangeError) throw new Refusal(status, reason); throw e; }
};
