// The one Supabase client, and the calls to its functions. The session lives in localStorage, so the person stays signed in.
import 'expo-sqlite/localStorage/install';
import { type AuthError, createClient, isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { getNetworkStateAsync } from 'expo-network';
import { AppState } from 'react-native';
import type { Character, Measured, Paid, Quest } from '@rankborn/rules';

export const API_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const API_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
if (!API_URL || !API_KEY) throw new Error('No Supabase address: run `pnpm env:local` at the repo root, then restart Metro.');

/** After this long a request counts as no signal: on a network that swallows it, it would wait for ever. */
const PATIENCE_MS = 15_000;
const limited: typeof fetch = async (input, init) => {
  const gone = new AbortController();
  setTimeout(() => gone.abort(), PATIENCE_MS); // left running: the answer's body is read after this returns
  const res = await fetch(input, { ...init, signal: gone.signal });
  // Only the auth server's own "no" ends a session. A gateway that is busy or refuses the app's key never asked it, and
  // supabase-js would sign the person out for good.
  return [401, 429].includes(res.status) && String(input).includes('/auth/v1/token') ? new Response(null, { status: 503 }) : res;
};

export const supabase = createClient(API_URL, API_KEY, {
  auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  global: { fetch: limited },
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
  status: number;
  reason: string;
  constructor(status: number, reason: string) { super(reason); this.status = status; this.reason = reason; }
}
/** The server was not reached. */
export class Offline extends Error {
  constructor() { super('No signal.'); }
}

/**
 * The person's session, or null when nobody is signed in. Their pass lasts an hour: with it run out and no way to renew
 * it they are still signed in, so that is Offline and never null.
 */
export async function signedIn(): Promise<Session | null> {
  const asked = supabase.auth.getSession();
  // It answers at once unless the pass has to be renewed. Then it insists for half a minute, for nothing when there is no network.
  const slow = new Promise<'slow'>(done => { setTimeout(done, 250, 'slow'); });
  if ((await Promise.race([asked, slow])) === 'slow' && (await getNetworkStateAsync().catch(() => null))?.isConnected === false) throw new Offline();
  const { data, error } = await asked;
  if (error && isAuthRetryableFetchError(error)) throw new Offline();
  return data.session;
}

/** There may be signal again: the library would go on answering with its last failed renewal for a minute. */
export const askAfresh = (): void => { (supabase.auth as unknown as { lastRefreshFailure: null }).lastRefreshFailure = null; };

/** Calls one of supabase/functions as the signed-in person. */
export async function call<T>(name: 'today' | 'create-character' | 'confirm-quest' | 'act' | 'delete-account', body: object = {}, again = true): Promise<T> {
  if (!(await signedIn())) throw new Refused(401, 'signed-out');
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data as T;
  const res = (error as { context?: Response }).context;
  // Nothing answered, or the gateway did by itself: the functions behind it are down or busy.
  if (!res?.status || [429, 502, 503, 504].includes(res.status)) throw new Offline();
  const reason = ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? error.message;
  if (res.status !== 401 || !again) throw new Refused(res.status, reason);
  // This pass is no good any more. Whether the session is, only the auth server can say.
  const { error: ended } = await supabase.auth.refreshSession();
  if (!ended) return call(name, body, false);
  throw isAuthRetryableFetchError(ended) ? new Offline() : new Refused(401, 'signed-out');
}

/** Wakes a function that may be asleep, so the answer to the call that follows comes at once. */
export const wake = (name: string): void => { fetch(`${API_URL}/functions/v1/${name}`, { method: 'OPTIONS' }).catch(() => {}); };

/** Rows of the person's own, read directly: row-level security answers only with theirs. */
export async function rows<T>(query: PromiseLike<{ data: unknown; status: number; error: { message: string } | null }>): Promise<T[]> {
  if (!(await signedIn())) throw new Refused(401, 'signed-out'); // it would be asked as nobody, and answer that there is nothing
  const { data, error, status } = await query;
  if (error) throw !status || status >= 502 ? new Offline() : new Error(error.message);
  return data as T[];
}

export type LogEvent = { id: number; at: string; kind: string; data: Record<string, any> };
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
  'signed-out': 'This phone was signed out.',
  'character-exists': 'Your character is already made. Try again to open it.',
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
export const sayAuth = (e: AuthError): string => (isAuthRetryableFetchError(e) ? sayError(new Offline()) : AUTH[e.code ?? ''] ?? e.message);
