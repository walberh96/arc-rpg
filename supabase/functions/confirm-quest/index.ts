// POST /functions/v1/confirm-quest {questId, progress?}: "I did it", with what the device counted. Pays the
// quest's XP and its stat's progress, and the day's bonus when it is the fourth. A quest is paid once: the
// second confirmation is refused.

import { lockCharacter, log, numberOf, questOf, questsOf, Refusal, rules, saveState, serve, sql } from '../_shared/server.ts';

const STATUS = { 'no-quest': 404, 'already-confirmed': 409, 'under-goal': 422 } as const;

serve((userId, body) => sql.begin(async tx => {
  const { state, day } = await lockCharacter(tx, userId);
  const { quest, quests } = await questOf(tx, userId, day, body.questId);
  if (body.progress !== undefined) quest.progress = Math.min(quest.goal, numberOf(body.progress, 0, 1e6, 'progress'));

  const result = rules.confirmQuest(state, quests, quest.stat, day);
  if (!result.ok) throw new Refusal(STATUS[result.reason], result.reason);

  await tx`update public.quests set progress = goal, confirmed_at = now() where id = ${quest.id}`;
  await log(tx, userId, 'quest-confirmed', { quest: quest.workout, goal: quest.goal, unit: quest.unit, paid: result.paid });
  await saveState(tx, userId, state, result.character);
  return { paid: result.paid, character: result.character, quests: await questsOf(tx, userId, day) };
}));
