import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromScale, openExam, questGoal, slipOnIdleDay, statGain, toScale, xpToClear } from './scale.ts';

test('one scale for every stat: the rank bars line up', () => {
  assert.equal(toScale('str', 30), 3);   // D
  assert.equal(toScale('agi', 40), 5);   // C
  assert.equal(toScale('sta', 30), 8);   // B
  assert.equal(toScale('cor', 180), 18); // S
});

test('between two rows the number moves in a straight line, rounded down', () => {
  assert.equal(toScale('str', 60), 6);
  assert.equal(toScale('agi', 35), 4);
  assert.equal(toScale('sta', 15), 4);
  assert.equal(toScale('str', 59), 5);
});

test('a stat is never under 1, and stops at the S bar', () => {
  assert.equal(toScale('str', 0), 1);
  assert.equal(toScale('str', 400), 18);
});

test('fromScale is what the body does', () => {
  assert.equal(fromScale('str', 6), 60);
  assert.equal(fromScale('sta', 4), 15);
});

test('the quest follows the stat', () => {
  assert.equal(questGoal('str', 6), 120);      // twice 60 push-ups in one go
  assert.equal(questGoal('str', 6, 0.5), 60);  // pike push-ups
  assert.equal(questGoal('sta', 4), 15);       // minutes
  assert.equal(questGoal('sta', 1), 10);       // never under 10
  assert.equal(questGoal('cor', 1, 0.3), 10);
});

test('levels, growth and slip', () => {
  assert.equal(xpToClear(1), 500);
  assert.equal(xpToClear(9), 1300);
  assert.equal(statGain(1), 0.5);
  assert.equal(Math.round(statGain(6) * 100), 8);
  assert.deepEqual([7, 8, 14, 15].map(slipOnIdleDay), [0, 0.1, 0.1, 0.2]);
});

test('the exam opens when every stat clears the next bar', () => {
  const stats = { str: 6, cor: 5, agi: 4, sta: 4, res: 7 };
  assert.equal(openExam(stats, 'E'), 'D');
  assert.equal(openExam(stats, 'D'), null);
  assert.equal(openExam({ ...stats, res: 2 }, 'E'), null);
  assert.equal(openExam(stats, 'S'), null);
});
