// POST /functions/v1/act {action, ...}: what a person does besides confirming a quest. Each action runs the
// rules on the locked character and answers with the whole of today, as /today does.
//   place-point {stat}           a free point placed beside a stat
//   retest {stat, measured}      a stat measured again: it can rise, never fall
//   settings {name?, units?, heightCm?, weightKg?, limits?, gear?, restDays?}
//   swap {questId, reason}       "I can't do this today": another workout for the day
//   exam-start                   the open exam, taken today
//   exam-task {index, got?}      a task done, or what was really managed

import { dateIn, GEAR, LIMITS, listOf, lockCharacter, log, positive, questsOf, Refusal, rules, saveState, serve, sql, TEST_MAX, todayOf } from '../_shared/server.ts';

const STATS = ['str', 'cor', 'agi', 'sta', 'res'];
const MEASURED = ['str', 'cor', 'agi', 'sta'];
const REASONS = [...LIMITS, 'gear', 'outside'];

// Turns the rules' RangeError (no points, no exam, bad rest days) into a refusal.
const rule = <T>(f: () => T, reason: string): T => {
  try { return f(); } catch (e) { if (e instanceof RangeError) throw new Refusal(409, reason); throw e; }
};

serve((userId, body) => sql.begin(async tx => {
  // Settle the day first, so every action sees today's quests and exam; then read the character as it is.
  await todayOf(tx, userId);
  const { state: c, timezone, profile } = await lockCharacter(tx, userId);
  const day = dateIn(timezone);

  switch (body.action) {
    case 'place-point': {
      if (!STATS.includes(body.stat as string)) throw new Refusal(422, 'bad-stat');
      await saveState(tx, userId, rule(() => rules.placePoint(c, body.stat as rules.Stat), 'no-points'));
      await log(tx, userId, 'point-placed', { stat: body.stat });
      break;
    }
    case 'retest': {
      const stat = body.stat as rules.Measured;
      if (!MEASURED.includes(stat)) throw new Refusal(422, 'bad-stat');
      const n = body.measured;
      if (typeof n !== 'number' || !(n >= 0 && n <= TEST_MAX[stat])) throw new Refusal(422, 'bad-test');
      const next = rules.retest(c, stat, n, day);
      await saveState(tx, userId, next);
      await log(tx, userId, 'retested', { stat, measured: n, before: c.stats[stat], after: next.stats[stat] });
      break;
    }
    case 'settings': {
      if (body.name !== undefined) {
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        if (name.length < 1 || name.length > 24) throw new Refusal(422, 'bad-name');
        await tx`update public.characters set name = ${name} where user_id = ${userId}`;
      }
      if (body.units !== undefined) {
        if (body.units !== 'imperial' && body.units !== 'metric') throw new Refusal(422, 'bad-units');
        await tx`update public.characters set units = ${body.units} where user_id = ${userId}`;
      }
      if (body.heightCm !== undefined) await tx`update public.characters set height_cm = ${positive(body.heightCm, 300, 'height')} where user_id = ${userId}`;
      if (body.weightKg !== undefined) await tx`update public.characters set weight_kg = ${positive(body.weightKg, 500, 'weight')} where user_id = ${userId}`;
      if (body.limits !== undefined || body.gear !== undefined || body.restDays !== undefined) {
        const next = rule(() => rules.updateCharacter(c, {
          limits: body.limits === undefined ? undefined : listOf(body.limits, LIMITS, 'limits') as rules.Limit[],
          gear: body.gear === undefined ? undefined : listOf(body.gear, GEAR, 'gear') as rules.Gear[],
          restDays: body.restDays as number[] | undefined,
        }), 'bad-rest-days');
        await saveState(tx, userId, next);
      }
      await log(tx, userId, 'settings-changed', Object.keys(body).filter(k => k !== 'action'));
      break;
    }
    case 'swap': {
      if (typeof body.questId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.questId)) throw new Refusal(422, 'bad-quest-id');
      if (!REASONS.includes(body.reason as string)) throw new Refusal(422, 'bad-reason');
      const quest = (await questsOf(tx, userId, day)).find(q => q.id === body.questId);
      if (!quest) throw new Refusal(404, 'no-quest');
      const swapped = rules.swapQuest(c, quest, body.reason as rules.SwapReason, day);
      if (!swapped) throw new Refusal(409, 'no-swap');
      await tx`update public.quests set workout = ${swapped.workout}, unit = ${swapped.unit}, goal = ${swapped.goal}, progress = 0,
        swapped_from = coalesce(swapped_from, ${quest.workout}) where id = ${quest.id}`;
      await log(tx, userId, 'quest-swapped', { from: quest.workout, to: swapped.workout, reason: body.reason });
      break;
    }
    case 'exam-start': {
      const next = rule(() => rules.startExam(c, day, profile.weightKg), 'no-exam');
      await saveState(tx, userId, next);
      await log(tx, userId, 'exam-started', { rank: next.exam!.rank, tasks: next.exam!.tasks });
      break;
    }
    case 'exam-task': {
      const index = body.index, got = body.got;
      if (typeof index !== 'number' || !Number.isInteger(index)) throw new Refusal(422, 'bad-index');
      if (got !== undefined && (typeof got !== 'number' || !(got >= 0 && got <= 1000))) throw new Refusal(422, 'bad-got');
      const r = rule(() => rules.examTask(c, day, index, got as number | undefined), 'no-exam');
      await saveState(tx, userId, r.character);
      await log(tx, userId, `exam-${r.outcome}`, { rank: c.exam!.rank, index, got });
      break;
    }
    default:
      throw new Refusal(422, 'bad-action');
  }
  return await todayOf(tx, userId);
}));
