// POST /functions/v1/today: the signed-in person's character and the day's quests, issued if they
// are not yet. On a rest day there are none.

import { serve, sql, todayOf } from '../_shared/server.ts';

serve(userId => sql.begin(tx => todayOf(tx, userId)));
