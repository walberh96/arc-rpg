// POST /functions/v1/delete-account: deletes the signed-in person's account. Their sessions, character, quests,
// weights and System log go with it, by the tables' own cascade.

import { serve, sql } from '../_shared/server.ts';

serve(async userId => {
  await sql`delete from auth.users where id = ${userId}`;
  return { deleted: true };
});
