import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Character, confirmQuest, createCharacter, issueQuests, placePoint, retest, startDay, startRest, updateCharacter } from './game.ts';
import { benchmark, bodyAt, examTask, inBody, isMeasured, onScale, refreshExam, startExam } from './exam.ts';
import { LIMITS, QUEST_STATS, addDays, canDo, getWorkout } from './workouts.ts';

const MON = '2026-12-14';
const strong = (): Character => startDay(createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 }, restDays: [6] }, MON), MON).character;

test('a stat is measured with the first benchmark the person can do, whatever their limits', () => {
  assert.deepEqual(QUEST_STATS.map(s => benchmark(s, { limits: [], gear: [] }).id), ['pushups', 'situps', 'squats', 'run']);
  assert.deepEqual(QUEST_STATS.map(s => benchmark(s, { limits: ['floor', 'knees', 'run'], gear: [] }).id), ['inclinepush', 'kneeraise', 'sidesteps', 'walk']);
  for (let l = 0; l < 2 ** LIMITS.length; l++) {
    const who = { limits: LIMITS.filter((_, i) => l & (1 << i)), gear: [] };
    for (const stat of QUEST_STATS) assert.ok(canDo(who, benchmark(stat, who)));
  }
});

test('a stand-in is easier, so it takes more of it to reach the same number', () => {
  assert.deepEqual([onScale('agi', 'squats', 30), onScale('agi', 'punches', 90), inBody('agi', 'punches', 3)], [3, 3, 90]);
  const seated = createCharacter({ test: { agi: 100, sta: 60 }, limits: ['stand'] }, MON);
  assert.deepEqual([seated.stats.agi, seated.stats.sta], [3, 8], '100 seated punches, and an hour of arm cycling');
  const walker = createCharacter({ test: { str: 30, cor: 30, agi: 30, sta: 30, res: 7 }, limits: ['run', 'knees'], restDays: [6] }, MON);
  const target = Object.fromEntries(startExam({ ...walker, stats: { ...walker.stats, agi: 3, sta: 3 }, exam: null }, MON, null).exam!.tasks.map(t => [t.workout, t.target]));
  assert.deepEqual(target, { pushups: 30, situps: 30, sidesteps: 60, walk: 30 });
});

test('a number belongs to the workout that measured it: a lifted limit starts the quests over, and putting it back restores them', () => {
  const seated = { ...createCharacter({ test: { str: 60, agi: 180 }, limits: ['stand', 'floor'] }, MON), trained: 9 };
  assert.deepEqual([seated.stats.agi, isMeasured(seated, 'agi')], [12, true]);
  const healed = updateCharacter(seated, { limits: [] }, MON);
  assert.deepEqual([healed.stats.agi, isMeasured(healed, 'agi'), isMeasured(healed, 'str')], [12, false, false], 'the number stays');
  for (let n = 0; n < 6; n++) for (const q of issueQuests(healed, addDays(MON, n)).filter(x => x.stat === 'agi')) {
    const wk = getWorkout(q.workout)!;
    assert.ok(wk.from === 1 && q.goal <= Math.max(5, 10 * wk.scale), `${q.goal} ${q.workout}`);
  }
  assert.ok(isMeasured(updateCharacter(healed, { limits: ['stand', 'floor'] }, MON), 'agi'));
  const again = retest(healed, 'agi', 20, addDays(MON, 7));
  assert.deepEqual([again.stats.agi, bodyAt(again, 'agi'), isMeasured(again, 'agi')], [12, 2, true]);
});

test('a re-test raises a stat, never lowers it, and keeps what the body did', () => {
  const c = createCharacter({ restDays: [6] }, MON);
  assert.equal(c.tests.str, undefined);
  const up = retest(c, 'str', 53, addDays(MON, 7));
  assert.deepEqual([up.stats.str, Math.round(up.progress.str * 10), up.start.str], [5, 3, 5], 'the first test is where the stat starts');
  assert.deepEqual(up.tests.str, { n: 53, day: addDays(MON, 7), workout: 'pushups', over: 0 });
  const lower = retest(up, 'str', 10, addDays(MON, 9));
  assert.deepEqual([lower.stats.str, lower.tests.str?.n, lower.start.str], [5, 10, 5]);
  // The number stays, and the quests follow what the body did: 10 in one go, so 20 a day of a workout it can do.
  const quest = issueQuests({ ...lower, trained: 9 }, addDays(MON, 9))[0], wk = getWorkout(quest.workout)!;
  assert.ok(Math.abs(bodyAt(lower, 'str') - 1) < 1e-9 && wk.from === 1 && Math.abs(quest.goal - 20 * wk.scale) <= 2.5, `${quest.goal} ${quest.workout}`);
  assert.equal(retest(lower, 'str', 60, addDays(MON, 10)).tests.str!.over, 0, 'and a test that catches up closes the gap');
  assert.equal(retest(strong(), 'agi', 40, MON).stats.agi, 5);
});

test('an exam opens at the bar, passes with every task in one day, and grants the rank and 5 points', () => {
  let c = strong();
  assert.deepEqual([c.exam?.rank, c.exam?.state], ['D', 'open']);
  c = startExam(c, MON, null);
  assert.deepEqual(c.exam!.tasks.map(t => [t.workout, t.target]), [['pushups', 30], ['situps', 30], ['squats', 30], ['run', 10]]);
  const was = c;
  for (const [i, got] of [30, 35, 62].entries()) c = examTask(c, MON, i, got).character;
  assert.deepEqual([bodyAt(c, 'str'), bodyAt(c, 'cor'), c.tests.str], [bodyAt(was, 'str'), bodyAt(was, 'cor'), was.tests.str], 'stopping at the bar, or a little past it, is not the most they can do');
  assert.deepEqual([c.stats.agi > was.stats.agi, c.tests.agi!.n], [true, 62], 'a result over what the stat measured counts as a re-test');
  const cast = { ...was, limits: ['hands' as const], exam: { ...was.exam!, tasks: [{ stat: 'str' as const, workout: 'leglifts', unit: 'reps' as const, target: 60, done: false }] } };
  assert.ok(!isMeasured(cast, 'str') && isMeasured(examTask(cast, MON, 0, 60).character, 'str'), 'and a stat that waited for its new benchmark is measured by it');
  assert.throws(() => examTask(c, MON, 0, 30), RangeError);
  const last = examTask(c, MON, 3, 12);
  assert.equal(last.outcome, 'passed');
  assert.deepEqual([last.character.rank, last.character.points], ['D', 5]);
  assert.equal(last.character.exam, null, 'Stamina 4 is under the rank C bar of 5');
});

test('a limit lifted in the middle of an exam: what is done for it measures nothing with another workout', () => {
  const seated = createCharacter({ test: { str: 40, cor: 40, agi: 90, sta: 40, res: 7 }, limits: ['stand'], restDays: [6] }, MON);
  const exam = startExam(startDay(seated, MON).character, MON, null), punches = exam.exam!.tasks.findIndex(t => t.stat === 'agi');
  assert.deepEqual([exam.exam!.tasks[punches].workout, exam.exam!.tasks[punches].target], ['punches', 90]);
  const after = examTask(updateCharacter(exam, { limits: [] }, MON), MON, punches, 200).character;
  assert.deepEqual([after.exam!.tasks[punches].done, after.stats.agi, after.tests.agi], [true, 3, exam.tests.agi], '200 punches are not 200 squats');
});

test('points placed by hand open no exam', () => {
  let c: Character = { ...createCharacter({ test: { str: 20, cor: 20, agi: 20, sta: 6, res: 2 }, restDays: [6] }, MON), points: 50 };
  for (const stat of ['str', 'cor', 'agi', 'sta', 'res'] as const) for (let n = 0; n < 10; n++) c = placePoint(c, stat);
  const day = startDay(c, MON), paid = confirmQuest(day.character, day.quests, 'str', MON);
  assert.deepEqual([day.character.exam, paid.ok && paid.character.exam], [null, null]);
});

test('falling short or running out of day fails the exam, and the next attempt waits 3 days', () => {
  const c = startExam(strong(), MON, null);
  const short = examTask(c, MON, 0, 20);
  assert.equal(short.outcome, 'failed');
  assert.deepEqual(short.character.exam!.miss, { stat: 'str', workout: 'pushups', unit: 'reps', got: 20, target: 30 });
  assert.equal(short.character.stats.str, 6);
  assert.equal(refreshExam(short.character, addDays(MON, 2))!.state, 'wait');
  assert.equal(refreshExam(short.character, addDays(MON, 3))!.state, 'open');
  assert.deepEqual([refreshExam(c, addDays(MON, 1))!.state, refreshExam(c, addDays(MON, 1))!.miss], ['wait', null]);
  assert.throws(() => examTask(c, addDays(MON, 1), 0, 30), RangeError, 'its day is over');
});

test('a full rest ends an exam being taken, and none starts during it', () => {
  const resting = startRest(startExam(strong(), MON, null), MON);
  assert.deepEqual([resting.exam?.state, resting.exam?.day], ['wait', MON]);
  assert.throws(() => startExam({ ...strong(), resting: MON }, MON, null), RangeError);
});

test('limits move a task to a workout the person can do, and a barbell adds the bench press from rank B', () => {
  const made = createCharacter({ test: { str: 120, cor: 120, agi: 60, sta: 45, res: 7 }, limits: ['run'], gear: ['barbell'], restDays: [6] }, MON);
  const c: Character = { ...made, rank: 'C', stats: { ...made.stats, res: 8 } };   // Resolve grows by cleared days, past the test's 7
  const exam = startExam(c, MON, 80).exam!;
  assert.equal(exam.rank, 'B');
  assert.equal(exam.tasks.find(t => t.stat === 'sta')!.workout, 'stairs');
  assert.deepEqual(exam.tasks.at(-1), { stat: 'str', workout: 'bench', unit: 'kg', target: 47.5, done: false });
  for (const who of [{ ...c, gear: [] }, { ...c, limits: ['push' as const] }]) assert.ok(!startExam(who, MON, 80).exam!.tasks.some(t => t.unit === 'kg'), 'no barbell, or arms that cannot press');
});
