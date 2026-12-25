// What leaves the app each time the day changes: the notices, the widgets and the watch.
import * as Notifications from 'expo-notifications';
import { type Href, router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { showDays } from '../widgets';
import { glances } from './glance';
import { notices, type Tell } from './notices';
import { read, write } from './store';
import type { Today } from './supabase';

/** The end of a timer or a rest, which live.ts schedules: it is not one of the day's, so writing those again leaves it alone. */
export const LIVE_ID = 'live';

export const readTell = (): Tell => read<Tell>('tell') ?? { on: true, hour: 7 };

/** An hour of the day where the person is by then: an iPhone moves it with them. Android rings at the moment it was here,
 *  until the app is opened there. */
const trigger = (at: Date): Notifications.SchedulableNotificationTriggerInput => (Platform.OS === 'ios'
  ? { type: Notifications.SchedulableTriggerInputTypes.CALENDAR, year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate(), hour: at.getHours(), minute: at.getMinutes() }
  : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'quests' });

let queue: Promise<unknown> = Promise.resolve();
let last = '';
/** Writes the notices of the next days again, from the character as it is now. They are all local: no push server. */
function schedule(today: Today | null) {
  const list = today ? notices(today, readTell(), new Date()) : [];
  const now = JSON.stringify(list);
  if (now === last) return;
  last = now;
  queue = queue.then(async () => {
    for (const n of await Notifications.getAllScheduledNotificationsAsync())
      if (n.identifier !== LIVE_ID) await Notifications.cancelScheduledNotificationAsync(n.identifier);
    if (!(await Notifications.getPermissionsAsync()).granted) { last = ''; return; }
    for (const { at, title, body, url } of list)
      await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger: trigger(at) });
  }).catch(() => { last = ''; });
}

/** Keeps the choice, asks the phone for permission if it has to, and says whether notices will arrive. */
export async function setTell(tell: Tell, today: Today | null): Promise<boolean> {
  write('tell', tell);
  let granted = false;
  if (tell.on) {
    if (Platform.OS === 'android') { // two kinds, so Android's settings can silence one and keep the other
      await Notifications.setNotificationChannelAsync('quests', { name: 'The day\'s quests', importance: Notifications.AndroidImportance.DEFAULT });
      await Notifications.setNotificationChannelAsync('timers', { name: 'Timers and rests', importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 250, 150, 250] });
    }
    granted = (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
  }
  schedule(today);
  return granted;
}
/** Whether they arrive on time. Android holds one back to save battery, by half a minute for the end of a rest and by up
 *  to an hour for the evening one, unless the person allows exact alarms: with `ask`, its settings open for that. */
export async function onTime(ask = false): Promise<boolean> {
  const { granted } = ask ? await Notifications.requestExactAlarmPermissionsAsync() : await Notifications.getExactAlarmPermissionsAsync();
  if (ask && granted) last = ''; // those already written are still the late kind
  return granted;
}
export const canTell = async (): Promise<boolean> => (await Notifications.getPermissionsAsync()).granted;

/** A tap on a notice opens what it is about, once the app can show it. */
export function useNoticeTaps(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (!ready || typeof url !== 'string') return;
    router.navigate(url as Href);
    Notifications.clearLastNotificationResponse();
  }, [ready, response]);
}

export function tellOutside(today: Today | null): void {
  schedule(today);
  showDays?.(glances(today, new Date()));
}
