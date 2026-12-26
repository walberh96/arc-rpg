// The way between this phone and a Wear OS watch, over Google's Data Layer: modules/wear-link is the phone's end of it and
// apps/wear the watch's. What is left there is kept until the other side has it, with either app closed.
import { type NativeModule, requireNativeModule } from 'expo';
import type { Ask, Left, Ways } from './wristLink';

export type { Answer, Ask, Left, Ways } from './wristLink';

declare class WearLink extends NativeModule<{ counts: (e: { json: string }) => void }> {
  show(json: string): Promise<void>;
  /** What the watch left: its counts, and each quest it confirmed without signal. */
  kept(path: '/counts' | '/left'): Promise<string[]>;
  /** One of those was dealt with. */
  drop(path: string): Promise<void>;
  answer(id: string, json: string): void;
}
const link = requireNativeModule<WearLink>('WearLink');

let ways: Ways | null = null;
export const show = (message: { wrist: string; at: number }): Promise<void> => link.show(JSON.stringify(message));

async function take(json: string): Promise<void> {
  const m = JSON.parse(json) as Left;
  await ways?.left([m]);
  await link.drop(`/left/${m.confirm}`);
}
export function listen(all: Ways): boolean {
  ways = all;
  link.addListener('counts', e => all.counted(e.json));
  // A phone without Google's services has no watch either.
  link.kept('/counts').then(kept => kept.forEach(all.counted), () => {});
  link.kept('/left').then(async kept => { for (const json of kept) await take(json); }).catch(() => {});
  return true;
}
/** What the watch sent with this app closed or open (wristTask.android.ts). `id`: it waits for an answer. */
export async function sent({ id, json }: { id?: string; json: string }): Promise<void> {
  if (!id) await take(json);
  else link.answer(id, JSON.stringify(await ways!.asked(JSON.parse(json) as Ask)));
}
