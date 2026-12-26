// The server's end-to-end check, against the local Supabase: pnpm test:server (the stack must be up).
// It makes two people, plays one confirmation through and tries what must be refused, then removes them.
// The local keys are read from `supabase status` as it runs; none is written down.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { getWorkout, swapReasons, weekday } from '../packages/rules/src/index.ts';

const env = Object.fromEntries(
  execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n').map(line => line.match(/^([A-Z0-9_]+)="?(.*?)"?$/)).filter(m => m !== null).map(m => [m[1], m[2]]),
);
const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = env;
assert.ok(API_URL && PUBLISHABLE_KEY && SECRET_KEY, 'the local Supabase is not up: pnpm db:start');

type Person = { id: string; token: string };
const people: Person[] = [];

async function call(path: string, init: { method?: string; token: string; body?: unknown; prefer?: string }) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? 'POST',
    headers: { apikey: init.token === SECRET_KEY ? SECRET_KEY : PUBLISHABLE_KEY, authorization: `Bearer ${init.token}`, 'content-type': 'application/json', ...(init.prefer ? { prefer: init.prefer } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function person(): Promise<Person> {
  const email = `check-${crypto.randomUUID()}@example.test`, password = crypto.randomUUID();
  const made = await call('/auth/v1/admin/users', { token: SECRET_KEY, body: { email, password, email_confirm: true } });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const signed = await call('/auth/v1/token?grant_type=password', { token: PUBLISHABLE_KEY, body: { email, password } });
  assert.equal(signed.status, 200, JSON.stringify(signed.body));
  const p = { id: made.body.id, token: signed.body.access_token };
  people.push(p);
  return p;
}

// A rest day that is not today, so the day has quests whenever this runs.
const today = new Date().toISOString().slice(0, 10);
const character = { name: 'Kestrel', units: 'metric', timezone: 'UTC', weightKg: 80.9, restDays: [(weekday(today) + 3) % 7], test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 } };
const state = async (p: Person) => (await call(`/rest/v1/characters?select=state,units`, { method: 'GET', token: p.token })).body;

let a: Person, b: Person;
before(async () => { a = await person(); b = await person(); });
after(async () => {
  for (const p of people) await call(`/auth/v1/admin/users/${p.id}`, { method: 'DELETE', token: SECRET_KEY });
});

test('nobody is served without signing in', async () => {
  const res = await call('/functions/v1/today', { token: PUBLISHABLE_KEY });
  assert.equal(res.status, 401);
});

test('a character is made from the test, once, and its first day is issued', async () => {
  const none = await call('/functions/v1/today', { token: a.token });
  assert.deepEqual([none.status, none.body.error], [404, 'no-character']);

  const made = await call('/functions/v1/create-character', { token: a.token, body: character });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.equal(made.body.day, today);
  assert.deepEqual(made.body.character.stats, { str: 6, cor: 5, agi: 4, sta: 4, res: 7 });
  assert.deepEqual(made.body.quests.map((q: { stat: string }) => q.stat), ['str', 'cor', 'agi', 'sta']);
  // Stamina 4 is 15 minutes, and the first day eases in to 9 of them before the workout's scale, never under 10.
  assert.equal(made.body.quests[3].goal, Math.max(10, Math.round(9 * getWorkout(made.body.quests[3].workout)!.scale)));

  const again = await call('/functions/v1/create-character', { token: a.token, body: character });
  assert.deepEqual([again.status, again.body.error], [409, 'character-exists']);
  const bad = await call('/functions/v1/create-character', { token: b.token, body: { ...character, restDays: [] } });
  assert.deepEqual([bad.status, bad.body.error], [422, 'bad-rest-days']);
});

test('today returns the same quests, and each person reads only their own rows', async () => {
  const first = await call('/functions/v1/today', { token: a.token });
  const second = await call('/functions/v1/today', { token: a.token });
  assert.equal(first.status, 200);
  assert.equal(first.body.name, 'Kestrel');   // the app's Today shows it
  assert.deepEqual(second.body.quests, first.body.quests);
  assert.equal((await state(a)).length, 1);
  assert.deepEqual(await state(b), []);
  const others = await call('/rest/v1/quests?select=id', { method: 'GET', token: b.token });
  assert.deepEqual(others.body, []);
});

// Each confirmation says how far it got: a plank or a wall sit is timed, and on some days it is the day's quest.
test('a confirmed quest pays its XP once', async () => {
  const { quests } = (await call('/functions/v1/today', { token: a.token })).body;
  const paid = await call('/functions/v1/confirm-quest', { token: a.token, body: { questId: quests[0].id, progress: quests[0].goal } });
  assert.equal(paid.status, 200, JSON.stringify(paid.body));
  assert.equal(paid.body.paid.xp, 100);
  assert.equal(paid.body.character.xp, 100);
  assert.equal(paid.body.quests[0].confirmed, true);
  assert.equal((await state(a))[0].state.xp, 100);

  const twice = await call('/functions/v1/confirm-quest', { token: a.token, body: { questId: quests[0].id, progress: quests[0].goal } });
  assert.deepEqual([twice.status, twice.body.error], [409, 'already-confirmed']);
  assert.equal((await state(a))[0].state.xp, 100, 'the second confirmation paid nothing');
});

test('two confirmations at the same moment pay once', async () => {
  const { quests } = (await call('/functions/v1/today', { token: a.token })).body;
  const both = await Promise.all([1, 2].map(() => call('/functions/v1/confirm-quest', { token: a.token, body: { questId: quests[1].id, progress: quests[1].goal } })));
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409]);
  assert.equal((await state(a))[0].state.xp, 200);
});

test('a timed quest under its goal is refused; counting is the one thing a client may write', async () => {
  const { quests } = (await call('/functions/v1/today', { token: a.token })).body;
  const run = quests[3];
  const early = await call('/functions/v1/confirm-quest', { token: a.token, body: { questId: run.id, progress: run.goal - 1 } });
  assert.deepEqual([early.status, early.body.error], [422, 'under-goal']);

  const counted = await call(`/rest/v1/quests?id=eq.${run.id}`, { method: 'PATCH', token: a.token, body: { progress: run.goal }, prefer: 'return=representation' });
  assert.equal(counted.status, 200, JSON.stringify(counted.body));
  assert.equal(counted.body[0].progress, run.goal);
  const done = await call('/functions/v1/confirm-quest', { token: a.token, body: { questId: run.id } });
  assert.equal(done.status, 200, JSON.stringify(done.body));

  // Once it is confirmed, its progress no longer changes.
  const late = await call(`/rest/v1/quests?id=eq.${run.id}`, { method: 'PATCH', token: a.token, body: { progress: 1 }, prefer: 'return=representation' });
  assert.deepEqual(late.body, []);
});

test('a client cannot pay itself, confirm for itself, or touch another person', async () => {
  const xp = await call(`/rest/v1/characters?user_id=eq.${a.id}`, { method: 'PATCH', token: a.token, body: { state: { level: 99, xp: 0 } } });
  assert.equal(xp.status, 403, JSON.stringify(xp.body));
  const { quests } = (await call('/functions/v1/today', { token: a.token })).body;
  const open = quests.find((q: { confirmed: boolean }) => !q.confirmed);
  const self = await call(`/rest/v1/quests?id=eq.${open.id}`, { method: 'PATCH', token: a.token, body: { confirmed_at: new Date().toISOString() } });
  assert.equal(self.status, 403, JSON.stringify(self.body));
  const log = await call('/rest/v1/events', { token: a.token, body: { user_id: a.id, kind: 'quest-confirmed' } });
  assert.equal(log.status, 403, JSON.stringify(log.body));

  await call('/functions/v1/create-character', { token: b.token, body: { ...character, name: 'Other' } });
  const theirs = await call('/functions/v1/confirm-quest', { token: b.token, body: { questId: open.id } });
  assert.deepEqual([theirs.status, theirs.body.error], [404, 'no-quest']);
  const count = await call(`/rest/v1/quests?id=eq.${open.id}`, { method: 'PATCH', token: b.token, body: { progress: 5 }, prefer: 'return=representation' });
  assert.deepEqual(count.body, []);
  assert.equal((await state(a))[0].state.level, 1);
});

test('the fourth confirmation clears the day, and the System log holds what was paid', async () => {
  const { quests } = (await call('/functions/v1/today', { token: a.token })).body;
  const last = quests.find((q: { confirmed: boolean }) => !q.confirmed);
  const cleared = await call('/functions/v1/confirm-quest', { token: a.token, body: { questId: last.id, progress: last.goal } });
  assert.equal(cleared.status, 200, JSON.stringify(cleared.body));
  assert.equal(cleared.body.paid.day.streak, 1);
  assert.equal(cleared.body.paid.xp, 300);
  assert.deepEqual(cleared.body.paid.levels, [2]); // 600 XP in the day: level 1 takes 500
  const now = (await state(a))[0].state;
  assert.deepEqual([now.level, now.xp, now.points, now.streak, now.lastCleared], [2, 100, 3, 1, today]);

  // This character's test already clears the rank D bar, so its exam opens with the first day.
  const events = await call('/rest/v1/events?select=kind&order=id', { method: 'GET', token: a.token });
  assert.deepEqual(events.body.map((e: { kind: string }) => e.kind), ['character-created', 'exam-opened', 'day-issued', ...Array(4).fill('quest-confirmed')]);

  // What the person has done in all adds up by workout, and only for them.
  const mine = await call('/rest/v1/lifetime?select=stat,times,total', { method: 'GET', token: a.token });
  assert.deepEqual(mine.body.map((r: { times: number }) => r.times), [1, 1, 1, 1]);
  assert.deepEqual((await call('/rest/v1/lifetime?select=stat', { method: 'GET', token: b.token })).body, []);
});

test('a missed training day ends the streak when the next day is issued; a rest day issues nothing', async () => {
  // Time cannot be moved, so the past is written as the server would have left it: a streak of 5 whose
  // last cleared day is three days ago, and no quests for today.
  const asServer = (path: string, method: string, body?: unknown) => call(path, { method, token: SECRET_KEY, body });
  const was = (await state(a))[0].state;
  const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  await asServer(`/rest/v1/quests?user_id=eq.${a.id}`, 'DELETE');
  await asServer(`/rest/v1/characters?user_id=eq.${a.id}`, 'PATCH', { state: { ...was, streak: 5, lastCleared: threeDaysAgo } });

  const next = await call('/functions/v1/today', { token: a.token });
  assert.equal(next.status, 200, JSON.stringify(next.body));
  assert.equal(next.body.character.streak, 0);
  assert.equal(next.body.quests.length, 4);
  const lost = await call('/rest/v1/events?select=data&kind=eq.streak-lost', { method: 'GET', token: a.token });
  assert.deepEqual(lost.body, [{ data: { streak: 5 } }]);

  await asServer(`/rest/v1/quests?user_id=eq.${a.id}`, 'DELETE');
  await asServer(`/rest/v1/characters?user_id=eq.${a.id}`, 'PATCH', { state: { ...next.body.character, restDays: [weekday(today)] } });
  const rest = await call('/functions/v1/today', { token: a.token });
  assert.deepEqual([rest.body.rest, rest.body.quests], [true, []]);
});

test('the actions: settings, a stat measured again, a swap, an exam taken and passed, and a point placed', async () => {
  const c = await person();
  const act = (body: object) => call('/functions/v1/act', { token: c.token, body });
  assert.equal((await call('/functions/v1/create-character', { token: c.token, body: character })).status, 200);
  assert.deepEqual((await act({ action: 'place-point', stat: 'str' })).body, { error: 'no-points' });
  assert.deepEqual((await act({ action: 'fly' })).body, { error: 'bad-action' });

  const set = await act({ action: 'settings', name: 'Wren', units: 'imperial', heightCm: 178, gear: ['bike'], limits: ['run'] });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.deepEqual([set.body.name, set.body.units, set.body.heightCm, set.body.character.limits, set.body.character.gear], ['Wren', 'imperial', 178, ['run'], ['bike']]);
  assert.deepEqual((await act({ action: 'settings', name: ' ' })).body, { error: 'bad-name' });

  const re = await act({ action: 'retest', stat: 'agi', measured: 40 }); // 40 squats a minute is Agility 5
  assert.equal(re.body.character.stats.agi, 5);
  assert.equal((await act({ action: 'retest', stat: 'agi', measured: 10 })).body.character.stats.agi, 5, 'never lowered');

  const sta = re.body.quests.find((q: { stat: string }) => q.stat === 'sta');
  assert.deepEqual((await act({ action: 'swap', questId: sta.id, reason: 'gear' })).body, { error: 'no-swap' });
  const swapped = await act({ action: 'swap', questId: sta.id, reason: 'stand' });
  const now = swapped.body.quests.find((q: { id: string }) => q.id === sta.id);
  assert.deepEqual([now.swappedFrom, now.progress], [sta.workout, 0]);
  assert.notEqual(now.workout, sta.workout);
  // Swapped again the same day, it still avoids what the first reason ruled out.
  const second = swapReasons(now.workout).find(r => r !== 'stand')!;
  const third = (await act({ action: 'swap', questId: sta.id, reason: second })).body.quests.find((q: { id: string }) => q.id === sta.id);
  assert.deepEqual([third.reasons, third.swappedFrom], [['stand', second], sta.workout]);
  assert.ok(!swapReasons(third.workout).some(r => r === 'stand' || r === second), third.workout);

  // Strength 6, Core 5, Agility 5, Stamina 4, Resolve 7 clear the rank D bar of 3.
  assert.deepEqual([swapped.body.character.exam.rank, swapped.body.character.exam.state], ['D', 'open']);
  const exam = await act({ action: 'exam-start' });
  const tasks = exam.body.character.exam.tasks;
  assert.equal(tasks.length, 4);
  assert.deepEqual((await act({ action: 'exam-task', index: 0 })).body, { error: 'bad-got' });
  let last;
  for (let i = 0; i < tasks.length; i++) last = await act({ action: 'exam-task', index: i, got: tasks[i].target + (tasks[i].stat === 'str' ? 50 : 0) });
  assert.deepEqual([last!.body.character.rank, last!.body.character.points], ['D', 5]);
  assert.deepEqual([last!.body.character.stats.str, last!.body.character.tests.str.n], [8, 80], 'a task done past its target measures the stat');

  const placed = await act({ action: 'place-point', stat: 'str' });
  assert.deepEqual([placed.body.character.points, placed.body.character.placed.str], [4, 1]);
});

test('a quest that is too much is cut once; weights are one a day, and the typed one wins', async () => {
  const c = await person();
  const act = (body: object) => call('/functions/v1/act', { token: c.token, body });
  const { body: made } = await call('/functions/v1/create-character', { token: c.token, body: character });
  const [quest] = made.quests;
  const cut = (await act({ action: 'cut', questId: quest.id })).body.quests[0];
  assert.ok(cut.cut && cut.goal < quest.goal);
  assert.deepEqual((await act({ action: 'cut', questId: quest.id })).body, { error: 'no-cut' });
  const paid = await call('/functions/v1/confirm-quest', { token: c.token, body: { questId: quest.id } });
  assert.deepEqual([paid.body.paid.xp, paid.body.paid.statGain], [100, 0]);

  const day = (n: number) => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10);
  const health = await act({ action: 'weight', source: 'health', entries: [{ day: today, kg: 90 }, { day: day(3), kg: 81.5 }, { day: day(9), kg: 82 }] });
  assert.equal(health.body.weightKg, 80.9, "the weight given at creation is today's, and it was typed");
  assert.equal((await act({ action: 'weight', entries: [{ day: today, kg: 80.2 }] })).body.weightKg, 80.2);
  for (const entry of [{ day: day(-1), kg: 80 }, { day: '2026-02-31', kg: 80 }, { day: 'today', kg: 80 }])
    assert.deepEqual((await act({ action: 'weight', entries: [entry] })).body, { error: 'bad-day' });
  const kept = await call('/rest/v1/weights?select=day,kg,source&order=day.desc', { method: 'GET', token: c.token });
  assert.deepEqual(kept.body.map((w: { kg: number; source: string }) => [w.kg, w.source]), [[80.2, 'app'], [81.5, 'health'], [82, 'health']]);
  assert.deepEqual((await call('/rest/v1/weights?select=day', { method: 'GET', token: b.token })).body.filter((w: { day: string }) => w.day !== today), []);
  assert.equal((await call('/rest/v1/weights', { token: c.token, body: { user_id: c.id, day: today, kg: 1 } })).status, 403);
});

test('what a phone would never send is refused, never a server error, and the log keeps none of it', async () => {
  const c = await person(), make = (body: object) => call('/functions/v1/create-character', { token: c.token, body: { ...character, ...body } });
  for (const [body, error] of [
    [{ name: 'Kes\u0000trel' }, 'bad-name'], [{ name: 'a\nb' }, 'bad-name'], [{ name: 7 }, 'bad-name'], [{ units: 'stone' }, 'bad-units'],
    [{ restDays: 5 }, 'bad-rest-days'], [{ restDays: true }, 'bad-rest-days'], [{ restDays: {} }, 'bad-rest-days'], [{ limits: 'run' }, 'bad-limits'],
    [{ gear: [null] }, 'bad-gear'], [{ tier: 'toString' }, 'bad-tier'], [{ test: { str: '60' } }, 'bad-test'], [{ timezone: 'Mars/Olympus', offset: 'far' }, 'bad-timezone'],
  ] as const) { const res = await make(body); assert.deepEqual([res.status, res.body.error], [422, error], JSON.stringify(body)); }

  // A zone newer than the server's list: the phone also says how far it is from UTC.
  const made = await make({ timezone: 'America/Not_Yet', offset: '-03:00' });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.equal(made.body.day, new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10));

  const act = async (body: object) => { const r = await call('/functions/v1/act', { token: c.token, body }); return [r.status, r.body.error]; };
  assert.deepEqual(await act({ action: 'settings', restDays: 5 }), [422, 'bad-rest-days']);
  assert.deepEqual(await act({ action: 'weight', entries: [{ day: [today], kg: 80 }] }), [422, 'bad-day']);
  assert.deepEqual(await act({ action: 'cut', questId: '-'.repeat(36) }), [422, 'bad-quest-id']);
  assert.deepEqual(await act({ action: 'settings', units: 'metric', [`x${'x'.repeat(1000)}`]: 1 }), [200, undefined]);
  const said = await call('/rest/v1/events?select=data&kind=eq.settings-changed', { method: 'GET', token: c.token });
  assert.deepEqual(said.body, [{ data: ['units'] }]);
});

test('a quest of a day that closed answers so, and pays nothing', async () => {
  const c = await person(), yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  await call('/functions/v1/create-character', { token: c.token, body: character });
  const [old] = (await call('/rest/v1/quests', { token: SECRET_KEY, prefer: 'return=representation', body: { user_id: c.id, day: yesterday, stat: 'str', workout: 'pushups', unit: 'reps', goal: 60 } })).body;
  const late = await call('/functions/v1/confirm-quest', { token: c.token, body: { questId: old.id } });
  assert.deepEqual([late.status, late.body.error], [409, 'day-closed']);
  assert.equal((await state(c))[0].state.xp, 0);
});

test('a full rest stops the quests until it ends, and a day once issued stays when the phone moves west', async () => {
  const c = await person();
  const act = (body: object) => call('/functions/v1/act', { token: c.token, body });
  // The day is asked for where it is already tomorrow (or still today), then where it is the latest to arrive.
  const { body: made } = await call('/functions/v1/create-character', { token: c.token, body: { ...character, timezone: 'Pacific/Kiritimati', restDays: [(weekday(today) + 4) % 7] } });
  const west = await call('/functions/v1/today', { token: c.token, body: { timezone: 'Pacific/Pago_Pago' } });
  assert.deepEqual([west.body.day, west.body.quests], [made.day, made.quests]);
  assert.deepEqual((await call('/functions/v1/today', { token: c.token, body: { timezone: 'Mars/Olympus' } })).body, { error: 'bad-timezone' });

  assert.equal((await act({ action: 'rest', on: true })).body.character.resting, made.day);
  assert.deepEqual((await act({ action: 'rest', on: true })).body, { error: 'no-rest' });
  const held = await call('/functions/v1/confirm-quest', { token: c.token, body: { questId: made.quests[0].id } });
  assert.deepEqual([held.status, held.body.error], [404, 'no-quest']);
  const back = await act({ action: 'rest', on: false });
  assert.deepEqual([back.body.character.resting, back.body.quests.length], [null, 4]);
});

test('a page may call the functions, and deleting the account takes everything with it', async () => {
  const c = await person();
  await call('/functions/v1/create-character', { token: c.token, body: character });
  const ask = await fetch(`${API_URL}/functions/v1/today`, { method: 'OPTIONS', headers: { origin: 'https://example.test', 'access-control-request-method': 'POST' } });
  assert.deepEqual([ask.ok, ask.headers.get('access-control-allow-origin')], [true, '*']);

  assert.equal((await call('/functions/v1/delete-account', { token: PUBLISHABLE_KEY })).status, 401);
  assert.deepEqual((await call('/functions/v1/delete-account', { token: c.token })).body, { deleted: true });
  for (const table of ['characters', 'quests', 'events', 'weights'])
    assert.deepEqual((await call(`/rest/v1/${table}?select=user_id&user_id=eq.${c.id}`, { method: 'GET', token: SECRET_KEY })).body, [], table);
  assert.equal((await call('/functions/v1/today', { token: c.token })).status, 401);
  people.splice(people.indexOf(c), 1);
});
