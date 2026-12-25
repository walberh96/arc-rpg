// A day as a widget shows it, worked out here so the widget only lays it out. Seven days are written ahead, as the
// notices are: at midnight the widget turns to the next day's quests by itself, without the app or a server.
import { addDays, formatAmount, type Quest, startDay } from '@arc-rpg/rules';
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
  over: 'Arc RPG', title: 'Open the app', detail: 'Your daily quest shows here', list: [], url: 'arcrpg://',
};
const DAYS = 7;

const amount = (q: Quest): string =>
  q.unit === 'reps' && q.progress && !isDone(q) ? `${fmt(q.progress)} of ${formatAmount(q.goal, q.unit)}` : formatAmount(q.goal, q.unit);

function glance(t: Pick<Today, 'day' | 'character'>, quests: (Quest & { id?: string; waiting?: boolean })[]): Glance {
  const { streak, resting } = t.character, heat = heatOf(quests), next = nextQuest(quests), hot = quests.length > 0 && !next;
  const run = streak ? `${streak}-day streak` : 'No streak yet';
  const [over, title, detail] = resting ? ['Full rest', 'No quests', streak ? `${run} holds` : 'Until you are back']
    : next ? ['Next', nameOf(next.workout), amount(next)]
      : hot ? ['Day cleared', run, `${plural(quests.length, 'quest')} done`]
        : ['Rest day', 'No quests', run];
  return {
    heat, colour: heatColour(heat),
    face: hot ? HOT_STOPS : [C.surface, mix(C.surface, heatColour(heat), heat ? 0.2 + 0.35 * heat : 0.1)],
    ink: hot ? C.ember : C.ink, ink2: hot ? C.ember : C.ink2,
    count: quests.length ? `${quests.filter(isDone).length}/${quests.length}` : '',
    over, title, detail,
    list: quests.map(q => ({ name: nameOf(q.workout), amount: amount(q), done: isDone(q) })),
    url: next?.id ? `arcrpg://quest/${next.id}` : 'arcrpg://today',
  };
}

/** What the widget shows from now on: today as it is, then each day as the server would issue it with nothing done in between. */
export function glances(today: Today | null, now: Date): { date: Date; props: Glance }[] {
  if (!today) return [{ date: now, props: NO_GLANCE }];
  return Array.from({ length: DAYS }, (_, n) => {
    if (n === 0) return { date: now, props: glance(today, today.quests) };
    const day = addDays(today.day, n), { character, quests } = startDay(today.character, day);
    return { date: new Date(`${day}T00:00:00`), props: glance({ day, character }, quests) };
  }).filter((x, n) => n === 0 || x.date > now);
}
