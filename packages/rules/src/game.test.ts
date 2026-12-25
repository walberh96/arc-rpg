import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type Character, type Quest, confirmQuest, createCharacter, cutQuest, endRest, isRestDay, issueQuests, nextUnlocks, placePoint, retest,
  startDay, startRest, swapQuest, swapReasons, updateCharacter,
} from './game.ts';
import { bodyAt } from './exam.ts';
import { GEAR, WORKOUTS, addDays, canDo, getWorkout, poolFor } from './workouts.ts';

const MON = '2026-12-14', TUE = '2026-12-15', WED = '2026-12-16', SUN = '2026-12-20';
const TEST = { str: 60, cor: 50, agi: 35, sta: 15, res: 7 };
/** Past the first days, so the quests ask for all of it. */
const warm = (over: Partial<Character> = {}): Character => ({ ...createCharacter({ test: TEST, restDays: [6] }, MON), trained: 9, ...over });
const amount = (q: Quest) => q.goal / getWorkout(q.workout)!.scale;

/** Confirms every quest of a day; a timed quest is first brought to its goal. */
function clearDay(c: Character, quests: Quest[], date: string) {
  let last;
  for (const q of quests) {
    last = confirmQuest(c, quests.map(x => (x.stat === q.stat ? { ...x, progress: x.goal } : x)), q.stat, date);
    assert.ok(last.ok);
    ({ character: c, quests } = last);
  }
  return { character: c, quests, last: last! };
}

test('a character starts from its test, with what the body did kept beside the number', () => {
  const c = createCharacter({ test: { ...TEST, str: 64 }, restDays: [6] }, MON);
  assert.deepEqual(c.stats, { str: 6, cor: 5, agi: 4, sta: 4, res: 7 });
  assert.ok(Math.abs(c.progress.str - 0.4) < 1e-9, '64 push-ups are 6 and four tenths');
  assert.deepEqual(c.tests.str, { n: 64, day: MON, workout: 'pushups', over: 0 });
  assert.deepEqual(c.start, c.stats);
  const untested = createCharacter({}, MON);
  assert.deepEqual([untested.stats, untested.tests], [{ str: 1, cor: 1, agi: 1, sta: 1, res: 1 }, {}]);
  assert.throws(() => createCharacter({ restDays: [] }, MON), RangeError);
  assert.throws(() => createCharacter({ restDays: [0, 1, 2] }, MON), RangeError);
});

test('one quest per stat, two days in a row differ, and a rest day has none', () => {
  const a = issueQuests(warm(), MON), b = issueQuests(warm(), TUE);
  assert.deepEqual(a.map(q => q.stat), ['str', 'cor', 'agi', 'sta']);
  assert.ok(a.every((q, i) => q.workout !== b[i].workout));
  assert.deepEqual(issueQuests(warm(), SUN), []);
});

test('a measured stat sizes its quest; an unmeasured one uses the tier, workouts included', () => {
  for (let n = 0; n < 6; n++) for (const q of issueQuests(warm(), addDays(MON, n))) {
    // Strength 6 is 60 in one go, so 120 a day before the workout's scale. Stamina 4 is 15 minutes.
    const day = { str: 120, cor: 100, agi: 70, sta: 15 }[q.stat], wk = getWorkout(q.workout)!;
    const step = q.unit === 'reps' ? 5 : q.stat === 'sta' ? 1 : 0.5;
    assert.ok(Math.abs(q.goal - day * wk.scale) <= step / 2 + 1e-9, `${q.workout} ${q.goal}`);
  }
  const standard = { ...createCharacter({ tier: 'standard' }, MON), trained: 9 };
  for (const q of issueQuests(standard, MON)) {
    if (q.unit === 'reps') assert.ok(Math.abs(amount(q) - 50) <= 2.5 / getWorkout(q.workout)!.scale);
    assert.ok(getWorkout(q.workout)!.from <= 3);
  }
});

test('the first training days ease in, and today does not change while it is confirmed', () => {
  let c = createCharacter({ test: TEST, restDays: [6] }, MON);
  const share: number[] = [];
  for (let n = 0; n < 6; n++) {
    const date = addDays(MON, n), day = startDay(c, date), sta = day.quests[3];
    share.push(sta.goal / getWorkout(sta.workout)!.scale);
    c = confirmQuest(day.character, day.quests, 'str', date).ok ? (confirmQuest(day.character, day.quests, 'str', date) as { character: Character }).character : c;
    assert.equal(issueQuests(c, date)[3].goal, sta.goal);
  }
  // 60, 70, 80, 90 and 100% of 15 minutes before the workout's scale, never under 10
  assert.ok([10, 10.5, 12, 13.5, 15, 15].every((n, i) => Math.abs(share[i] - n) <= 0.5), `${share}`);
});

test('a confirmed quest pays 100 XP and moves its stat; the character passed in is not changed', () => {
  const c = warm(), quests = issueQuests(c, MON);
  const r = confirmQuest(c, quests, 'str', MON);
  assert.ok(r.ok);
  assert.deepEqual([r.paid.xp, r.paid.statGain, r.paid.statRose], [100, 0.04, null]);
  assert.deepEqual([r.character.xp, r.character.progress.str], [100, 0.04]);
  assert.deepEqual([r.quests[0].confirmed, r.quests[0].progress], [true, r.quests[0].goal]); // reps are confirmed outright
  assert.equal(c.xp, 0);
});

test('nothing is paid twice, and a timed quest must reach its goal', () => {
  const c = warm(), quests = issueQuests(c, MON);
  const once = confirmQuest(c, quests, 'str', MON);
  assert.ok(once.ok);
  assert.deepEqual(confirmQuest(once.character, once.quests, 'str', MON), { ok: false, reason: 'already-confirmed' });
  assert.deepEqual(confirmQuest(c, quests, 'sta', MON), { ok: false, reason: 'under-goal' });
  assert.deepEqual(confirmQuest(c, [], 'sta', MON), { ok: false, reason: 'no-quest' });
});

test('the fourth confirmation clears the day: the bonus, Resolve, the streak and the longest one', () => {
  const c = warm();
  const { character, last } = clearDay(c, issueQuests(c, MON), MON);
  assert.ok(last.ok && last.paid.day);
  assert.equal(last.paid.xp, 300);
  assert.equal(last.paid.day.streak, 1);
  assert.deepEqual([character.streak, character.best, character.lastCleared], [1, 1, MON]);
  assert.deepEqual([character.level, character.xp, character.points], [2, 100, 3]); // 600 XP: level 1 takes 500
  assert.ok(character.progress.res > 0);
});

test('a placed point sits beside the stat and pays 2 XP on its quest, or on the day when it is on Resolve', () => {
  const c = placePoint(placePoint(warm({ points: 2 }), 'str'), 'res');
  assert.deepEqual([c.points, c.placed.str, c.placed.res, c.stats.str], [0, 1, 1, 6]);
  assert.throws(() => placePoint(c, 'agi'), RangeError);
  const first = confirmQuest(c, issueQuests(c, MON), 'str', MON);
  assert.ok(first.ok && first.paid.xp === 102);
  const { last } = clearDay(c, issueQuests(c, MON), MON);
  assert.ok(last.ok && last.paid.day?.xp === 202 && last.paid.xp === 302);
});

test('a stat gains a point when its progress crosses 1, which can unlock a workout; a streak mark pays 5 points', () => {
  const c = warm({ stats: { str: 3, cor: 5, agi: 4, sta: 4, res: 7 }, progress: { str: 0.97, cor: 0, agi: 0, sta: 0, res: 0 }, streak: 6, best: 6, lastCleared: '2026-12-12' });
  const first = confirmQuest(c, issueQuests(c, MON), 'str', MON);
  assert.ok(first.ok);
  assert.deepEqual([first.paid.statRose, first.character.stats.str], [4, 4]);
  assert.deepEqual(first.paid.unlocked, ['pikepush', 'singlebridge'], 'pull-ups need a bar this person does not have');
  const { character, last } = clearDay(c, issueQuests(c, MON), MON);
  assert.ok(last.ok && last.paid.day?.streakMark);
  assert.deepEqual([character.streak, character.points], [7, 3 + 5]); // one level and the 7-day mark
});

test('a missed training day ends the streak; a rest day does not', () => {
  const c = warm({ streak: 5, best: 9, lastCleared: MON });
  assert.equal(startDay(c, TUE).character.streak, 5); // the next day
  assert.equal(startDay(c, WED).streakLost, 5); // Tuesday was a training day and was not cleared
  assert.deepEqual([startDay(c, WED).character.streak, startDay(c, WED).character.best], [0, 9]);
  const sat = { ...c, lastCleared: '2026-12-19' }; // Saturday cleared, Sunday is the rest day
  assert.equal(startDay(sat, '2026-12-21').character.streak, 5);
  assert.equal(startDay(sat, '2026-12-21').quests.length, 4);
});

test('after 7 idle training days every stat slips a little each day, once, never under 1, and the quests ease in again', () => {
  const c = warm({ lastActive: MON });
  const at = (n: number) => startDay(c, addDays(MON, n));
  assert.equal(at(8).slippedDays, 0);
  // 10 calendar days later, one of them a Sunday: 8 idle training days between, so one day of slip.
  const later = at(10);
  assert.equal(later.slippedDays, 1);
  assert.ok(Math.abs(later.character.stats.str + later.character.progress.str - 6 * (149 / 150)) < 1e-9);
  assert.equal(startDay(later.character, addDays(MON, 10)).slippedDays, 0, 'a day slips once');
  assert.equal(later.character.trained, 0);
  assert.equal(later.quests[3].goal, 10); // 60% of 15 minutes is under the floor
  const month = at(35).character;
  assert.ok(month.stats.str + month.progress.str > 6 * 0.85, 'about a tenth in a month');
  assert.deepEqual(startDay(createCharacter({ restDays: [6] }, MON), addDays(MON, 60)).character.stats, { str: 1, cor: 1, agi: 1, sta: 1, res: 1 });
  const back = confirmQuest(later.character, later.quests, 'str', addDays(MON, 10));
  assert.ok(back.ok && back.character.slipped === 0 && back.character.lastActive === addDays(MON, 10) && back.character.trained === 1);
});

test('away after a lower re-test, the number and what the body did fall by the same share', () => {
  const c = retest(warm({ stats: { str: 12, cor: 5, agi: 4, sta: 4, res: 7 }, lastActive: MON }), 'str', 40, MON), was = bodyAt(c, 'str');
  const back = startDay(c, addDays(MON, 60)).character, share = (back.stats.str + back.progress.str) / 12;
  assert.ok(was === 4 && share < 0.8 && Math.abs(bodyAt(back, 'str') - was * share) < 1e-9, `${bodyAt(back, 'str')}`);
  assert.equal(c.tests.str!.over, 8, 'the character passed in is not changed');
});

test('a full rest pauses the quests and holds the streak until it ends; the body still slips', () => {
  const c = startRest(warm({ streak: 12, lastCleared: MON, lastActive: MON }), TUE);
  assert.throws(() => startRest(c, TUE), RangeError);
  const later = startDay(c, addDays(MON, 21));
  assert.deepEqual([later.quests, later.streakLost, later.character.streak], [[], null, 12]);
  assert.ok(later.slippedDays > 0);
  assert.deepEqual(confirmQuest(c, issueQuests(warm(), TUE), 'str', TUE), { ok: false, reason: 'no-quest' });
  const day = addDays(MON, 21), back = startDay(endRest(later.character, day), day);
  assert.deepEqual([back.quests.length, back.streakLost, back.character.streak, back.character.resting], [4, null, 12, null]);
  assert.equal(startDay(back.character, addDays(MON, 23)).streakLost, 12, 'a day missed after the rest ends it');
  assert.equal(endRest(startRest(c.resting ? { ...c, resting: null } : c, TUE), TUE).lastCleared, MON);
});

test('settings change limits, gear and rest days, with the same checks as at creation', () => {
  const c = updateCharacter(warm(), { limits: ['run'], gear: ['pullup'], restDays: [6, 5] }, MON);
  assert.deepEqual([c.limits, c.gear, c.restDays], [['run'], ['pullup'], [5, 6]]);
  for (const bad of [[], [1, 2, 3], [7], ['0'], 5, true, {}]) assert.throws(() => updateCharacter(c, { restDays: bad as number[] }, MON), RangeError);
});

test('a change of rest days counts from tomorrow: today stays as it began, and the days behind keep theirs', () => {
  const NEXT_MON = addDays(SUN, 1), NEXT_TUE = addDays(SUN, 2);
  const sat = warm({ streak: 12, best: 12, lastCleared: addDays(SUN, -1), lastActive: addDays(SUN, -1) }); // Sunday is the rest day
  // Moved to Monday on the Sunday itself: it stays a rest day, and so is the Monday that comes.
  const onSunday = updateCharacter(sat, { restDays: [0] }, SUN);
  assert.deepEqual([SUN, NEXT_MON, NEXT_TUE].map(d => issueQuests(onSunday, d).length), [0, 0, 4]);
  assert.deepEqual([startDay(onSunday, NEXT_TUE).character.streak, startDay(onSunday, addDays(SUN, 3)).streakLost], [12, 12]);
  // Moved on the Monday, with its quests open: they are still the day's, and the Sunday that was rested is not a day missed.
  const onMonday = updateCharacter(startDay(sat, NEXT_MON).character, { restDays: [0] }, NEXT_MON);
  assert.deepEqual([isRestDay(onMonday, NEXT_MON), isRestDay(onMonday, addDays(NEXT_MON, 7)), isRestDay(onMonday, addDays(SUN, 7))], [false, true, false]);
  assert.deepEqual(issueQuests(onMonday, NEXT_MON), issueQuests(sat, NEXT_MON));
  assert.equal(startDay(clearDay(onMonday, issueQuests(onMonday, NEXT_MON), NEXT_MON).character, NEXT_TUE).character.streak, 13);
  assert.equal(startDay(onMonday, NEXT_TUE).streakLost, 12, 'and the Monday that was not cleared is');
  // The rotation goes on where it was, through any number of changes, and the last one of a day is the one that counts.
  const twice = updateCharacter(updateCharacter(onMonday, { restDays: [2, 3] }, NEXT_MON), { restDays: [5] }, addDays(NEXT_TUE, 1));
  assert.deepEqual([twice.restBefore?.length, isRestDay(twice, addDays(NEXT_TUE, 1)), isRestDay(twice, addDays(NEXT_TUE, 2))], [2, true, false]);
  const pool = poolFor('sta', twice, bodyAt(twice, 'sta')).map(wk => wk.id), order = Array.from({ length: 9 }, (_, n) => issueQuests(twice, addDays(NEXT_MON, n))[3]?.workout).filter(Boolean);
  assert.deepEqual(order, order.map((_, n) => pool[(pool.indexOf(order[0]) + n) % pool.length]));
});

test("I can't do this today: another workout for the stat that the reason does not rule out", () => {
  const c = warm();
  const run: Quest = { stat: 'sta', workout: 'run', unit: 'minutes', goal: 15, progress: 3, confirmed: false, cut: false };
  assert.deepEqual(swapReasons('run'), ['run', 'knees', 'back', 'stand', 'outside']);
  assert.deepEqual(swapReasons('leglifts'), ['legs']);
  assert.deepEqual(swapReasons('squats'), ['knees', 'stand']);
  const indoors = swapQuest(c, run, 'outside', MON)!, wk = getWorkout(indoors.workout)!;
  assert.ok(!wk.outdoor && wk.pool === 0, wk.id);
  assert.deepEqual([indoors.progress, indoors.goal], [0, Math.round(15 * wk.scale)]);
  assert.ok(!getWorkout(swapQuest(c, run, 'stand', MON)!.workout)!.needs.includes('stand'));
  assert.equal(swapQuest(c, run, 'gear', MON), null, 'the run needs no gear');
  assert.equal(swapQuest(c, { ...run, confirmed: true }, 'outside', MON), null);
  assert.deepEqual(c.limits, [], 'the lasting limits do not change');
});

test('swapped again, a quest keeps the reasons already given; and the lasting limits hold in every swap', () => {
  for (const wk of WORKOUTS) for (const limits of [[], ['hands' as const], ['floor' as const, 'push' as const]]) {
    const c = warm({ limits, gear: GEAR, stats: { str: 5, cor: 5, agi: 5, sta: 5, res: 5 } });
    if (!canDo(c, wk)) continue;
    const quest: Quest = { stat: wk.stat, workout: wk.id, unit: wk.unit, goal: 20, progress: 0, confirmed: false, cut: false };
    for (const first of swapReasons(wk.id)) {
      const once = swapQuest(c, quest, first, MON)!;
      for (const second of swapReasons(once.workout)) {
        const twice = swapQuest(c, once, second, MON)!;
        assert.deepEqual(twice.reasons, [first, second]);
        assert.ok(canDo(c, getWorkout(twice.workout)!) && !swapReasons(twice.workout).some(r => r === first || r === second), `${wk.id}, ${first}: ${once.workout}, ${second}: ${twice.workout}`);
      }
    }
  }
});

test('knees or a back that hurt are never sent to jump or run instead', () => {
  for (const sore of ['knees', 'back'] as const) for (const wk of WORKOUTS.filter(x => swapReasons(x.id).includes(sore)))
    for (const n of [1, 3, 8, 18]) {
      const c = warm({ stats: { str: n, cor: n, agi: n, sta: n, res: n } });
      const other = swapQuest(c, { stat: wk.stat, workout: wk.id, unit: wk.unit, goal: 20, progress: 0, confirmed: false, cut: false }, sore, MON);
      const { needs } = getWorkout(other!.workout)!;
      assert.ok(!needs.some(x => [sore, 'impact', 'run'].includes(x)), `${wk.id} at ${n} became ${other!.workout}`);
    }
});

test("it's too much today: cut once to two thirds, paid in full, and the stat stays", () => {
  const c = warm(), quests = issueQuests(c, MON), cut = cutQuest({ ...quests[0], progress: quests[0].goal - 5 })!;
  assert.ok(cut.goal < quests[0].goal && cut.progress === cut.goal);
  assert.equal(cutQuest(cut), null);
  const r = confirmQuest(c, [cut, ...quests.slice(1)], 'str', MON);
  assert.ok(r.ok);
  assert.deepEqual([r.paid.xp, r.paid.statGain, r.character.progress.str], [100, 0, 0]);
});

test('what comes next: a level, a streak mark, the rank and a workout for each stat', () => {
  const next = nextUnlocks(warm({ xp: 380, streak: 5 }));
  assert.deepEqual(next.slice(0, 2), [{ kind: 'level', level: 2, xp: 120 }, { kind: 'streak', mark: 7, days: 2 }]);
  assert.deepEqual(next[2], { kind: 'rank', rank: 'D', short: [] });
  assert.deepEqual(next[3], { kind: 'workout', stat: 'str', workout: 'hindupush', at: 7 });
  const sore = nextUnlocks(warm({ limits: ['hands'] }));
  assert.ok(!sore.some(u => u.kind === 'workout' && u.stat === 'str'), 'push-ups say nothing about these: Strength is measured again first');
});

test('a year of six days a week: what is issued starts gently, never jumps, and the level keeps coming', () => {
  let c = createCharacter({ test: { str: 10, cor: 10, agi: 10, sta: 3, res: 3 }, restDays: [6] }, MON);
  const most: Record<string, number> = {}, pushups: Record<number, number> = {};
  for (let n = 0; n < 364; n++) {
    const date = addDays(MON, n), started = startDay(c, date);
    c = started.character;
    for (const q of started.quests) {
      // The workouts rotate and the amount behind them does not: what this goal says of it, give or take its rounding.
      // The least a quest asks says "at most", and the hour that is the most says "at least".
      const { scale } = getWorkout(q.workout)!, step = q.unit === 'reps' ? 5 : q.stat === 'sta' ? 1 : 0.5;
      const least = q.goal === (q.unit === 'reps' || q.stat === 'sta' ? 10 : 1) ? 0 : (q.goal - step / 2) / scale, last = most[q.stat] ?? Infinity;
      assert.ok(least - last <= (q.stat === 'sta' ? 1 : 5), `day ${n}: ${q.goal} ${q.workout} is ${least} at least, after ${last} at most`);
      most[q.stat] = q.unit === 'minutes' && q.goal === 60 ? Infinity : (q.goal + step / 2) / scale;
      if (q.workout === 'pushups') pushups[n] = q.goal;
    }
    if (started.quests.length) c = clearDay(c, started.quests, date).character;
  }
  const by = (day: number) => pushups[Math.max(...Object.keys(pushups).map(Number).filter(n => n <= day))];
  assert.ok(by(40) <= 50 && by(130) >= 90 && by(363) === 200, `${JSON.stringify(pushups)}`);
  assert.ok(c.level > 50 && c.streak === 312, `level ${c.level}`);
});
