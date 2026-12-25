// POST /functions/v1/delete-account: deletes the signed-in person's account. Their character, quests, weights
// and System log go with it, by the tables' own cascade.

import { serve } from '../_shared/server.ts';

serve(async userId => {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/admin/users/${userId}`, {
    method: 'DELETE', headers: { authorization: `Bearer ${key}`, apikey: key },
  });
  if (!res.ok) throw new Error(`deleting the account answered ${res.status}`);
  return { deleted: true };
});
