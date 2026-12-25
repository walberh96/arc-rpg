// What the hand feels: one place, so the same thing always feels the same.
import * as Haptics from 'expo-haptics';

const { impactAsync, notificationAsync, selectionAsync, ImpactFeedbackStyle: Hit, NotificationFeedbackType: Note } = Haptics;
const quietly = (p: Promise<void>) => { p.catch(() => {}); }; // a device without haptics feels nothing

export const feel = {
  pick: () => quietly(selectionAsync()),
  tap: () => quietly(impactAsync(Hit.Light)),
  set: () => quietly(impactAsync(Hit.Medium)),
  /** While a button is held: it grows. n counts up from 0. */
  hold: (n: number) => quietly(impactAsync(n < 3 ? Hit.Soft : n < 6 ? Hit.Medium : Hit.Heavy)),
  done: () => quietly(notificationAsync(Note.Success)),
  stop: () => quietly(notificationAsync(Note.Warning)),
};
