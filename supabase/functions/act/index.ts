// POST /functions/v1/act {action, ...}: what a person does besides confirming a quest. Each action runs the
// rules on the locked character and answers with the whole of today, as /today does.
//   place-point {stat}           a free point placed beside a stat
//   retest {stat, measured}      a stat measured again: it can rise, never fall
//   settings {name?, units?, heightCm?, limits?, gear?, restDays?}
//   weight {entries, source?}    the body weight of one or more days: [{day, kg}]
//   swap {questId, reason}       "I can't do this today": another workout for the day
//   cut {questId}                "It's too much for me today": two thirds of it
//   rest {on}                    a full rest begins or ends
//   exam-start                   the open exam, taken today
//   exam-task {index, got}       a task of it, with what was really managed

import {
  listOf, lockCharacter, log, logWeights, nameOf, numberOf, questOf, Refusal, rule, rules, saveState, serve, sql, todayOf, unitsOf,
} from '../_shared/server.ts';

const STATS = ['str', 'cor', 'agi', 'sta', 'res'];
const REASONS: rules.SwapReason[] = [...rules.LIMITS, 'gear', 'outside'];
const SETTINGS = ['name', 'units', 'heightCm', 'limits', 'gear', 'restDays'];

serve((userId, body) => sql.begin(async tx => {
  // Settle the day first, so every action sees today's quests and exam; then read the character as it is.
  await todayOf(tx, userId);
  const { state: c, day, profile } = await lockCharacter(tx, userId);

  switch (body.action) {
    case 'place-point': {
      if (!STATS.includes(body.stat as string)) throw new Refusal(422, 'bad-stat');
      await saveState(tx, userId, c, rule(() => rules.placePoint(c, body.stat as rules.Stat), 409, 'no-points'));
      await log(tx, userId, 'point-placed', { stat: body.stat });
      break;
    }
    case 'retest': {
      const stat = body.stat as rules.Measured;
      if (!rules.QUEST_STATS.includes(stat)) throw new Refusal(422, 'bad-stat');
      const n = numberOf(body.measured, 0, rules.TEST_MAX[stat], 'test'), next = rules.retest(c, stat, n, day);
      await log(tx, userId, 'retested', { stat, measured: n, before: c.stats[stat], after: next.stats[stat] });
      await saveState(tx, userId, c, next);
      break;
    }
    case 'settings': {
      if (body.name !== undefined) await tx`update public.characters set name = ${nameOf(body.name)} where user_id = ${userId}`;
      if (body.units !== undefined) await tx`update public.characters set units = ${unitsOf(body.units)} where user_id = ${userId}`;
      if (body.heightCm !== undefined) await tx`update public.characters set height_cm = ${numberOf(body.heightCm, 50, 300, 'height')} where user_id = ${userId}`;
      if (body.limits !== undefined || body.gear !== undefined || body.restDays !== undefined)
        await saveState(tx, userId, c, rule(() => rules.updateCharacter(c, {
          limits: body.limits === undefined ? undefined : listOf(body.limits, rules.LIMITS, 'limits'),
          gear: body.gear === undefined ? undefined : listOf(body.gear, rules.GEAR, 'gear'),
          restDays: body.restDays as number[] | undefined,
        }, day), 422, 'bad-rest-days'));
      await log(tx, userId, 'settings-changed', SETTINGS.filter(k => body[k] !== undefined));
      break;
    }
    case 'weight': {
      const source = body.source ?? 'app';
      if (source !== 'app' && source !== 'health') throw new Refusal(422, 'bad-source');
      if (!Array.isArray(body.entries) || body.entries.length < 1 || body.entries.length > 400) throw new Refusal(422, 'bad-weight');
      const entries = body.entries.map(e => {
        // A day of the calendar, up to today: "2026-02-31" does not come back as it went in.
        if (typeof e?.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.day) || e.day > day || rules.addDays(e.day, 0) !== e.day) throw new Refusal(422, 'bad-day');
        return { day: e.day, kg: numberOf(e.kg, 20, 500, 'weight') };
      });
      await logWeights(tx, userId, entries, source);
      if (source === 'app') await log(tx, userId, 'weight-logged', entries[0]);
      break;
    }
    case 'swap': {
      if (!REASONS.includes(body.reason as rules.SwapReason)) throw new Refusal(422, 'bad-reason');
      const { quest } = await questOf(tx, userId, day, body.questId);
      const swapped = rules.swapQuest(c, quest, body.reason as rules.SwapReason, day);
      if (!swapped) throw new Refusal(409, 'no-swap');
      await tx`update public.quests set workout = ${swapped.workout}, unit = ${swapped.unit}, goal = ${swapped.goal}, progress = 0, cut = false,
        reasons = ${swapped.reasons!}, swapped_from = coalesce(swapped_from, ${quest.workout}) where id = ${quest.id}`;
      await log(tx, userId, 'quest-swapped', { from: quest.workout, to: swapped.workout, reason: body.reason });
      break;
    }
    case 'cut': {
      const { quest } = await questOf(tx, userId, day, body.questId);
      const cut = rules.cutQuest(quest);
      if (!cut) throw new Refusal(409, 'no-cut');
      await tx`update public.quests set goal = ${cut.goal}, progress = ${cut.progress}, cut = true where id = ${quest.id}`;
      await log(tx, userId, 'quest-cut', { quest: quest.workout, unit: quest.unit, from: quest.goal, to: cut.goal });
      break;
    }
    case 'rest': {
      if (typeof body.on !== 'boolean') throw new Refusal(422, 'bad-rest');
      await saveState(tx, userId, c, rule(() => (body.on ? rules.startRest(c, day) : rules.endRest(c, day)), 409, 'no-rest'));
      await log(tx, userId, body.on ? 'rest-started' : 'rest-ended', { since: c.resting ?? day });
      break;
    }
    case 'exam-start': {
      const next = rule(() => rules.startExam(c, day, profile.weightKg), 409, 'no-exam');
      await saveState(tx, userId, c, next);
      await log(tx, userId, 'exam-started', { rank: next.exam!.rank, tasks: next.exam!.tasks });
      break;
    }
    case 'exam-task': {
      const index = numberOf(body.index, 0, 9, 'index'), got = numberOf(body.got, 0, 1000, 'got');
      const r = rule(() => rules.examTask(c, day, index, got), 409, 'no-exam');
      const { rank, tasks } = c.exam!, { stat, workout, unit, target } = tasks[index];
      await log(tx, userId, `exam-${r.outcome}`, { rank, stat, workout, unit, target, got });
      await saveState(tx, userId, c, r.character);
      break;
    }
    default:
      throw new Refusal(422, 'bad-action');
  }
  return await todayOf(tx, userId);
}));
