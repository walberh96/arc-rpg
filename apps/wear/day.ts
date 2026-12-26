// A day as the phone sends it, made by the phone's own code. The tests on both sides read the same one: after a change in
// apps/mobile/src/lib/wrist.ts, `node apps/wear/day.ts 2026-12-14 > apps/wear/src/test/resources/wrist.json`.
// `pnpm wear:day` puts today's on a watch that has a build for developing and no phone beside it, as the emulator is.
import { createCharacter, startDay } from '../../packages/rules/src/index.ts';
import { localDay } from '../mobile/src/lib/day.ts';
import type { Today } from '../mobile/src/lib/supabase.ts';
import { wristOf } from '../mobile/src/lib/wrist.ts';

/** The first quest is done and the second begun. */
export function sample(day: string) {
  const made = { ...createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 }, restDays: [6] }, day), trained: 9, level: 14, xp: 300, streak: 12, lastCleared: day };
  const { character, quests } = startDay(made, day);
  const today: Today = {
    day, name: 'Kestrel', units: 'metric', heightCm: null, weightKg: null, rest: !quests.length, character: { ...character, streak: 12 },
    quests: quests.map((q, i) => ({ ...q, id: `q${i}`, swappedFrom: null, confirmed: i === 0, progress: i === 0 ? q.goal : i === 1 ? Math.round(q.goal / 3) : 0 })),
  };
  return { ...wristOf(today, 45, { [`q1 ${quests[1]?.workout}`]: 1000 }), api: { url: 'http://127.0.0.1:55321', key: '', token: '', until: 0 } };
}
if (import.meta.main) console.log(JSON.stringify(sample(process.argv[2] ?? localDay()), null, process.argv[2] ? 2 : 0));
