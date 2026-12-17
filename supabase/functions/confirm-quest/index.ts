// POST /functions/v1/confirm-quest {questId}: "I did it". Pays the quest's XP and its stat's progress,
// and the day's bonus when it is the fourth. A quest is paid once: the second confirmation is refused.

import { dateIn, lockCharacter, log, questsOf, Refusal, rules, saveState, serve, sql } from '../_shared/server.ts';

const STATUS = { 'no-quest': 404, 'already-confirmed': 409, 'under-goal': 422 } as const;

serve((userId, body) => sql.begin(async tx => {
  if (typeof body.questId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.questId)) throw new Refusal(422, 'bad-quest-id');
  const { state, timezone } = await lockCharacter(tx, userId);
  // Only the person's own quest is found: someone else's answers as if it did not exist.
  const [quest] = await tx`select stat, to_char(day, 'YYYY-MM-DD') as day from public.quests where id = ${body.questId} and user_id = ${userId}`;
  if (!quest) throw new Refusal(404, 'no-quest');
  if (quest.day !== dateIn(timezone)) throw new Refusal(409, 'day-closed');

  const quests = await questsOf(tx, userId, quest.day);
  const result = rules.confirmQuest(state, quests, quest.stat, quest.day);
  if (!result.ok) throw new Refusal(STATUS[result.reason], result.reason);

  await tx`update public.quests set progress = goal, confirmed_at = now() where id = ${body.questId}`;
  await saveState(tx, userId, result.character);
  await log(tx, userId, 'quest-confirmed', { quest: quests.find(q => q.id === body.questId)!.workout, paid: result.paid });
  return { paid: result.paid, character: result.character, quests: await questsOf(tx, userId, quest.day) };
}));
