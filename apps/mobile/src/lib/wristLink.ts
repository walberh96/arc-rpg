// The way between this phone and an Apple Watch. wristLink.android.ts is the one to a Wear OS watch, a Galaxy Watch among them.
import { getIsComplicationEnabled, getReceivedApplicationContext, isSupported, transferCurrentComplicationUserInfo, updateApplicationContext, watchEvents } from 'react-native-watch-connectivity';

/** One quest confirmed on the watch. */
export type Left = { confirm: string; progress: number };
/** What the watch asks: to confirm one, or with nothing the day. */
export type Ask = Partial<Left>;
export type Answer = Record<string, unknown>;
export type Ways = {
  asked: (m: Ask) => Promise<Answer>;
  /** Confirmed there without signal, and sent when the phone came near. */
  left: (items: Left[]) => Promise<void>;
  /** The watch's counts, as it keeps them. */
  counted: (json: string) => void;
  /** The app was put on the watch. */
  installed: () => void;
};

/** Leaves the day where the watch finds it, and wakes its face. They travel by two ways, and the older may arrive last. */
export async function show(message: { wrist: string; at: number }): Promise<void> {
  if (!isSupported()) return;
  await updateApplicationContext(message);
  // The face is redrawn at once; without this the watch reads the context when it next opens the app.
  if (await getIsComplicationEnabled()) transferCurrentComplicationUserInfo(message);
}

/** False where there is no such thing as a watch: an iPad, a browser. */
export function listen({ asked, left, counted, installed }: Ways): boolean {
  if (!isSupported()) return false;
  const take = (c: { counts?: string } | null) => { if (c?.counts) counted(c.counts); };
  watchEvents.on('message', (m, reply) => { asked(m as Ask).then(answer => reply?.(answer)); });
  watchEvents.on('user-info', items => { left((items as Ask[]).filter((m): m is Left => !!m.confirm)); });
  watchEvents.on('application-context', c => take(c as { counts?: string } | null));
  watchEvents.on('installed', on => { if (on) installed(); });
  getReceivedApplicationContext<{ counts?: string }>().then(take, () => {});
  return true;
}
