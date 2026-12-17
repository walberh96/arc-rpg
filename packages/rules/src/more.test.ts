// Tests of what came after the first slice: points, re-tests, settings, swaps, decay and exams.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, confirmQuest, issueQuests, placePoint, retest, startDay, swapQuest, swapReasons, updateCharacter } from './game.ts';
import { examTask, refreshExam, startExam } from './exam.ts';

const MON = '2026-12-14';
const day = (n: number) => new Date(Date.UTC(2026, 11, 14 + n)).toISOString().slice(0, 10);
const strong = () => createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 }, restDays: [6] });

test('a placed point sits beside the stat, and only points the character has can be placed', () => {
  const c = { ...strong(), points: 1 };
  const placed = placePoint(c, 'agi');
  assert.equal(placed.points, 0);
  assert.equal(placed.placed.agi, 1);
  assert.equal(placed.stats.agi, c.stats.agi);
  assert.throws(() => placePoint(placed, 'agi'));
});

test('a re-test raises a stat, never lowers it, and marks it measured', () => {
  const c = createCharacter({ restDays: [6] });
  assert.equal(c.measured.str, false);
  const up = retest(c, 'str', 50, MON);
  assert.equal(up.stats.str, 5);
  assert.equal(up.measured.str, true);
  assert.equal(retest(up, 'str', 10, MON).stats.str, 5);
});

test('settings change limits, gear and rest days, with the same checks as at creation', () => {
  const c = updateCharacter(strong(), { limits: ['run'], gear: ['pullup'], restDays: [5, 6] });
  assert.deepEqual([c.limits, c.gear, c.restDays], [['run'], ['pullup'], [5, 6]]);
  assert.throws(() => updateCharacter(c, { restDays: [] }));
  assert.throws(() => updateCharacter(c, { restDays: [1, 2, 3] }));
});

test("I can't do this today: another workout for the stat that the reason does not rule out", () => {
  const c = strong();
  const run = { stat: 'sta' as const, workout: 'run', unit: 'minutes' as const, goal: 15, progress: 3, confirmed: false };
  assert.deepEqual(swapReasons('run'), ['run', 'impact', 'stand', 'outside']);
  const indoors = swapQuest(c, run, 'outside', MON)!;
  assert.equal(indoors.workout, 'stairs');
  assert.equal(indoors.progress, 0);
  const sitting = swapQuest(c, run, 'stand', MON)!;
  assert.ok(['armbike', 'march'].includes(sitting.workout), sitting.workout);
  assert.equal(swapQuest(c, run, 'gear', MON), null, 'the run needs no gear');
  assert.equal(swapQuest(c, { ...run, confirmed: true }, 'outside', MON), null);
  assert.deepEqual(c.limits, [], 'the lasting limits do not change');
});

test('after 7 idle training days every stat slips, never under 1, and a confirmation resets the count', () => {
  let c = startDay(strong(), MON).character;
  assert.equal(c.lastActive, MON);
  const str = c.stats.str;
  // 10 calendar days later, one of them a Sunday (rest): 8 idle training days in between, so day 8 slips 0.1.
  const later = startDay(c, day(10));
  assert.equal(later.slipped, 0.1);
  assert.equal(later.character.stats.str, str - 1);
  assert.ok(Math.abs(later.character.progress.str - 0.9) < 1e-9);
  assert.equal(startDay(later.character, day(10)).slipped, 0, 'a day slips once');
  const low = startDay({ ...createCharacter({ restDays: [6] }), lastActive: MON }, day(30));
  assert.equal(low.character.stats.str, 1);
  c = later.character;
  const q = issueQuests(c, day(10)).map(x => ({ ...x, progress: x.goal }));
  const paid = confirmQuest(c, q, 'str', day(10));
  assert.ok(paid.ok && paid.character.slipped === 0 && paid.character.lastActive === day(10));
});

test('an exam opens at the bar, passes with every task in one day, and grants the rank and 5 points', () => {
  let c = startDay(strong(), MON).character;
  assert.equal(c.exam?.rank, 'D');
  assert.equal(c.exam?.state, 'open');
  c = startExam(c, MON, null);
  assert.deepEqual(c.exam!.tasks.map(t => [t.workout, t.target]), [['pushups', 30], ['situps', 30], ['squats', 30], ['run', 10]]);
  for (let i = 0; i < 3; i++) c = examTask(c, MON, i).character;
  const last = examTask(c, MON, 3, 12);
  assert.equal(last.outcome, 'passed');
  assert.equal(last.character.rank, 'D');
  assert.equal(last.character.points, 5);
  assert.equal(last.character.exam, null, 'Agility 4 is under the rank C bar of 5');
});

test('falling short or running out of day fails the exam, and the next attempt waits 3 days', () => {
  let c = startExam(startDay(strong(), MON).character, MON, null);
  const short = examTask(c, MON, 0, 20);
  assert.equal(short.outcome, 'failed');
  assert.deepEqual(short.character.exam!.miss, { stat: 'str', workout: 'pushups', got: 20, target: 30 });
  assert.equal(refreshExam(short.character, day(2))!.state, 'wait');
  assert.equal(refreshExam(short.character, day(3))!.state, 'open');
  c = refreshExam(c, day(1)) ? { ...c, exam: refreshExam(c, day(1)) } : c;
  assert.equal(c.exam!.state, 'wait');
  assert.equal(c.exam!.miss, null);
});

test('limits move a task to a workout the person can do, and a barbell adds the bench press from rank B', () => {
  const made = createCharacter({ test: { str: 120, cor: 120, agi: 60, sta: 45, res: 7 }, limits: ['run'], gear: ['barbell'], restDays: [6] });
  const c = { ...made, rank: 'C' as const, stats: { ...made.stats, res: 8 } };   // Resolve grows by cleared days, past the test's 7
  const exam = startExam(c, MON, 80).exam!;
  assert.equal(exam.rank, 'B');
  assert.equal(exam.tasks.find(t => t.stat === 'sta')!.workout, 'stairs');
  assert.deepEqual(exam.tasks.at(-1), { stat: 'str', workout: 'bench', unit: 'kg', target: 47.5, done: false });
});
