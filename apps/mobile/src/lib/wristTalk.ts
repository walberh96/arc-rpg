// The watch: it is told each time the day changes, and it answers with what it counted and what was confirmed on it. A
// message from the watch runs this with the phone in a pocket: an iPhone opens the app behind, and Android runs only this.
import type { Paid } from '@rankborn/rules';
import { countedAt } from './counts';
import { type Counts, isDone, keyOf } from './day';
import type { News, Payout } from './game';
import { read } from './store';
import { API_KEY, API_URL, askAfresh, Refused, sayError, type ServerQuest, signedIn, supabase, type Today } from './supabase';
import { wristOf } from './wrist';
import { type Answer, type Ask, type Left, listen, show } from './wristLink';

/** The day for the watch, with the person's pass to the server: the access token, never the one that renews it, because
 *  a session renewed on two devices ends on both. Empty when nobody is signed in here. */
async function packed(today: Today | null): Promise<string> {
  if (!today) return '';
  const pass = await signedIn().catch(() => null); // without signal it may not be renewed: the day goes, and the pass when there is one
  return JSON.stringify({ ...wristOf(today, read<number>('rest') ?? 45, countedAt(today.day)), api: { url: API_URL, key: API_KEY, token: pass?.access_token ?? '', until: pass?.expires_at ?? 0 } });
}

let sent: string | null = null;
export async function tellWrist(today: Today | null): Promise<void> {
  const wrist = await packed(today);
  if (wrist === sent) return;
  sent = wrist;
  try { await show({ wrist, at: Date.now() }); } catch { sent = null; } // no watch, or no app on it yet
}

type Game = {
  today: () => Today | null; load: () => Promise<unknown>;
  confirm: (q: ServerQuest, progress: number) => Promise<Payout | null>;
  count: (q: ServerQuest, n: number, when: number) => void;
  /** Something came of it while nobody looked. */
  tell: (news: News) => void;
};

/** What this phone does for its watch, from now on. */
export function talkToWrist({ today, load, confirm, count, tell }: Game): void {
  const pay = async ({ confirm: id, progress }: Left): Promise<Payout | null> => {
    const q = today()?.quests.find(x => x.id === id);
    if (!q) throw new Refused(409, 'day-closed');
    return await confirm(q, progress);
  };
  const asked = async (m: Ask): Promise<Answer> => {
    if (!m.confirm) { askAfresh(); await load(); return { wrist: await packed(today()), at: Date.now() }; }
    try {
      const paid = await pay(m as Left);
      return paid ? { paid: JSON.stringify(paid.paid satisfies Paid) } : { waiting: true };
    } catch (e) {
      // The watch had it paid by itself, and the answer was lost.
      return e instanceof Refused && e.reason === 'already-confirmed' ? { done: true } : { refused: sayError(e) };
    }
  };
  /** Confirmed on the watch when nothing could be reached. */
  const left = async (items: Left[]): Promise<void> => {
    for (const m of items) {
      try {
        const payout = await pay(m);
        if (payout) tell({ kind: 'paid', payout });
      } catch {
        // Refused: its day is over, or the watch had it paid by itself. The row says which.
        const { data } = await supabase.from('quests').select('workout, confirmed_at').eq('id', m.confirm).maybeSingle();
        if (data && !data.confirmed_at) tell({ kind: 'late', workout: data.workout });
      }
    }
  };
  /** The last one counted stands, there or here. */
  const counted = (counts: string): void => {
    const there = JSON.parse(counts) as Counts, now = today();
    if (there.day !== now?.day) return;
    const here = countedAt(now.day);
    for (const q of now.quests) {
      const key = keyOf(q), when = there.when?.[key] ?? 0;
      if (!isDone(q) && when > (here[key] ?? 0)) count(q, Math.min(q.goal, there.at[key]), when);
    }
  };
  if (!listen({ asked, left, counted, installed: () => { tellWrist(today()); } })) return;
  supabase.auth.onAuthStateChange(e => { if (e === 'TOKEN_REFRESHED') setTimeout(() => tellWrist(today()), 0); }); // a new pass
}
