// The one Supabase client, and the calls to its functions. The session lives in localStorage, so the person stays signed in.
import 'expo-sqlite/localStorage/install';
import { type AuthError, createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import type { Character, Measured, Paid, Quest } from '@arc-rpg/rules';

export const API_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const API_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
if (!API_URL || !API_KEY) throw new Error('No Supabase address: run `pnpm env:local` at the repo root, then restart Metro.');

export const supabase = createClient(API_URL, API_KEY, {
  auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Tokens refresh only while the app is in front.
AppState.addEventListener('change', s => (s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()));

export type ServerQuest = Quest & {
  id: string; swappedFrom: string | null;
  /** Confirmed on this phone, and not yet at the server for want of signal. */
  waiting?: boolean;
};
export type Today = {
  day: string; name: string; units: 'imperial' | 'metric'; heightCm: number | null; weightKg: number | null;
  rest: boolean; character: Character; quests: ServerQuest[];
};
export type ConfirmResult = { paid: Paid; character: Character; quests: ServerQuest[] };

/** A refusal from a function, with the reason the server gave ("no-character", "day-closed"). */
export class Refused extends Error {
  constructor(public status: number, public reason: string) { super(reason); }
}
/** The server was not reached. */
export class Offline extends Error {
  constructor() { super('No signal.'); }
}

/** Calls one of supabase/functions as the signed-in person. */
export async function call<T>(name: 'today' | 'create-character' | 'confirm-quest' | 'act' | 'delete-account', body: object = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data as T;
  if (error.name === 'FunctionsFetchError') throw new Offline();
  const res = (error as { context?: Response }).context;
  const reason = res ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
  // The gateway answers these itself when the functions behind it are not up.
  if (res && [502, 503, 504].includes(res.status)) throw new Offline();
  throw new Refused(res?.status ?? 0, reason ?? error.message);
}

/** Wakes a function that may be asleep, so the answer to the call that follows comes at once. */
export const wake = (name: string): void => { fetch(`${API_URL}/functions/v1/${name}`, { method: 'OPTIONS' }).catch(() => {}); };

/** Rows of the person's own, read directly: row-level security answers only with theirs. */
export async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw /fetch|network/i.test(error.message) ? new Offline() : new Error(error.message);
  return data as T[];
}

export type LogEvent = { id: number; at: string; kind: string; data: Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
export type DayRow = { day: string; stat: Measured; workout: string; unit: 'reps' | 'minutes'; goal: number; confirmed_at: string | null };
export type Lifetime = { stat: Measured; workout: string; unit: 'reps' | 'minutes'; times: number; total: number; first_day: string; last_day: string };
export type Weight = { day: string; kg: number; source: 'app' | 'health' };

export const readEvents = (more: { after?: number; before?: number; kinds?: string[]; limit: number }) => {
  let q = supabase.from('events').select('id, at, kind, data').order('id', { ascending: false }).limit(more.limit);
  if (more.after !== undefined) q = q.gt('id', more.after);
  if (more.before !== undefined) q = q.lt('id', more.before);
  if (more.kinds) q = q.in('kind', more.kinds);
  return rows<LogEvent>(q);
};
export const readDays = (from: string, to: string) =>
  rows<DayRow>(supabase.from('quests').select('day, stat, workout, unit, goal, confirmed_at').gte('day', from).lte('day', to).order('day'));
export const readLifetime = () => rows<Lifetime>(supabase.from('lifetime').select('*').order('total', { ascending: false }));
export const readWeights = (from: string) => rows<Weight>(supabase.from('weights').select('day, kg, source').gte('day', from).order('day'));

/** What to say when something went wrong, in words. */
const REASONS: Record<string, string> = {
  'day-closed': "That day is over. Today's quests are new.",
  'under-goal': 'Reach the time first.',
  'already-confirmed': 'This quest is already confirmed.',
  'no-swap': 'There is no other workout for that reason today.',
  'no-points': 'There are no points left to place.',
  'no-exam': 'This exam is over.',
  'bad-test': 'That number is out of range.',
  'bad-weight': 'That weight is out of range.',
  'bad-height': 'That height is out of range.',
  'server-error': 'Something broke on the server. Nothing was paid. Try again.',
};
export const sayError = (e: unknown): string =>
  e instanceof Offline ? 'No signal. Try again when there is one.'
    : e instanceof Refused ? REASONS[e.reason] ?? `The System refused: ${e.reason}.`
      : e instanceof Error ? e.message : String(e);

const AUTH: Record<string, string> = {
  otp_disabled: 'No character is linked to that email.',
  otp_expired: 'That code is wrong, or it has expired.',
  email_exists: 'That email already keeps another character.',
  email_address_invalid: "That email doesn't look right.",
  over_email_send_rate_limit: 'Too many codes in a row. Wait a minute and try again.',
};
/** The same for signing in and linking an email. */
export const sayAuth = (e: AuthError): string => (e.name === 'AuthRetryableFetchError' ? sayError(new Offline()) : AUTH[e.code ?? ''] ?? e.message);
