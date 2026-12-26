// What a phone counts and what Apple Health hands over, brought to what the game counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Quest, createCharacter, startDay } from '@rankborn/rules';
import { counted, isStale, lastOfEachDay, minutesOf, timed, unheard, whereabouts, withMine } from './day.ts';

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
  assert.deepEqual(timed(c, 'plank', null, min(13) + 3000), { day: '2026-12-14', at: { walk: 15, plank: 1 }, when: { walk: min(12), plank: min(13) + 3000 }, heard: {}, since: null });
  const left = timed(c, 'plank', min(13), min(13) + 3000); // the screen closes and the timer goes on
  assert.equal(timed(left, 'plank', null, min(14)).at.plank, 2, 'what ran before is not counted again');
  assert.equal(timed(c, 'walk', min(12), min(12)).at.plank, 0, 'a hold that never began counts nothing');
});

test('what this phone did and the server has not heard stands over its answer; what it has heard does not', () => {
  const { character, quests } = startDay(createCharacter({ test: { str: 60, cor: 50, agi: 35, sta: 15 }, restDays: [6] }, '2026-12-14'), '2026-12-14');
  const ids = quests.map((q, i) => ({ ...q, id: `q${i}` })), key = (i: number) => `q${i} ${quests[i].workout}`;
  const answer = (progress: number, over: Partial<Quest> = {}) => ({ day: '2026-12-14', character, quests: ids.map(q => ({ ...q, progress, ...over })) });
  const got = (t: ReturnType<typeof answer>) => t.quests.map(q => q.progress);

  let c = counted({ day: '2026-12-14', at: {} }, key(0), 7, 100); // counted here, and not sent yet
  assert.deepEqual(got(withMine(answer(5), unheard(c), [])), [7, 5, 5, 5]);
  c = { ...c, heard: { [key(0)]: 200 } }; // the server had it at 200
  assert.deepEqual(unheard(c), {}, 'nothing is left to send');
  assert.deepEqual(got(withMine(answer(5), unheard(c, 150), [])), [7, 5, 5, 5], 'an answer asked for before that is older than the count');
  assert.deepEqual(got(withMine(answer(5), unheard(c, 250), [])), [5, 5, 5, 5], 'one asked for after it knows better: the watch took a set back');
  c = counted(c, key(0), 3, 300); // a set taken back here is a count like any other
  assert.deepEqual([unheard(c), got(withMine(answer(5), unheard(c), []))], [{ [key(0)]: 3 }, [3, 5, 5, 5]]);
  assert.deepEqual(got(withMine(answer(0), { [key(0)]: 9999, 'q1 another': 4 }, [])), [quests[0].goal, 0, 0, 0], 'never over the goal, nor on the workout a swap brought');

  const waits = withMine(answer(0), {}, ['q2']).quests;
  assert.deepEqual(waits.map(q => q.waiting), [false, false, true, false]);
  assert.equal(waits[2].progress, quests[2].goal);
  const paid = withMine(answer(0, { confirmed: true }), { [key(0)]: 7 }, ['q2']);
  assert.deepEqual([got(paid), paid.quests.some(q => q.waiting)], [[0, 0, 0, 0], false], 'a confirmed quest is only the server\'s to say');
});

test('where the phone is, for a server that may not know its zone, and a day that is over there', () => {
  const was = process.env.TZ, now = new Date('2026-12-26T02:00:00Z');
  try {
    for (const [zone, offset, stale] of [['America/New_York', '-05:00', false], ['Asia/Tehran', '+03:30', true], ['America/St_Johns', '-03:30', false], ['UTC', '+00:00', true]] as const) {
      process.env.TZ = zone;
      assert.deepEqual([whereabouts(now), isStale({ day: '2026-12-25' }, now)], [{ timezone: zone, offset }, stale]);
    }
  } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});
