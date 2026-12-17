// POST /functions/v1/create-character: makes the signed-in person's character from the starting test
// and issues its first day. One character per person.

import { dateIn, GEAR, LIMITS, listOf, log, positive, Refusal, rules, serve, sql, TEST_MAX, todayOf } from '../_shared/server.ts';


serve(async (userId, body) => {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 1 || name.length > 24) throw new Refusal(422, 'bad-name');
  const units = body.units ?? 'imperial';
  if (units !== 'imperial' && units !== 'metric') throw new Refusal(422, 'bad-units');
  const timezone = typeof body.timezone === 'string' ? body.timezone : 'UTC';
  try { dateIn(timezone); } catch { throw new Refusal(422, 'bad-timezone'); }
  const tier = body.tier ?? 'starter';
  if (typeof tier !== 'string' || !(tier in rules.TIERS)) throw new Refusal(422, 'bad-tier');

  const test: rules.Test = {};
  const given = (body.test ?? {}) as Record<string, unknown>;
  for (const [id, max] of Object.entries(TEST_MAX)) {
    if (given[id] === undefined) continue;
    if (typeof given[id] !== 'number' || !(given[id] >= 0 && given[id] <= max)) throw new Refusal(422, 'bad-test');
    test[id as keyof rules.Test] = given[id];
  }

  let state: rules.Character;
  try {
    state = rules.createCharacter({
      test, tier: tier as rules.Tier,
      limits: listOf(body.limits, LIMITS, 'limits') as rules.Limit[],
      gear: listOf(body.gear, GEAR, 'gear') as rules.Gear[],
      restDays: body.restDays as number[] | undefined,
    });
  } catch { throw new Refusal(422, 'bad-rest-days'); }

  return await sql.begin(async tx => {
    const made = await tx`
      insert into public.characters (user_id, name, units, timezone, height_cm, weight_kg, state)
      values (${userId}, ${name}, ${units}, ${timezone}, ${positive(body.heightCm, 300, 'height')}, ${positive(body.weightKg, 500, 'weight')}, ${tx.json(state as never)})
      on conflict (user_id) do nothing returning user_id`;
    if (!made.length) throw new Refusal(409, 'character-exists');
    await log(tx, userId, 'character-created', { stats: state.stats, measured: state.measured });
    return await todayOf(tx, userId);
  });
});
