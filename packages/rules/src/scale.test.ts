import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutGoal, dayAmount, fromScale, loadFor, measure, nextRank, openExam, questGoal, setSize, slipped, statGain, toScale, xpToClear } from './scale.ts';

test('one scale for every stat: the rank bars line up', () => {
  assert.equal(toScale('str', 30), 3);   // D
  assert.equal(toScale('agi', 40), 5);   // C
  assert.equal(toScale('sta', 30), 8);   // B
  assert.equal(toScale('cor', 180), 18); // S
});

test('between two rows the number moves in a straight line, rounded down; the fraction is kept apart', () => {
  assert.equal(toScale('str', 60), 6);
  assert.equal(toScale('agi', 35), 4);
  assert.equal(toScale('sta', 15), 4);
  assert.equal(toScale('str', 59), 5);
  assert.ok(Math.abs(measure('str', 59) - 5.9) < 1e-9);
});

test('a stat is never under 1, and past the S bar it keeps the same pace', () => {
  assert.equal(toScale('str', 0), 1);
  assert.equal(toScale('str', 200), 20);
  assert.equal(toScale('sta', 70), 22);
  assert.equal(fromScale('agi', 24), 80);
});

test('fromScale is what the body does, between two points too', () => {
  assert.equal(fromScale('str', 6), 60);
  assert.equal(fromScale('str', 6.24), 62);
  assert.equal(fromScale('sta', 4), 15);
});

test('the quest follows the stat, up to a ceiling', () => {
  const reps = (scale = 1) => ({ stat: 'str' as const, unit: 'reps' as const, scale });
  const run = { stat: 'sta' as const, unit: 'minutes' as const, scale: 1 };
  assert.equal(questGoal(reps(), dayAmount('str', 6)), 120);       // twice 60 push-ups in one go
  assert.equal(questGoal(reps(0.5), dayAmount('str', 6)), 60);     // pike push-ups
  assert.equal(questGoal(reps(), dayAmount('str', 1.5)), 30);      // half way from 1 to 2
  assert.equal(questGoal(reps(), dayAmount('str', 18)), 200);      // the ceiling
  assert.equal(questGoal(reps(0.3), dayAmount('str', 1)), 10);     // never under 10
  assert.equal(questGoal(run, dayAmount('sta', 4)), 15);           // minutes
  assert.equal(questGoal(run, dayAmount('sta', 1)), 10);
  assert.equal(questGoal(run, dayAmount('sta', 30)), 45);
  assert.equal(questGoal({ ...run, scale: 2 }, dayAmount('sta', 5)), 40);   // a walk is twice as long as a run
  assert.equal(questGoal({ ...run, scale: 2 }, dayAmount('sta', 30)), 60);  // and never over an hour
});

test('a hold is asked by the half minute, never under one', () => {
  const plank = { stat: 'cor' as const, unit: 'minutes' as const, scale: 0.03 };
  assert.equal(questGoal(plank, dayAmount('cor', 1)), 1);
  assert.equal(questGoal(plank, dayAmount('cor', 4)), 2.5);
  assert.equal(questGoal(plank, dayAmount('cor', 18)), 3.5);       // Core stops at 120 reps
});

test('a set is a fifth of the quest, and a weight is one for two sets and a half, or 15 times at least', () => {
  assert.deepEqual([5, 10, 30, 50, 60, 200].map(setSize), [1, 2, 6, 10, 10, 40]);
  assert.deepEqual([10, 50, 100].map(loadFor), [15, 25, 50]);
});

test('a cut is two thirds, and always under the goal', () => {
  const cut = (stat: 'str' | 'cor' | 'sta', unit: 'reps' | 'minutes', goal: number) => cutGoal({ stat, unit, goal });
  assert.deepEqual([cut('str', 'reps', 60), cut('str', 'reps', 10), cut('str', 'reps', 5)], [40, 7, 3]);
  assert.deepEqual([cut('sta', 'minutes', 15), cut('sta', 'minutes', 10)], [10, 7]);
  assert.deepEqual([cut('cor', 'minutes', 3), cut('cor', 'minutes', 1)], [2, 0.5]);
  for (let goal = 5; goal <= 400; goal += 5) assert.ok(cut('str', 'reps', goal) < goal);
});

test('levels, growth and slip', () => {
  assert.equal(xpToClear(1), 500);
  assert.equal(xpToClear(9), 1300);
  assert.deepEqual([statGain('str', 1), statGain('agi', 9), statGain('sta', 3)], [0.04, 0.04, 0.08]);
  assert.deepEqual([statGain('res', 1), statGain('res', 5)], [0.5, 0.1]);
  assert.equal(slipped(6, 0), 6);
  assert.ok(Math.abs(slipped(6, 24) / 6 - 0.85) < 0.01);
  assert.equal(slipped(1.05, 100), 1);
});

test('the exam opens when every stat clears the next bar', () => {
  const stats = { str: 6, cor: 5, agi: 4, sta: 4, res: 7 };
  assert.equal(openExam(stats, 'E'), 'D');
  assert.equal(openExam(stats, 'D'), null);
  assert.equal(openExam({ ...stats, res: 2 }, 'E'), null);
  assert.equal(openExam(stats, 'S'), null);
  assert.deepEqual([nextRank('E'), nextRank('S')], ['D', null]);
});
