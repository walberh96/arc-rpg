// POST /functions/v1/today {timezone?, offset?}: the signed-in person's character and the day's quests, issued if
// they are not yet. On a rest day there are none. The phone says where it is, which decides what day it is.

import { serve, sql, timezoneOf, todayOf } from '../_shared/server.ts';

serve((userId, body) => sql.begin(async tx => {
  if (body.timezone !== undefined) {
    const timezone = timezoneOf(body.timezone, body.offset);
    await tx`update public.characters set timezone = ${timezone} where user_id = ${userId} and timezone <> ${timezone}`;
  }
  return await todayOf(tx, userId);
}));
