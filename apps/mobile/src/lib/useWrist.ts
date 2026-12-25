// The watch: it is told each time the day changes, and it answers with what it counted and what was confirmed on it. A
// message from the watch opens this app behind, so the same code runs with the phone in a pocket.
import type { Paid } from '@arc-rpg/rules';
import { useEffect, useEffectEvent } from 'react';
import { getIsComplicationEnabled, getReceivedApplicationContext, isSupported, transferCurrentComplicationUserInfo, updateApplicationContext, watchEvents } from 'react-native-watch-connectivity';
import { countedAt } from './counts';
import { type Counts, isDone, keyOf } from './day';
import type { News, Payout } from './game';
import { read } from './store';
import { API_KEY, API_URL, Refused, sayError, type ServerQuest, signedIn, supabase, type Today } from './supabase';
import { wristOf } from './wrist';

type Confirmed = { confirm: string; progress: number };
type Counted = { counts?: string };

/** The day for the watch, with the person's pass to the server: the access token, never the one that renews it, because
 *  a session renewed on two devices ends on both. Empty when nobody is signed in here. */
async function packed(today: Today | null): Promise<string> {
  if (!today) return '';
  const pass = await signedIn().catch(() => null); // without signal it may not be renewed: the day goes, and the pass when there is one
  return JSON.stringify({ ...wristOf(today, read<number>('rest') ?? 45, countedAt(today.day)), api: { url: API_URL, key: API_KEY, token: pass?.access_token ?? '', until: pass?.expires_at ?? 0 } });
}

let sent: string | null = null;
async function send(today: Today | null) {
  const wrist = await packed(today);
  if (wrist === sent) return;
  sent = wrist;
  const message = { wrist, at: Date.now() }; // they travel by two ways, and the older may arrive last
  try {
    await updateApplicationContext(message);
    // The face is redrawn at once; without this the watch reads the context when it next opens the app.
    if (await getIsComplicationEnabled()) transferCurrentComplicationUserInfo(message);
  } catch { sent = null; } // no watch, or no app on it yet
}

export function useWrist({ today, load, confirm, count, tell }: {
  today: Today | null; load: () => Promise<unknown>;
  confirm: (q: ServerQuest, progress: number) => Promise<Payout | null>;
  count: (q: ServerQuest, n: number, when: number) => void;
  /** Something came of it while nobody looked. */
  tell: (news: News) => void;
}) {
  const again = useEffectEvent(() => { if (isSupported()) send(today); });
  useEffect(() => { again(); }, [today]);

  const pay = async ({ confirm: id, progress }: Confirmed): Promise<Payout | null> => {
    const q = today?.quests.find(x => x.id === id);
    if (!q) throw new Refused(409, 'day-closed');
    return await confirm(q, progress);
  };
  const asked = useEffectEvent(async (m: Partial<Confirmed>, reply: ((answer: Record<string, unknown>) => void) | null) => {
    if (!m.confirm) { await load(); reply?.({ wrist: await packed(read<Today>('today')), at: Date.now() }); return; }
    try {
      const paid = await pay(m as Confirmed);
      reply?.(paid ? { paid: JSON.stringify(paid.paid satisfies Paid) } : { waiting: true });
    } catch (e) {
      // The watch had it paid by itself, and the answer was lost.
      reply?.(e instanceof Refused && e.reason === 'already-confirmed' ? { done: true } : { refused: sayError(e) });
    }
  });
  /** Confirmed on the watch when nothing could be reached. */
  const queued = useEffectEvent(async (items: Partial<Confirmed>[]) => {
    for (const m of items) if (m.confirm) {
      try {
        const payout = await pay(m as Confirmed);
        if (payout) tell({ kind: 'paid', payout });
      } catch {
        // Refused: its day is over, or the watch had it paid by itself. The row says which.
        const { data } = await supabase.from('quests').select('workout, confirmed_at').eq('id', m.confirm).maybeSingle();
        if (data && !data.confirmed_at) tell({ kind: 'late', workout: data.workout });
      }
    }
  });
  /** The last one counted stands, there or here. */
  const taken = useEffectEvent(({ counts }: Counted) => {
    const there = counts ? (JSON.parse(counts) as Counts) : null;
    if (!today || there?.day !== today.day) return;
    const here = countedAt(today.day);
    for (const q of today.quests) {
      const key = keyOf(q), when = there.when?.[key] ?? 0;
      if (!isDone(q) && when > (here[key] ?? 0)) count(q, Math.min(q.goal, there.at[key]), when);
    }
  });

  useEffect(() => {
    if (!isSupported()) return;
    const off = [
      watchEvents.on('message', (m, reply) => { asked(m as Partial<Confirmed>, reply); }),
      watchEvents.on('user-info', items => { queued(items); }),
      watchEvents.on('application-context', c => { if (c) taken(c); }),
      watchEvents.on('installed', on => { if (on) again(); }),
    ];
    getReceivedApplicationContext<Counted>().then(c => { if (c) taken(c); }, () => {});
    const { data } = supabase.auth.onAuthStateChange(e => { if (e === 'TOKEN_REFRESHED') setTimeout(again, 0); }); // a new pass
    return () => { for (const f of off) f(); data.subscription.unsubscribe(); };
  }, []);
}
