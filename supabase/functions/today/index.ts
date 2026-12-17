// POST /functions/v1/today: the signed-in person's character and the day's quests, issued if they
// are not yet. On a rest day there are none.

import { dateIn, ensureDay, lockCharacter, serve, sql } from '../_shared/server.ts';

serve(userId => sql.begin(async tx => {
  const { state, timezone, name } = await lockCharacter(tx, userId);
  const day = dateIn(timezone);
  const today = await ensureDay(tx, userId, state, day);
  return { day, name, rest: today.rest, character: today.state, quests: today.quests };
}));
