// The one Supabase client. The session lives in expo-sqlite's localStorage, so the person stays signed in.
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import type { Character, Paid, Quest } from '@arc-rpg/rules';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('No Supabase address: run `pnpm env:local` at the repo root, then restart Metro.');

export const supabase = createClient(url, key, {
  auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Tokens refresh only while the app is in front.
AppState.addEventListener('change', s => (s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh()));

export type ServerQuest = Quest & { id: string; swappedFrom: string | null };
export type Today = {
  day: string; name: string; units: 'imperial' | 'metric'; heightCm: number | null; weightKg: number | null;
  rest: boolean; character: Character; quests: ServerQuest[];
};
export type ConfirmResult = { paid: Paid; character: Character; quests: ServerQuest[] };

/** A refusal from a function, with the reason the server gave ("no-character", "day-closed"). */
export class Refused extends Error {
  constructor(public status: number, public reason: string) { super(reason); }
}

/** Calls one of supabase/functions as the signed-in person. */
export async function call<T>(name: 'today' | 'create-character' | 'confirm-quest' | 'act', body: object = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data as T;
  const res = (error as { context?: Response }).context;
  const reason = res ? ((await res.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
  throw new Refused(res?.status ?? 0, reason ?? error.message);
}

/** Signs in once, as an anonymous person kept on this device. */
export async function ensureSignedIn(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}
