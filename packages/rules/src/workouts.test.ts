import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEAR, type Gear, LIMITS, type Limit, QUEST_STATS, WORKOUTS, addDays, canDo, getWorkout, poolFor, trainingDay, weekday } from './workouts.ts';

const nobody = { limits: [], gear: [] };
const ids = (list: { id: string }[]) => list.map(w => w.id);

test('the table: one id each, Stamina in minutes, something for every stat in every pool', () => {
  assert.equal(new Set(ids(WORKOUTS)).size, WORKOUTS.length);
  assert.ok(WORKOUTS.filter(w => w.stat === 'sta').every(w => w.unit === 'minutes'));
  for (const stat of QUEST_STATS) for (const pool of [0, 1, 2]) assert.ok(WORKOUTS.some(w => w.stat === stat && w.pool === pool));
  // Done in a chair, from the first day, without standing, jumping or pushing; and in each stat, one that asks nothing.
  assert.ok(WORKOUTS.filter(w => w.pool === 2).every(w => w.needs.every(n => ['legs', 'back', 'hands'].includes(n)) && !w.gear && w.from === 1));
  for (const stat of QUEST_STATS) assert.ok(WORKOUTS.some(w => w.stat === stat && w.pool === 2 && !w.needs.length));
  assert.ok(WORKOUTS.every(w => w.from <= w.to));
  for (const g of GEAR) assert.ok(WORKOUTS.some(w => w.gear === g && w.from <= 3), `${g} adds something early`);
  assert.ok(WORKOUTS.filter(w => w.gear === 'barbell' || w.id === 'kbswing').every(w => w.from >= 3), 'nobody starts alone under a bar');
});

test('a beginner is not sent what they cannot do, and outgrows the easy ones', () => {
  assert.deepEqual(ids(poolFor('str', nobody, 1)), ['kneepush', 'supermans', 'inclinepush', 'bridges']);
  assert.ok(ids(poolFor('str', nobody, 2)).includes('pushups'));
  const six = ids(poolFor('str', nobody, 6));
  assert.ok(six.includes('pikepush') && !six.includes('kneepush') && !six.includes('archerpush'));
  assert.deepEqual(ids(poolFor('sta', nobody, 1)), ['runwalk', 'dance', 'walk']);
});

test('with fewer than three to alternate, the outgrown ones come back, and then the next pools join', () => {
  // With no running, no jumping and no gear, the plain walk comes back at a Stamina that had left it behind.
  assert.deepEqual(ids(poolFor('sta', { limits: ['run', 'impact', 'knees'], gear: [] }, 9)), ['dance', 'walk', 'shadowbox', 'packwalk']);
  // With no squatting, no jumping and no gear only calf raises are left in the main pool of Agility.
  assert.deepEqual(ids(poolFor('agi', { limits: ['knees', 'impact'], gear: [] }, 9)), ['calfraises', 'sidesteps', 'punches', 'standmarch']);
});

test('no single limit leaves the same movement every day', () => {
  for (const limit of LIMITS) for (const stat of QUEST_STATS) for (let value = 1; value <= 20; value++) {
    const pool = ids(poolFor(stat, { limits: [limit], gear: [] }, value));
    assert.ok(pool.length >= 3, `${limit}, ${stat} ${value}: ${pool}`);
  }
});

test('gear adds workouts; a limit takes them out, and legs that do not move are sent nothing that needs them', () => {
  assert.ok(ids(poolFor('str', { limits: [], gear: ['pullup'] }, 4)).includes('pullups'));
  assert.deepEqual(ids(poolFor('cor', { limits: ['floor'], gear: [] }, 5)), ['kneeraise', 'sidecrunch', 'twists', 'kneetucks', 'sidebends', 'braces']);
  // A back that hurts keeps the ones that hold it still.
  assert.deepEqual(ids(poolFor('cor', { limits: ['back'], gear: [] }, 5)), ['plank', 'deadbug', 'sideplank', 'climbers']);
  const chair = { limits: ['legs' as const], gear: [] };
  assert.deepEqual(QUEST_STATS.map(s => ids(poolFor(s, chair, 5))), [['chairpush', 'towelpull', 'squeezes'], ['twists', 'sidebends', 'braces'], ['punches', 'armcircles', 'armdrives'], ['armbike', 'chairbox', 'chairdance']]);
  assert.deepEqual(QUEST_STATS.map(s => ids(poolFor(s, { limits: LIMITS, gear: [] }, 1))), [['squeezes'], ['braces'], ['armcircles', 'armdrives'], ['chairdance']]);
});

test('two jumping days never touch in Agility, at any level, with any gear and any limits, and a beginner has none', () => {
  const jump = (id: string) => getWorkout(id)!.needs.includes('impact');
  const touch = (limits: Limit[], gear: Gear[], value: number) => {
    const pool = ids(poolFor('agi', { limits, gear }, value));
    pool.forEach((id, i) => { const next = pool[(i + 1) % pool.length]; assert.ok(!(jump(id) && jump(next)), `${id}, then ${next}, at ${value} with ${gear}, not ${limits}`); });
    if (value === 1) assert.ok(!pool.some(jump), `${pool}`);
  };
  for (let g = 0; g < 2 ** GEAR.length; g++) for (let value = 1; value <= 20; value++) touch([], GEAR.filter((_, i) => g & (1 << i)), value);
  for (let l = 0; l < 2 ** LIMITS.length; l++) for (const gear of [[], ...GEAR.map(g => [g]), GEAR]) for (const value of [1, 2, 3, 4, 5, 7, 9]) touch(LIMITS.filter((_, i) => l & (1 << i)), gear, value);
  // Who can't squat still jumps, with something gentler between, and the rope they own is in.
  assert.deepEqual(ids(poolFor('agi', { limits: ['knees'], gear: ['rope'] }, 2)), ['calfraises', 'jacks', 'sidesteps', 'jumprope', 'punches', 'highknees', 'standmarch']);
});

test('whatever the limits, the gear and the stat, there is a quest the person can do', () => {
  for (let l = 0; l < 2 ** LIMITS.length; l++) for (const gear of [[], GEAR]) for (const value of [1, 2, 4, 8, 30]) {
    const who = { limits: LIMITS.filter((_, i) => l & (1 << i)), gear };
    for (const stat of QUEST_STATS) {
      const pool = poolFor(stat, who, value);
      assert.ok(pool.length && pool.every(w => canDo(who, w) && w.from <= value), `${stat} ${value} ${who.limits}`);
    }
  }
});

test('training days are counted without the rest days, so the rotation skips no workout', () => {
  assert.deepEqual([weekday('2026-12-14'), weekday('2026-12-20')], [0, 6]);
  for (const rest of [[6], [0], [2, 6], [5, 6]]) {
    let last = trainingDay(rest, '2026-12-01');
    for (let n = 1; n < 40; n++) {
      const now = trainingDay(rest, addDays('2026-12-01', n));
      assert.equal(now - last, rest.includes(weekday(addDays('2026-12-01', n - 1))) ? 0 : 1);
      last = now;
    }
  }
});
