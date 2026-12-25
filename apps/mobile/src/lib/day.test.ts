// What Apple Health hands over, brought to what the game counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastOfEachDay, minutesOf, timed } from './day.ts';

const at = (time: string, day = '2026-12-14') => new Date(`${day}T${time}:00`);
const run = (from: string, to: string, minutes: number) => ({ from: at(from), to: at(to), minutes });

test('one weight a day, the last one, whatever order they come in', () => {
  const found = lastOfEachDay([{ at: at('21:00'), kg: 81.234 }, { at: at('07:00', '2026-12-15'), kg: 80.9 }, { at: at('07:10'), kg: 82 }]);
  assert.deepEqual(found, [{ day: '2026-12-14', kg: 81.23 }, { day: '2026-12-15', kg: 80.9 }]);
});

test('two runs add up, and one kept by the watch and by another app counts once', () => {
  assert.equal(minutesOf([]), 0);
  assert.equal(minutesOf([run('18:00', '18:20', 20), run('07:00', '07:15', 15)]), 35);
  assert.equal(minutesOf([run('07:00', '07:30', 28), run('07:01', '07:29', 27.5), run('07:29', '07:40', 10)]), 28, 'a third that overlaps the second is still the same outing');
  assert.equal(minutesOf([run('07:00', '07:30', 30), run('07:30', '07:45', 15)]), 45);
});

test('one timer at a time: starting another keeps the minutes of the first', () => {
  const t0 = at('10:00').getTime(), min = (n: number) => t0 + n * 60000;
  let c = timed({ day: '2026-12-14', at: { walk: 3 } }, 'walk', t0, t0);
  assert.deepEqual(c, { day: '2026-12-14', at: { walk: 3 }, since: { key: 'walk', from: t0 } });
  c = timed(c, 'plank', min(12) + 3000, min(12)); // a hold starts three seconds later
  assert.deepEqual([c.at, c.since], [{ walk: 15 }, { key: 'plank', from: min(12) + 3000 }]);
  assert.deepEqual(timed(c, 'plank', null, min(13) + 3000), { day: '2026-12-14', at: { walk: 15, plank: 1 }, when: { walk: min(12), plank: min(13) + 3000 }, since: null });
  const left = timed(c, 'plank', min(13), min(13) + 3000); // the screen closes and the timer goes on
  assert.equal(timed(left, 'plank', null, min(14)).at.plank, 2, 'what ran before is not counted again');
  assert.equal(timed(c, 'walk', min(12), min(12)).at.plank, 0, 'a hold that never began counts nothing');
});
