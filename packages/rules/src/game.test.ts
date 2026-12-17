import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Character, type Quest, confirmQuest, createCharacter, issueQuests, startDay } from './game.ts';
import { WORKOUTS, pickWorkouts, poolFor, weekday } from './workouts.ts';

const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', SUN = '2026-12-20';
const measured = () => createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15, res: 7 }, restDays: [6] });
/** Confirms every quest of a day; a timed quest is first brought to its goal. */
function clearDay(c: Character, quests: Quest[], date: string) {
  let last;
  for (const q of quests) {
    quests = quests.map(x => (x.stat === q.stat ? { ...x, progress: x.goal } : x));
    last = confirmQuest(c, quests, q.stat, date);
    assert.ok(last.ok);
    ({ character: c, quests } = last);
  }
  return { character: c, quests, last: last! };
}

test('the workout table: 29 workouts, every Stamina one in minutes', () => {
  assert.equal(WORKOUTS.length, 29);
  assert.ok(WORKOUTS.filter(w => w.stat === 'sta').every(w => w.unit === 'minutes'));
  assert.ok(WORKOUTS.filter(w => w.stat !== 'sta').every(w => w.unit === 'reps'));
  assert.equal(weekday(MON), 0);
  assert.equal(weekday(SUN), 6);
});

test('with no limits and no gear the main body-weight pool is drawn', () => {
  assert.deepEqual(poolFor('str', [], []).map(w => w.id), ['pushups', 'pikepush', 'dips']);
  assert.deepEqual(poolFor('sta', [], []).map(w => w.id), ['run', 'stairs']);
});

test('gear adds workouts; a limit takes them out, down to the last resort', () => {
  assert.ok(poolFor('str', [], ['pullup']).some(w => w.id === 'pullups'));
  assert.deepEqual(poolFor('cor', ['floor'], []).map(w => w.id), ['kneeraise']);
  assert.deepEqual(poolFor('sta', ['run', 'knees'], []).map(w => w.id), ['walk', 'armbike']);
  const all = ['run', 'impact', 'floor', 'knees', 'push', 'hands', 'stand'] as const;
  assert.deepEqual(pickWorkouts([...all], [], MON).map(w => w.id), ['leglifts', 'twists', 'toetaps', 'march']);
});

test('one quest per stat, and two days in a row differ where there is a choice', () => {
  const a = pickWorkouts([], [], MON), b = pickWorkouts([], [], TUE);
  assert.deepEqual(a.map(w => w.stat), ['str', 'cor', 'agi', 'sta']);
  assert.ok(a.every((w, i) => w.id !== b[i].id));
});

test('a measured stat sizes its quest; an unmeasured one uses the tier', () => {
  const quests = issueQuests(measured(), MON);
  for (const q of quests) {
    const w = WORKOUTS.find(x => x.id === q.workout)!;
    // Strength 6 is 60 push-ups in one go: twice that, times the workout's scale. Stamina 4 is 15 minutes.
    const expected = { str: Math.round((120 * w.scale) / 5) * 5, cor: Math.round((100 * w.scale) / 5) * 5, agi: Math.round((70 * w.scale) / 5) * 5, sta: 15 }[q.stat];
    assert.equal(q.goal, expected, q.workout);
  }
  const fresh = issueQuests(createCharacter({ tier: 'standard' }), MON);
  assert.deepEqual(fresh.map(q => q.unit === 'minutes' ? q.goal : q.goal / WORKOUTS.find(x => x.id === q.workout)!.scale), [50, 50, 50, 20]);
  assert.deepEqual(createCharacter({}).stats, { str: 1, cor: 1, agi: 1, sta: 1, res: 1 });
});

test('a rest day issues no quest', () => {
  assert.deepEqual(issueQuests(measured(), SUN), []);
  assert.throws(() => createCharacter({ restDays: [] }), RangeError);
  assert.throws(() => createCharacter({ restDays: [0, 1, 2] }), RangeError);
});

test('a confirmed quest pays 100 XP and moves its stat', () => {
  const c = measured(), quests = issueQuests(c, MON);
  const r = confirmQuest(c, quests, 'str', MON);
  assert.ok(r.ok);
  assert.equal(r.paid.xp, 100);
  assert.equal(r.character.xp, 100);
  assert.equal(Math.round(r.paid.statGain * 100), 8); // 0.5 / 6
  assert.equal(r.quests[0].confirmed, true);
  assert.equal(r.quests[0].progress, r.quests[0].goal); // reps are confirmed outright
  assert.equal(c.xp, 0, 'the character passed in is not changed');
});

test('nothing is paid twice, and a timed quest must reach its goal', () => {
  const c = measured(), quests = issueQuests(c, MON);
  const once = confirmQuest(c, quests, 'str', MON);
  assert.ok(once.ok);
  assert.deepEqual(confirmQuest(once.character, once.quests, 'str', MON), { ok: false, reason: 'already-confirmed' });
  assert.deepEqual(confirmQuest(c, quests, 'sta', MON), { ok: false, reason: 'under-goal' });
  assert.deepEqual(confirmQuest(c, [], 'sta', MON), { ok: false, reason: 'no-quest' });
});

test('the fourth confirmation clears the day: the bonus, Resolve and the streak', () => {
  const c = measured();
  const { character, last } = clearDay(c, issueQuests(c, MON), MON);
  assert.ok(last.ok && last.paid.day);
  assert.equal(last.paid.xp, 300);
  assert.equal(last.paid.day.streak, 1);
  assert.equal(character.streak, 1);
  assert.equal(character.lastCleared, MON);
  assert.equal(character.xp, 100); // 600 XP: level 1 takes 500
  assert.equal(character.level, 2);
  assert.equal(character.points, 3);
  assert.ok(character.progress.res > 0);
});

test('a stat gains a point when its progress crosses 1, and a streak mark pays 5 points', () => {
  const c = { ...measured(), progress: { str: 0.95, cor: 0, agi: 0, sta: 0, res: 0 }, streak: 6, lastCleared: '2026-12-13' };
  const first = confirmQuest(c, issueQuests(c, MON), 'str', MON);
  assert.ok(first.ok);
  assert.equal(first.paid.statRose, 7);
  assert.equal(first.character.stats.str, 7);
  const { character, last } = clearDay(c, issueQuests(c, MON), MON);
  assert.ok(last.ok && last.paid.day?.streakMark);
  assert.equal(character.streak, 7);
  assert.equal(character.points, 3 + 5); // one level and the 7-day mark
});

test('a missed training day ends the streak; a rest day does not', () => {
  const c = { ...measured(), streak: 5, lastCleared: MON };
  assert.equal(startDay(c, TUE).character.streak, 5); // the next day
  assert.equal(startDay(c, WED).streakLost, 5); // Tuesday was a training day and was not cleared
  assert.equal(startDay(c, WED).character.streak, 0);
  const sat = { ...c, lastCleared: '2026-12-19' }; // Saturday cleared, Sunday is the rest day
  assert.equal(startDay(sat, '2026-12-21').character.streak, 5);
  assert.equal(startDay(sat, '2026-12-21').quests.length, 4);
});
