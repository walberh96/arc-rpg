// The person's character and today's quests, as the server last sent them, shared by every screen. The last
// answer stays on the phone, so the app opens at once and a day already issued can be done without signal; a
// confirmation made without it waits here and is sent as soon as the server answers.
import type { Character, Paid } from '@arc-rpg/rules';
import { addNetworkStateListener } from 'expo-network';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { type Counts, keyOf, timed } from './day';
import { sendWeights } from './health';
import { tellOutside } from './outside';
import { read, write } from './store';
import { call, type ConfirmResult, type LogEvent, Offline, readEvents, Refused, sayError, type ServerQuest, supabase, type Today } from './supabase';

/** What one confirmation paid, with the character before and after it, to draw the bars moving. */
export type Payout = { workout: string; paid: Paid; before: Character; after: Character };
/** What happened while nobody was looking: told once, in a System window on Today. */
export type News = { kind: 'event'; event: LogEvent } | { kind: 'paid'; payout: Payout } | { kind: 'late'; workout: string };

type Game = {
  today: Today | null;
  /** new: nobody has a character on this phone yet. */
  status: 'loading' | 'new' | 'ready' | 'error';
  error: string;
  /** The last request did not reach the server: what is shown is what the phone kept. */
  offline: boolean;
  /** This phone had a character and its session is gone. */
  signedOut: boolean;
  news: News[];
  nextNews: () => void;
  load: () => Promise<void>;
  set: (t: Today) => void;
  /** One of supabase/functions/act's actions; the answer replaces today. */
  act: (body: { action: string } & Record<string, unknown>) => Promise<Today>;
  /** "I did it". Answers with what was paid, or null when it waits for signal. */
  confirm: (quest: ServerQuest, progress: number) => Promise<Payout | null>;
  /** Forgets the person on this phone; the character stays on the server. */
  leave: () => Promise<void>;
};
type Waiting = { questId: string; workout: string; progress: number };
const TOLD = ['streak-lost', 'stats-slipped', 'exam-opened'];

const Ctx = createContext<Game | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState<Today | null>(() => read<Today>('today'));
  const [status, setStatus] = useState<Game['status']>(today ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [news, setNews] = useState<News[]>([]);
  const loading = useRef<Promise<void> | null>(null);

  const set = useCallback((t: Today | null) => {
    setToday(t);
    if (t) setStatus('ready');
    write('today', t);
    tellOutside(t);
  }, []);

  const forget = useCallback(() => {
    set(null);
    for (const key of ['waiting', 'told', 'counts', 'health', 'healthSent']) write(key, null);
    setNews([]);
    setStatus('new');
  }, [set]);

  const run = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      if (read('today')) setSignedOut(true);
      return forget();
    }
    const found: News[] = [];
    try {
      let last = read<Today>('today');
      // First what waits, oldest first: what is left when one fails stays for the next time.
      for (let w = read<Waiting[]>('waiting') ?? []; w.length; w = w.slice(1), write('waiting', w.length ? w : null)) {
        try {
          const r = await call<ConfirmResult>('confirm-quest', { questId: w[0].questId, progress: w[0].progress });
          if (last) found.push({ kind: 'paid', payout: { workout: w[0].workout, paid: r.paid, before: last.character, after: r.character } });
          if (last) last = { ...last, character: r.character };
        } catch (e) {
          if (!(e instanceof Refused)) throw e;
          if (e.reason === 'day-closed') found.push({ kind: 'late', workout: w[0].workout });
        }
      }
      const next = await call<Today>('today', { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      set(next);
      setOffline(false); setSignedOut(false); setStatus('ready');

      const told = read<number>('told');
      const events = await readEvents(told === null ? { limit: 1 } : { after: told, kinds: TOLD, limit: 5 });
      if (told !== null) found.push(...events.toReversed().map(event => ({ kind: 'event' as const, event })));
      if (events.length) write('told', Math.max(told ?? 0, events[0].id));
      const weighed = await sendWeights().catch(() => null);
      if (weighed) set(weighed.today);
    } catch (e) {
      if (e instanceof Offline) setOffline(true);
      if (e instanceof Refused && e.reason === 'no-character') return forget();
      if (e instanceof Refused && e.reason === 'not-signed-in') {
        // The account is gone, or its session is. Nothing here can bring it back but signing in.
        await supabase.auth.signOut({ scope: 'local' });
        setSignedOut(!!read('today'));
        return forget();
      }
      setError(sayError(e));
      setStatus(read('today') ? 'ready' : 'error');
    } finally {
      if (found.length) setNews(n => [...n, ...found]);
    }
  }, [forget, set]);

  /** One load at a time: whoever asks while one runs waits for the same answer. */
  const load = useCallback(() => (loading.current ??= run().finally(() => { loading.current = null; })), [run]);

  // On opening, on coming back to the front, when the signal returns and when a new day starts.
  useEffect(() => {
    load();
    const app = AppState.addEventListener('change', s => { if (s === 'active') load(); });
    const net = addNetworkStateListener(s => { if (s.isInternetReachable && read('waiting')) load(); });
    return () => { app.remove(); net.remove(); };
  }, [load]);
  useEffect(() => {
    const now = new Date(), midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const t = setTimeout(load, midnight.getTime() - now.getTime());
    return () => clearTimeout(t);
  }, [load, today?.day]);

  /** Keeps what the server answered. When it opened an exam the System log has it, and a load brings it to Today. */
  const keep = useCallback((next: Today) => {
    const was = read<Today>('today')?.character.exam?.state;
    set(next);
    setOffline(false);
    if (next.character.exam?.state === 'open' && was !== 'open') load();
  }, [set, load]);

  const act = useCallback(async (body: { action: string } & Record<string, unknown>) => {
    const next = await call<Today>('act', body);
    keep(next);
    return next;
  }, [keep]);

  const confirm = useCallback(async (quest: ServerQuest, progress: number): Promise<Payout | null> => {
    const now = read<Today>('today');
    if (!now) throw new Error('No day to confirm on.');
    try {
      const r = await call<ConfirmResult>('confirm-quest', { questId: quest.id, progress });
      keep({ ...now, character: r.character, quests: r.quests });
      return { workout: quest.workout, paid: r.paid, before: now.character, after: r.character };
    } catch (e) {
      if (!(e instanceof Offline)) throw e;
      write('waiting', [...(read<Waiting[]>('waiting') ?? []), { questId: quest.id, workout: quest.workout, progress }]);
      set({ ...now, quests: now.quests.map(q => (q.id === quest.id ? { ...q, progress: q.goal, waiting: true } : q)) });
      setOffline(true);
      return null;
    }
  }, [keep, set]);

  const leave = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' });
    forget();
  }, [forget]);

  return (
    <Ctx.Provider value={{ today, status, error, offline, signedOut, news, nextNews: () => setNews(n => n.slice(1)), load, set, act, confirm, leave }}>
      {children}
    </Ctx.Provider>
  );
}

export function useGame(): Game {
  const g = useContext(Ctx);
  if (!g) throw new Error('useGame outside GameProvider');
  return g;
}

/** How far a quest has got on this phone, kept as it is counted, so closing the app loses nothing. */
const counts = (day: string): Counts => { const kept = read<Counts>('counts'); return kept?.day === day ? kept : { day, at: {} }; };
export const readCount = (day: string, q: ServerQuest): number => Math.min(q.goal, Math.max(q.progress, counts(day).at[keyOf(q)] ?? 0));
export function writeCount(day: string, q: ServerQuest, n: number): void {
  const kept = counts(day);
  write('counts', { ...kept, at: { ...kept.at, [keyOf(q)]: n } });
}
/** When the timer that is running started, so it goes on while the phone sleeps or the app is closed. */
export const readTimer = (day: string, q: ServerQuest): number | null => { const { since } = counts(day); return since?.key === keyOf(q) ? since.from : null; };
export const writeTimer = (day: string, q: ServerQuest, from: number | null): void => write('counts', timed(counts(day), keyOf(q), from));
