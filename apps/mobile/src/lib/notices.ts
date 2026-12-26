// What the System sends outside the app, and when. docs/concept.md, "Outside the app". Worked out with the rules the
// server uses, so it needs no push server: with nothing done in between, the day it announces is the day that is issued.
import { addDays, startDay } from '@rankborn/rules';
import { isDone } from './day.ts';
import type { ServerQuest, Today } from './supabase';
import { fmt, lower } from './words.ts';

/** The morning notice's hour, from 7 (the quiet hours are 10 PM to 7 AM). */
export type Tell = { on: boolean; hour: number };
export type Notice = { at: Date; title: string; body: string; url: string };

/** How far ahead they are written. After a week without opening the app the System goes quiet. */
const DAYS = 7;
/** Three hours before midnight. */
const EVENING = 21;

const list = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
/** "60 pike push-ups", "15-minute run", "90-second plank". */
const amount = (q: Pick<ServerQuest, 'workout' | 'unit' | 'goal'>) =>
  q.unit === 'reps' ? `${fmt(q.goal)} ${lower(q.workout)}` : `${Number.isInteger(q.goal) && q.goal > 1 ? `${q.goal}-minute` : `${Math.round(q.goal * 60)}-second`} ${lower(q.workout)}`;

export function notices(today: Today, tell: Tell, now: Date): Notice[] {
  if (!tell.on || today.character.resting) return [];
  const out: Notice[] = [];
  for (let n = 0; n < DAYS; n++) {
    const day = addDays(today.day, n), ahead = startDay(today.character, day);
    const open = n === 0 ? today.quests.filter(q => !isDone(q)) : ahead.quests;
    const at = (hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`); // on the phone's own clock
    if (n > 0 && ahead.quests.length)
      out.push({
        at: at(tell.hour), title: ahead.character.exam?.state === 'open' ? `Daily quest issued. Rank ${ahead.character.exam.rank} exam open` : 'Daily quest issued',
        body: `${list(ahead.quests.map(amount))}.`, url: '/today',
      });
    if (open.length)
      out.push({ at: at(EVENING), title: '3 hours left', body: `${open.length === 1 ? '1 quest still open' : `${open.length} quests still open`}: ${list(open.map(q => lower(q.workout)))}.`, url: '/today' });
  }
  return out.filter(x => x.at > now);
}
