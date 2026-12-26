// The quest being done, outside the app: its timer or the rest between two sets on the Lock Screen and in the Dynamic
// Island, and a notification when it ends, for the phone that is locked in a pocket.
import { formatAmount, type Measured } from '@rankborn/rules';
import * as Notifications from 'expo-notifications';
import { questLive } from '../widgets';
import { type Counts, keyOf } from './day';
import { LIVE_ID, readTell } from './outside';
import { read } from './store';
import type { ServerQuest } from './supabase';
import { C, heatColour } from './theme';
import { fmt, nameOf } from './words';

/** What is being counted, as two moments in time. A rest counts down to the next set. */
export type Live = { quest: ServerQuest; from: number; until: number; count: number; rest?: { set: number } };

const ICON: Record<Measured, string> = {
  str: 'figure.strengthtraining.traditional', cor: 'figure.core.training', agi: 'figure.highintensity.intervaltraining', sta: 'figure.run',
};

// The one this app shows. Asked for once, for the one an earlier run left: right after an end, the system still lists it.
let mine = questLive?.getInstances()[0];
const running = read<Counts>('counts')?.since;
let of = running?.key.split(' ')[0]; // the quest it is about: a tap on it opens that one, so another quest needs another
let about = running?.key; // the same, with its workout, for what is shown and for what will ring
let queue: Promise<unknown> = Promise.resolve();
/** Shows it, or with null takes it away. One change at a time, in the order they were asked for. */
export function showLive(live: Live | null): void {
  about = live ? keyOf(live.quest) : undefined;
  queue = queue.then(() => Promise.all([show(live), ring(live)])).catch(() => {});
}
/** It goes with its quest: confirmed on the watch, swapped, its day over or its character gone. */
export function keepLive(open: ServerQuest[]): void { if (about && !open.some(q => keyOf(q) === about)) showLive(null); }

async function show(live: Live | null) {
  if (!questLive) return;
  const was = mine;
  if (!live) { mine = undefined; await was?.end('immediate'); return; }
  const { quest: q, from, until, count, rest } = live, goal = formatAmount(q.goal, q.unit);
  const props = {
    icon: rest ? 'pause.fill' : ICON[q.stat], name: rest ? 'Rest' : nameOf(q.workout),
    line: rest ? `${fmt(count)} of ${goal}` : `of ${goal}`, over: rest ? `Next set of ${rest.set}` : 'The time is in. Confirm it.',
    from, until, down: !!rest, colour: rest ? C.ink2 : heatColour(0.8), back: C.surface, ink: C.ink, ink2: C.ink2,
  };
  if (was && of === q.id) { await was.update(props, new Date(until)); return; }
  await was?.end('immediate');
  mine = undefined;
  mine = questLive.start(props, `rankborn://quest/${q.id}`, new Date(until)); // throws when the person turned Live Activities off
  of = q.id;
}

/** The quest on the screen. What ends there is seen and felt, so the phone says nothing over it. */
let watched: string | null = null;
export const watch = (id: string | null): void => { watched = id; };
// With the app open the day is in front of the person: only a timer left running on another screen is worth a banner.
Notifications.setNotificationHandler({
  handleNotification: async ({ request: { identifier, content } }) => {
    const say = identifier === LIVE_ID && content.data?.url !== `/quest/${watched}`;
    return { shouldShowBanner: say, shouldShowList: say, shouldPlaySound: say, shouldSetBadge: false };
  },
});

async function ring(live: Live | null) {
  await Notifications.cancelScheduledNotificationAsync(LIVE_ID);
  if (!live || live.until <= Date.now() || !readTell().on || !(await Notifications.getPermissionsAsync()).granted) return;
  const { quest: q, rest } = live, name = nameOf(q.workout);
  await Notifications.scheduleNotificationAsync({
    identifier: LIVE_ID,
    content: { title: rest ? `Next set of ${rest.set}` : `${formatAmount(q.goal, q.unit)} in`, body: rest ? `The rest is over. ${name}.` : `${name}: hold to confirm it.`, sound: 'default', data: { url: `/quest/${q.id}` } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: live.until, channelId: 'timers' },
  });
}

// What an app closed in the middle of a rest left on the Lock Screen goes when it opens. A timer that runs stays.
if (!running) showLive(null);
