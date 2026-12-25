import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOX, HOW, draw, poseAt } from './howto.ts';
import { WORKOUTS } from './workouts.ts';

test('every workout says how it is done, and nothing else does', () => {
  assert.deepEqual(Object.keys(HOW).sort(), WORKOUTS.map(w => w.id).sort());
  for (const [id, how] of Object.entries(HOW)) {
    assert.equal(how.steps.length, 3, id);
    for (const text of [...how.steps, how.mistake]) assert.match(text, /^[A-Z0-9].*[.]$/, `${id}: ${text}`);
  }
});

test('every figure stays in its box, at each moment of its loop', () => {
  for (const [id, { figure }] of Object.entries(HOW)) {
    for (let t = 0; t < 12; t += 0.21) {
      const d = draw(figure, poseAt(figure, t));
      const numbers = [d.far, d.body, d.near].join('').match(/-?[\d.]+ -?[\d.]+/g)!;
      for (const [x, y] of numbers.map(p => p.split(' ').map(Number)))
        assert.ok(x > -2 && x < BOX.w + 2 && y > -8 && y < BOX.floor + 5, `${id} at ${t.toFixed(1)} s: ${x} ${y}`);
    }
  }
});
