// What the functions answer when the auth server is in trouble, which the end-to-end check cannot cause.
// Run by pnpm test:server, with Deno.

import assert from 'node:assert/strict';

Deno.env.set('SUPABASE_URL', 'http://auth.invalid');
Deno.env.set('SUPABASE_DB_URL', 'postgres://nobody@127.0.0.1:1/none');
let auth: () => Promise<Response>, handler: (req: Request) => Promise<Response>;
globalThis.fetch = () => auth();
Deno.serve = ((h: typeof handler) => { handler = h; }) as never;
(await import('./server.ts')).serve(userId => Promise.resolve({ userId }));

Deno.test('an auth server that is down or busy is "try again", never "not signed in", which would end a good session', async () => {
  const says = async (answer: typeof auth) => {
    auth = answer;
    const res = await handler(new Request('http://x', { method: 'POST' }));
    return [res.status, await res.json()];
  };
  for (const status of [429, 500, 502, 503]) assert.deepEqual(await says(() => Promise.resolve(new Response('{}', { status }))), [503, { error: 'try-again' }]);
  assert.deepEqual(await says(() => Promise.reject(new TypeError('connection refused'))), [503, { error: 'try-again' }]);
  assert.deepEqual(await says(() => Promise.resolve(new Response('{}', { status: 403 }))), [401, { error: 'not-signed-in' }]);
  assert.deepEqual(await says(() => Promise.resolve(Response.json({ id: 'someone' }))), [200, { userId: 'someone' }]);
});
