// The person's character and today's quests, as the server last sent them, shared by every screen. The last
// answer stays on the phone, so the app opens at once and a day already issued can be done without signal; a
// confirmation made without it waits here and is sent as soon as the server answers. It lives outside React: on Android
// the watch asks for it with no screen open (wristTask.android.ts).
import type { Character, Paid } from '@rankborn/rules';
import { addNetworkStateListener } from 'expo-network';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { endTimer, mineSince, tellCounts, writeCount } from './counts';
import { isDone, isStale, whereabouts, withMine } from './day';
import { sendWeights } from './health';
import { keepLive } from './live';
import { readTell, setTell, tellOutside } from './outside';
import { read, write } from './store';
import { askAfresh, call, type ConfirmResult, type LogEvent, Offline, readEvents, Refused, sayError, type ServerQuest, signedIn, supabase, type Today } from './supabase';
import { talkToWrist, tellWrist } from './wristTalk';

/** What one confirmation paid, with the character before and after it, to draw the bars moving. */
export type Payout = { workout: string; paid: Paid; before: Character; after: Character };
/** What happened while nobody was looking: told once, in a System window on Today. */
export type News = { kind: 'event'; event: LogEvent } | { kind: 'paid'; payout: Payout } | { kind: 'late'; workout: string };

/** new: nobody has a character on this phone yet. */
type Status = 'loading' | 'new' | 'ready' | 'error';
type State = {
  today: Today | null;
  status: Status;
  /** Why the last load failed, or nothing. */
  error: string;
  /** The last request did not reach the server: what is shown is what the phone kept. */
  offline: boolean;
  /** This phone had a character and its session is gone. */
  signedOut: boolean;
  news: News[];
};
type Game = State & {
  nextNews: () => void;
  /** Asks the server for the day, after sending it what waits here. Answers with how that left this phone. */
  load: () => Promise<Status>;
  set: (t: Today) => void;
  /** One of supabase/functions/act's actions; the answer replaces today. */
  act: (body: { action: string } & Record<string, unknown>) => Promise<Today>;
  /** "I did it". Answers with what was paid, or null when it waits for signal. */
  confirm: (quest: ServerQuest, progress: number) => Promise<Payout | null>;
  /** Keeps how far a quest has got, and tells the watch, the widgets and, through the server, the web. `when`: counted on the watch, then. */
  count: (quest: ServerQuest, n: number, when?: number) => void;
  /** Forgets the person on this phone; the character stays on the server. What waits is sent first, or signing out would
   *  lose it. `gone`: the account was deleted, so nothing waits any more. */
  leave: (gone?: boolean) => Promise<void>;
};
type Waiting = { questId: string; workout: string; progress: number };
const readWaiting = (): Waiting[] => read<Waiting[]>('waiting') ?? [];
/** One less, looked up again each time: another may have been added while it was being sent. */
const settled = (id: string) => { const left = readWaiting().filter(w => w.questId !== id); write('waiting', left.length ? left : null); };
const TOLD = ['streak-lost', 'stats-slipped', 'exam-opened'];

// What was not told yet is kept: it can come of the watch, with this app closed right after.
const opened = (): State => {
  const today = read<Today>('today');
  return { today, status: today ? 'ready' : 'loading', error: '', offline: false, signedOut: false, news: read<News[]>('news') ?? [] };
};
let state = opened();
const watching = new Set<() => void>();
function put(change: Partial<State>): void {
  state = { ...state, ...change };
  if (change.news) write('news', change.news.length ? change.news : null);
  for (const redraw of watching) redraw();
}
const tell = (...items: News[]): void => put({ news: [...state.news, ...items] });
const nextNews = (): void => put({ news: state.news.slice(1) });
/** What this phone kept, read again: after a screen broke. */
export const reopen = (): void => put(opened());

let loading: Promise<Status> | null = null;
let turn = 0, newest = 0; // of the questions to the server: the last one asked, and the last one whose answer is shown

function set(t: Today | null): void {
  put(t ? { today: t, status: 'ready' } : { today: t });
  write('today', t);
  const open = t?.quests.filter(q => !isDone(q)) ?? [];
  endTimer(open);
  keepLive(open);
  tellOutside(t);
  tellWrist(t);
}

/** Before asking for a day: `hear` puts over the answer what this phone did meanwhile, and drops one that was overtaken. */
function asking(): (t: Today) => void {
  const mine = ++turn, at = Date.now();
  return t => {
    if (mine < newest) return;
    newest = mine;
    set(withMine(t, mineSince(t.day, at), readWaiting().map(w => w.questId)));
  };
}

function forget(): Status {
  newest = ++turn; // an answer still on its way is about somebody who left
  set(null);
  for (const key of ['waiting', 'told', 'counts', 'health', 'healthSent']) write(key, null);
  put({ news: [], offline: false, error: '', status: 'new' });
  return 'new';
}

async function run(): Promise<Status> {
  const found: News[] = [];
  try {
    if (!(await signedIn())) {
      if (read('today')) put({ signedOut: true });
      return forget();
    }
    let last = read<Today>('today');
    const first = !last;
    // First what waits, oldest first. What the game refuses is over; anything else stays for the next time.
    for (const { questId, workout, progress } of readWaiting()) {
      try {
        const r = await call<ConfirmResult>('confirm-quest', { questId, progress });
        if (last) found.push({ kind: 'paid', payout: { workout, paid: r.paid, before: last.character, after: r.character } });
        if (last) last = { ...last, character: r.character };
      } catch (e) {
        if (!(e instanceof Refused) || e.status === 401) throw e;
        if (![404, 409, 422].includes(e.status)) continue;
        if (e.reason === 'day-closed') found.push({ kind: 'late', workout });
      }
      settled(questId);
    }
    await tellCounts();
    const hear = asking(), next = await call<Today>('today', whereabouts());
    hear(next);
    put({ offline: false, signedOut: false, error: '' });
    // A character opened on this phone, and not made on it: the System asks to tell, as it does when one is made.
    if (first) setTell(readTell(), next).catch(() => {});

    const told = read<number>('told');
    const events = await readEvents(told === null ? { limit: 1 } : { after: told, kinds: TOLD, limit: 5 });
    if (told !== null) found.push(...events.toReversed().map(event => ({ kind: 'event' as const, event })));
    if (events.length) write('told', Math.max(told ?? 0, events[0].id));
    const hearAgain = asking(), weighed = await sendWeights().catch(() => null);
    if (weighed) hearAgain(weighed.today);
    return 'ready';
  } catch (e) {
    if (e instanceof Refused && e.reason === 'no-character') return forget();
    if (e instanceof Refused && e.reason === 'signed-out') {
      // The account is gone, or its session is. Nothing here can bring it back but signing in.
      await supabase.auth.signOut({ scope: 'local' });
      if (read('today')) put({ signedOut: true });
      return forget();
    }
    const left = read('today') ? 'ready' : 'error';
    put({ offline: e instanceof Offline, error: sayError(e), status: left });
    return left;
  } finally {
    if (found.length) tell(...found);
  }
}

/** One load at a time: whoever asks while one runs waits for the same answer. */
export const load = (): Promise<Status> => (loading ??= run().finally(() => { loading = null; }));

/** After an answer: there is signal, so what waits goes too. When it opened an exam the System log has it, and a load brings it to Today. */
function answered(next: Today, was: Today | null): void {
  put({ offline: false, error: '' });
  if (read('waiting') || (next.character.exam?.state === 'open' && was?.character.exam?.state !== 'open')) load();
}

async function act(body: { action: string } & Record<string, unknown>): Promise<Today> {
  const was = read<Today>('today'), hear = asking();
  const next = await call<Today>('act', body).catch(e => { if (e instanceof Offline) put({ offline: true }); throw e; });
  hear(next);
  answered(next, was);
  return next;
}

async function confirm(quest: ServerQuest, progress: number): Promise<Payout | null> {
  const now = read<Today>('today'), hear = asking();
  if (!now) throw new Error('No day to confirm on.');
  try {
    if (state.offline && AppState.currentState === 'active') throw new Offline(); // already known: nobody waits again, looking, for a server that does not answer
    const r = await call<ConfirmResult>('confirm-quest', { questId: quest.id, progress }), next = { ...now, character: r.character, quests: r.quests };
    settled(quest.id);
    hear(next);
    answered(next, now);
    return { workout: quest.workout, paid: r.paid, before: now.character, after: r.character };
  } catch (e) {
    if (!(e instanceof Offline)) { load(); throw e; } // the day here is behind the server's
    if (isStale(now)) throw new Refused(409, 'day-closed');
    settled(quest.id);
    write('waiting', [...readWaiting(), { questId: quest.id, workout: quest.workout, progress }]);
    const here = read<Today>('today') ?? now;
    set({ ...here, quests: here.quests.map(q => (q.id === quest.id ? { ...q, progress: q.goal, waiting: true } : q)) });
    put({ offline: true });
    load(); // and if there is signal after all, it goes now
    return null;
  }
}

function count(quest: ServerQuest, n: number, when?: number): void {
  const now = read<Today>('today');
  if (!now) return;
  writeCount(now.day, quest, n, when);
  set({ ...now, quests: now.quests.map(q => (q.id === quest.id ? { ...q, progress: n } : q)) });
  tellCounts().catch(() => {}); // without signal it goes with the next one, or when the day is loaded
}

async function leave(gone?: boolean): Promise<void> {
  if (!gone && read('waiting')) await load();
  if (!gone && read('waiting')) throw new Error('What you confirmed without signal has not reached the server, and signing out would lose it. Try again when there is signal.');
  await supabase.auth.signOut({ scope: 'local' });
  forget();
}

talkToWrist({ today: () => state.today, load, confirm, count, tell });

/** Keeps the day up while there are screens. */
export function GameProvider({ children }: { children: ReactNode }) {
  const { offline, today } = useGame();
  // On opening, on coming back to the front, when the signal returns and when a new day starts.
  useEffect(() => {
    tellWrist(state.today);
    load();
    const app = AppState.addEventListener('change', s => { if (s === 'active') { askAfresh(); load(); } });
    return () => app.remove();
  }, []);
  useEffect(() => {
    if (!offline) return;
    // The phone says when its network is back, and never that the server is.
    const net = addNetworkStateListener(s => { if (s.isInternetReachable) { askAfresh(); load(); } }), t = setInterval(load, 30_000);
    return () => { net.remove(); clearInterval(t); };
  }, [offline]);
  useEffect(() => {
    const now = new Date(), midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const t = setTimeout(load, midnight.getTime() - now.getTime());
    return () => clearTimeout(t);
  }, [today?.day]);
  return children;
}

const redrawn = (redraw: () => void) => { watching.add(redraw); return () => { watching.delete(redraw); }; };
const now = () => state;
export const useGame = (): Game => ({ ...useSyncExternalStore(redrawn, now), nextNews, load, set, act, confirm, count, leave });
