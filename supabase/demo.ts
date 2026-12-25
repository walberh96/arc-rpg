// Makes a character that has trained for some weeks, to look at the app with a life in it. Local server only.
//   pnpm demo [days]     then, in the app, "I already have one": demo@example.test, and the code from http://127.0.0.1:55324
// It plays the same rules the server runs, day by day, with the same luck every time. Running it again starts it over.

import { execFileSync } from 'node:child_process';
import postgres from 'npm:postgres@3.4.11';
import * as rules from '../packages/rules/src/index.ts';

const EMAIL = 'demo@example.test', DAYS = Number(Deno.args[0] ?? 40);
const env = Object.fromEntries(
  execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n').map(line => line.match(/^([A-Z0-9_]+)="?(.*?)"?$/)).filter(m => m !== null).map(m => [m[1], m[2]]),
);
if (!/^postgresql:\/\/[^@]+@127\.0\.0\.1:/.test(env.DB_URL ?? '')) throw new Error('the local Supabase is not up: pnpm db:start');
const admin = (path: string, method: string, body?: unknown) => fetch(`${env.API_URL}/auth/v1/admin/users${path}`, {
  method, headers: { apikey: env.SERVICE_ROLE_KEY, authorization: `Bearer ${env.SERVICE_ROLE_KEY}`, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
}).then(r => r.json());

let seed = 7;
const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

const sql = postgres(env.DB_URL);
const [old] = await sql`select id from auth.users where email = ${EMAIL}`;
if (old) await admin(`/${old.id}`, 'DELETE');
const { id: user } = await admin('', 'POST', { email: EMAIL, email_confirm: true });

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date()), first = rules.addDays(today, -DAYS);
let c = rules.createCharacter({ test: { str: 27, cor: 31, agi: 27, sta: 9, res: 4 }, gear: ['dumbbells', 'rope'], restDays: [6] }, first);

const events: { at: Date; kind: string; data: unknown }[] = [], quests: Record<string, unknown>[] = [], weights: Record<string, unknown>[] = [];
const at = (day: string, hour: number) => new Date(`${day}T${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}:00`);
events.push({ at: at(first, 6.9), kind: 'character-created', data: { stats: c.stats, tests: c.tests } });

for (let n = 0; n < DAYS; n++) {
  const day = rules.addDays(first, n), start = rules.startDay(c, day), left = DAYS - n;
  if (start.streakLost) events.push({ at: at(day, 7), kind: 'streak-lost', data: { streak: start.streakLost } });
  if (start.character.exam?.state === 'open' && c.exam?.state !== 'open') events.push({ at: at(day, 7), kind: 'exam-opened', data: { rank: start.character.exam.rank } });
  c = start.character;
  if (n % 3 === 0) weights.push({ user_id: user, day, kg: Math.round((84.4 - n * 0.075 + (luck() - 0.5) * 0.9) * 10) / 10, source: n % 2 ? 'app' : 'health' });
  let issued = start.quests;
  if (!issued.length) continue;
  events.push({ at: at(day, 7), kind: 'day-issued', data: { day, quests: issued.map(q => ({ workout: q.workout, goal: q.goal, unit: q.unit })) } });

  // Now and then a day goes by, or stays half done; the last weeks are the good ones.
  const does = left <= 24 ? 4 : luck() < 0.09 ? 0 : luck() < 0.1 ? 2 : 4;
  let hour = 7.2 + luck() * 3;
  const from: Record<string, string> = {};
  if (n === DAYS - 6) {
    const q = issued[2], other = rules.swapQuest(c, q, rules.swapReasons(q.workout)[0], day);
    if (other) { issued = issued.map(x => (x === q ? other : x)); from[q.stat] = q.workout; events.push({ at: at(day, hour), kind: 'quest-swapped', data: { from: q.workout, to: other.workout, reason: rules.swapReasons(q.workout)[0] } }); }
  }
  for (const stat of rules.QUEST_STATS.slice(0, does)) {
    const paid = rules.confirmQuest(c, issued.map(q => ({ ...q, progress: q.goal })), stat, day);
    if (!paid.ok) throw new Error(paid.reason);
    const q = issued.find(x => x.stat === stat)!;
    hour += 0.2 + luck() * 0.4;
    events.push({ at: at(day, hour), kind: 'quest-confirmed', data: { quest: q.workout, goal: q.goal, unit: q.unit, paid: paid.paid } });
    issued = issued.map(x => (x.stat === stat ? { ...x, progress: x.goal, confirmed: true } : x));
    const was = c.exam?.state;
    c = paid.character;
    if (c.exam?.state === 'open' && was !== 'open') events.push({ at: at(day, hour), kind: 'exam-opened', data: { rank: c.exam.rank } });
  }
  for (const q of issued)
    quests.push({ user_id: user, day, stat: q.stat, workout: q.workout, unit: q.unit, goal: q.goal, progress: q.progress, confirmed_at: q.confirmed ? at(day, hour) : null, swapped_from: from[q.stat] ?? null, cut: q.cut });
  // Points are placed as they come, but for the last ones; and every ten days a stat is measured again.
  while (c.points > 0 && left > 3) { const stat = (['str', 'sta', 'cor', 'agi', 'res'] as const)[Math.floor(luck() * 5)]; c = rules.placePoint(c, stat); events.push({ at: at(day, hour + 0.1), kind: 'point-placed', data: { stat } }); }
  if (n % 10 === 9) {
    const stat = rules.QUEST_STATS[Math.floor(n / 10) % 4], did = Math.round(rules.fromScale(stat, c.stats[stat] + c.progress[stat]) * 1.12), before = c.stats[stat];
    c = rules.retest(c, stat, did, day);
    events.push({ at: at(day, hour + 0.3), kind: 'retested', data: { stat, measured: did, before, after: c.stats[stat] } });
  }
}

await sql.begin(async tx => {
  await tx`insert into public.characters (user_id, name, units, timezone, height_cm, weight_kg, state) values (${user}, 'Kestrel', 'imperial', ${timezone}, 178, ${weights.at(-1)!.kg as number}, ${tx.json(c as never)})`;
  await tx`insert into public.quests ${tx(quests)}`;
  await tx`insert into public.weights ${tx(weights)}`;
  for (const e of events) await tx`insert into public.events (user_id, at, kind, data) values (${user}, ${e.at}, ${e.kind}, ${tx.json(e.data as never)})`;
});
await sql.end();
console.log(`Kestrel: level ${c.level}, rank ${c.rank}, ${c.streak}-day streak after ${DAYS} days. Sign in with ${EMAIL}; its code arrives at http://127.0.0.1:55324`);
