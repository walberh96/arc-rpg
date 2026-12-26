// A day as a widget shows it, worked out here so the widget only lays it out. Seven days are written ahead, as the
// notices are: at midnight the widget turns to the next day's quests by itself, without the app or a server.
import { addDays, formatAmount, type Quest, startDay } from '@rankborn/rules';
import { heatOf, isDone, nextQuest } from './day.ts';
import type { Today } from './supabase';
import { C, HOT_STOPS, heatColour, mix } from './theme.ts';
import { fmt, nameOf, plural } from './words.ts';

export type Glance = {
  /** The day's effort, 0 to 1, and its colour on the ramp. */
  heat: number; colour: string;
  /** The face behind it, top to bottom, and the two inks that read on it. */
  face: string[]; ink: string; ink2: string;
  /** "2/4", or nothing on a day without quests. */
  count: string;
  over: string; title: string; detail: string;
  list: { name: string; amount: string; done: boolean }[];
  url: string;
};
/** Before there is a character on this phone. */
export const NO_GLANCE: Glance = {
  heat: 0, colour: C.t1, face: [C.surface, C.surface], ink: C.ink, ink2: C.ink2, count: '',
  over: 'Rankborn', title: 'Open the app', detail: 'Your daily quest shows here', list: [], url: 'rankborn://',
};
const DAYS = 7;

const amount = (q: Quest): string =>
  q.unit === 'reps' && q.progress && !isDone(q) ? `${fmt(q.progress)} of ${formatAmount(q.goal, q.unit)}` : formatAmount(q.goal, q.unit);

/** One day, in words: what is next, or why nothing is. */
export function glance({ character: { streak, resting }, quests }: Ahead): Glance {
  const heat = heatOf(quests), next = nextQuest(quests), hot = quests.length > 0 && !next;
  const run = streak ? `${streak}-day streak` : 'No streak yet';
  const [over, title, detail] = resting ? ['Full rest', 'No quests', streak ? `${run} holds` : 'Until you are back']
    : next ? ['Next', nameOf(next.workout), amount(next)]
      : hot ? ['Day cleared', run, `${plural(quests.length, 'quest')} done`]
        : ['Rest day', 'No quests', run];
  return {
    heat, colour: heatColour(heat),
    face: hot ? HOT_STOPS : [C.surface, mix(C.surface, heatColour(heat), 0.1 + 0.16 * heat)], // any warmer and ink2 is hard to read on it
    ink: hot ? C.ember : C.ink, ink2: hot ? C.ember : C.ink2,
    count: quests.length ? `${quests.filter(isDone).length}/${quests.length}` : '',
    over, title, detail,
    list: quests.map(q => ({ name: nameOf(q.workout), amount: amount(q), done: isDone(q) })),
    url: next?.id ? `rankborn://quest/${next.id}` : 'rankborn://today',
  };
}

type Ahead = { day: string; character: Today['character']; quests: (Quest & { id?: string; waiting?: boolean; swappedFrom?: string | null })[] };
/** Today as it is, then each day as the server would issue it with nothing done in between. */
export const daysAhead = (today: Today): Ahead[] =>
  Array.from({ length: DAYS }, (_, n) => { const day = addDays(today.day, n); return n ? { day, ...startDay(today.character, day) } : today; });

/** What the widget shows from now on: the day it is, which may be days after the last one the server answered with, and
 *  after the last one written, the way in. */
export function glances(today: Today | null, now: Date): { date: Date; props: Glance }[] {
  const from = (day: string, props: Glance) => ({ date: new Date(`${day}T00:00:00`), props });
  const all = today ? [...daysAhead(today).map(d => from(d.day, glance(d))), from(addDays(today.day, DAYS), NO_GLANCE)] : [{ date: now, props: NO_GLANCE }];
  return all.slice(Math.max(0, all.findLastIndex(x => x.date <= now))).map((x, n) => (n ? x : { ...x, date: now }));
}
