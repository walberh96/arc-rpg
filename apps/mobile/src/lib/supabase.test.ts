// What an outage does to the session: nothing. Only the auth server's own "no" signs anybody out, because an anonymous
// character has no other way back. The app's own module, with a stand-in for the phone and for Supabase: `pnpm test`.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { registerHooks } from 'node:module';

const PHONE: Record<string, string> = {
  'expo-sqlite/localStorage/install': '',
  'expo-network': 'export const getNetworkStateAsync = async () => ({ isConnected: globalThis.connected });',
  'react-native': 'export const AppState = { addEventListener() {} };',
};
registerHooks({ resolve: (name, context, next) => (name in PHONE ? { url: `data:text/javascript,${encodeURIComponent(PHONE[name])}`, format: 'module', shortCircuit: true } : next(name, context)) });

type Answer = (req: IncomingMessage, res: ServerResponse) => void;
const says = (status: number, body: object = {}): Answer => (_, res) => { res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body)); };
const mute: Answer = () => {};
let token: Answer, today: Answer, tables: Answer;
const server = createServer((req, res) => (req.url!.startsWith('/auth/v1/token') ? token : req.url!.startsWith('/functions/v1/today') ? today : tables)(req, res));

const phone = globalThis as unknown as { connected: boolean; localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> };
const later = globalThis.setTimeout, KEY = 'sb-127-auth-token';
let kept = new Map<string, string>(), n = 0;
const pass = (until: number) => ({ access_token: `pass-${until}`, refresh_token: 'again', expires_at: until, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated' } });
const now = () => Math.round(Date.now() / 1000);

before(async () => {
  console.warn = console.error = () => {}; // supabase-js tells of each outage
  // What waits half a minute here waits a third of a second.
  globalThis.setTimeout = ((f: () => void, ms = 0, ...a: unknown[]) => later(f, ms / 100, ...a as [])) as typeof setTimeout;
  Object.defineProperty(phone, 'localStorage', { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } }, configurable: true });
  await new Promise<void>(done => { server.listen(0, '127.0.0.1', done); });
  process.env.EXPO_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'publishable';
});
after(() => { globalThis.setTimeout = later; server.closeAllConnections(); server.close(); });

/** The app opened on a phone whose pass runs out then, or with nobody signed in. */
async function open(until: number | null): Promise<typeof import('./supabase')> {
  kept = new Map(until === null ? [] : [[KEY, JSON.stringify(pass(until))]]);
  phone.connected = true;
  token = today = tables = says(500);
  return await import(`./supabase.ts?${n++}`);
}
const fails = (name: 'Offline' | 'Refused', reason?: string) => (e: Error & { reason?: string }) => e.constructor.name === name && e.reason === reason;

test('a pass that ran out and can not be renewed is no signal, and the session stays', async () => {
  for (const [what, answer] of Object.entries({ 'down': says(503), 'busy': says(429, { code: 'over_request_rate_limit' }), 'a gateway that refuses the key': says(401), 'mute': mute })) {
    const app = await open(now() - 60);
    token = answer;
    await assert.rejects(app.signedIn(), fails('Offline'), what);
    await assert.rejects(app.call('today'), fails('Offline'), what);
    await assert.rejects(app.rows(app.supabase.from('quests').select('id')), fails('Offline'), `${what}: nothing is asked as nobody`);
    assert.ok(kept.has(KEY), what);
  }
});

test('when the signal returns the pass is renewed at once, not a minute after the last failure', async () => {
  const app = await open(now() - 60);
  token = says(503);
  await assert.rejects(app.signedIn(), fails('Offline'));
  token = says(200, pass(now() + 3600));
  await assert.rejects(app.signedIn(), fails('Offline'), 'the library still answers with the failure');
  app.askAfresh();
  assert.equal((await app.signedIn())?.refresh_token, 'again');
});

test('without a network it is known at once, and with nobody signed in too', async () => {
  const app = await open(now() - 60), began = Date.now();
  token = mute; phone.connected = false;
  await assert.rejects(app.signedIn(), fails('Offline'));
  assert.ok(Date.now() - began < 100, `${Date.now() - began} ms`);
  const nobody = await open(null);
  phone.connected = false;
  assert.equal(await nobody.signedIn(), null, 'a new phone shows the way in');
  await assert.rejects(nobody.call('today'), fails('Refused', 'signed-out'));
});

test('a pass the server does not take is renewed once and the call is made again', async () => {
  const app = await open(now() + 3000), used: string[] = [], fresh = pass(now() + 3600);
  token = says(200, fresh);
  today = (req, res) => { used.push(req.headers.authorization!); (used.length === 1 ? says(401, { error: 'not-signed-in' }) : says(200, { day: 'today' }))(req, res); };
  assert.deepEqual(await app.call('today'), { day: 'today' });
  assert.deepEqual([used.length, used[1]], [2, `Bearer ${fresh.access_token}`]);
  used.length = 0;
  today = (req, res) => { used.push('x'); says(401, { error: 'not-signed-in' })(req, res); };
  await assert.rejects(app.call('today'), fails('Refused', 'not-signed-in'));
  assert.equal(used.length, 2, 'and never in circles');
});

test('only the auth server says a session is over; one that is down does not', async () => {
  let app = await open(now() + 3000);
  today = says(401, { error: 'not-signed-in' }); token = says(503);
  await assert.rejects(app.call('today'), fails('Offline'));
  assert.ok(kept.has(KEY));
  app = await open(now() + 3000);
  today = says(401, { error: 'not-signed-in' }); token = says(400, { code: 'refresh_token_not_found', message: 'Invalid Refresh Token' });
  await assert.rejects(app.call('today'), fails('Refused', 'signed-out'));
});

test('a server that is down, busy or mute is no signal; a refusal keeps its reason', async () => {
  const app = await open(now() + 3000);
  for (const answer of [says(503, { error: 'try-again' }), says(429), says(502), mute]) { today = answer; await assert.rejects(app.call('today'), fails('Offline')); }
  today = says(404, { error: 'no-character' });
  await assert.rejects(app.call('today'), fails('Refused', 'no-character'));
  tables = mute;
  await assert.rejects(app.rows(app.supabase.from('quests').select('id')), fails('Offline'));
  tables = says(200, []);
  assert.deepEqual(await app.rows(app.supabase.from('quests').select('id')), []);
});
