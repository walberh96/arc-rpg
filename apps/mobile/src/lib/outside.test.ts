// What leaves the app is worked out ahead with the rules, so it can be checked without a phone: `pnpm test`.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, createCharacter, startDay, startRest } from '@rankborn/rules';
import { glances } from './glance.ts';
import { notices } from './notices.ts';
import type { Today } from './supabase';
import { lower, nameOf } from './words.ts';
import { wristOf } from './wrist.ts';
import { sample } from '../../../wear/day.ts';

const MON = '2026-12-14', SUN = '2026-12-20', on = { on: true, hour: 7 }, at = (day: string, time: string) => new Date(`${day}T${time}:00`);
function day(date: string, over: Partial<Today['character']> = {}): Today {
  const made = { ...createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 }, restDays: [6] }, MON), trained: 9, ...over };
  const { character, quests } = startDay(made, date);
  return { day: date, name: 'Kestrel', units: 'metric', heightCm: null, weightKg: null, rest: !quests.length, character, quests: quests.map((q, i) => ({ ...q, id: `q${i}`, swappedFrom: null })) };
}
const done = (t: Today, n = 4): Today => ({ ...t, quests: t.quests.map((q, i) => (i < n ? { ...q, progress: q.goal, confirmed: true } : q)) });

test('a week of notices: the quests in the morning, what is open in the evening, and nothing on the rest day', () => {
  const list = notices(day(MON), on, at(MON, '08:00'));
  assert.deepEqual(list.map(n => [n.at.getDate(), n.at.getHours()]), [[14, 21], [15, 7], [15, 21], [16, 7], [16, 21], [17, 7], [17, 21], [18, 7], [18, 21], [19, 7], [19, 21]]);
  assert.match(list[0].body, /^4 quests still open: /);
  const tomorrow = startDay(day(MON).character, addDays(MON, 1)).quests;
  for (const q of tomorrow) assert.ok(list[1].body.includes(lower(q.workout)), `${list[1].body} has ${q.workout}`);
});

test('a notice is not sent for what is done, for a time that passed, during a full rest or when they are off', () => {
  assert.equal(notices(done(day(MON)), on, at(MON, '08:00'))[0].at.getDate(), 15);
  assert.match(notices(done(day(MON), 3), on, at(MON, '08:00'))[0].body, /^1 quest still open: /);
  assert.equal(notices(day(MON), on, at(MON, '22:00'))[0].at.getDate(), 15);
  const t = day(MON);
  assert.deepEqual(notices({ ...t, character: startRest(t.character, MON) }, on, at(MON, '08:00')), []);
  assert.deepEqual(notices(t, { on: false, hour: 7 }, at(MON, '08:00')), []);
});

test('the widget has seven days written, each from its midnight, and turns hot when the day is cleared', () => {
  const t = day(MON), week = glances(t, at(MON, '08:00'));
  assert.deepEqual(week.map(g => g.date.getDate()), [14, 15, 16, 17, 18, 19, 20, 21]);
  assert.equal(week[7].props.title, 'Open the app', 'after a week nobody opened it');
  assert.ok(week.slice(1).every(g => g.date.getHours() === 0));
  assert.deepEqual([week[0].props.count, week[0].props.title, week[0].props.url], ['0/4', nameOf(t.quests[0].workout), 'rankborn://quest/q0']);
  assert.equal(week[1].props.url, 'rankborn://today', 'a day not issued yet has no quest to open');
  assert.deepEqual([week[6].props.over, week[6].props.count], ['Rest day', '']);
  const [two, hot] = [glances(done(t, 2), at(MON, '12:00'))[0].props, glances(done(t), at(MON, '12:00'))[0].props];
  assert.deepEqual([two.count, two.heat, two.title], ['2/4', 0.5, nameOf(t.quests[2].workout)]);
  assert.deepEqual([hot.over, hot.count, hot.heat], ['Day cleared', '4/4', 1]);
  assert.notEqual(hot.ink, two.ink);
});

test('a widget written from an old day starts at the day it is, and does not stay on the last one', () => {
  const t = day(MON), late = glances(t, at('2026-12-16', '10:00'));
  assert.deepEqual([late[0].date.getDate(), late[0].props.title, late.length], [16, nameOf(startDay(t.character, '2026-12-16').quests[0].workout), 6]);
  assert.deepEqual(glances(t, at('2026-12-30', '10:00')).map(g => g.props.title), ['Open the app']);
  assert.deepEqual(glances(t, at('2026-12-13', '23:00')).map(g => g.date.getDate()).slice(0, 2), [13, 15], 'flown west, the day that was issued stays');
});

test('the widget says a full rest, and what to do before there is a character', () => {
  const t = day(MON, { streak: 12, lastCleared: '2026-12-12' }), resting = startDay(startRest(t.character, MON), SUN);
  assert.deepEqual(glances({ ...t, day: SUN, quests: [], character: resting.character }, at(SUN, '09:00'))[0].props.detail, '12-day streak holds');
  assert.equal(glances(null, at(MON, '08:00'))[0].props.title, 'Open the app');
});

test('the watch is sent today to do, six days to look at, and no rule to work out', () => {
  const t = day(MON), w = wristOf(done(t, 1), 45, { [`q1 ${t.quests[1].workout}`]: 1000 });
  assert.deepEqual(w.days.map(d => d.day), Array.from({ length: 7 }, (_, n) => addDays(MON, n)));
  const [first, second] = w.days[0].quests;
  assert.deepEqual([first.done, first.key, second.done, second.name], [true, `q0 ${t.quests[0].workout}`, false, nameOf(t.quests[1].workout)]);
  assert.ok(w.days[0].quests.every(q => q.set >= 1 && q.set <= Math.max(1, q.goal) && q.amount.includes(q.timed ? 'min' : 'reps')));
  assert.ok(w.days.slice(1).every(d => d.quests.every(q => q.id === '')), 'a day not issued yet has nothing to confirm');
  assert.deepEqual([w.days[6].quests.length, w.days[6].over, w.days[6].title], [0, 'Rest day', 'No quests']);
  assert.deepEqual(w.days[0].quests.map(q => q.when), [0, 1000, 0, 0], 'the last count stands, so each says when it was made');
  assert.deepEqual(wristOf({ ...t, character: { ...t.character, streak: 8, lastCleared: MON } }, 45).days.map(d => d.streak).slice(0, 3), [8, 8, 0], 'a day let go ends it, and the next one says so');
  assert.ok(!JSON.stringify(w).includes('null'), 'Swift reads every field');
});

test('the Android watch is tested with the day this phone sends', () => {
  const kept = readFileSync(new URL('../../../wear/src/test/resources/wrist.json', import.meta.url), 'utf8');
  assert.deepEqual(JSON.parse(kept), sample(MON), 'apps/wear/day.ts says how to write it again, and then `pnpm wear:check`');
});
