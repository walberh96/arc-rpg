// POST /functions/v1/create-character: makes the signed-in person's character from the starting test
// and issues its first day. One character per person.

import { dateIn, listOf, log, logWeights, nameOf, numberOf, Refusal, rule, rules, serve, sql, timezoneOf, todayOf, unitsOf } from '../_shared/server.ts';

serve(async (userId, body) => {
  const name = nameOf(body.name), units = unitsOf(body.units ?? 'imperial'), timezone = timezoneOf(body.timezone ?? 'UTC', body.offset);
  const tier = body.tier ?? 'starter';
  if (typeof tier !== 'string' || !Object.hasOwn(rules.TIERS, tier)) throw new Refusal(422, 'bad-tier');
  const heightCm = body.heightCm == null ? null : numberOf(body.heightCm, 50, 300, 'height');
  const weightKg = body.weightKg == null ? null : numberOf(body.weightKg, 20, 500, 'weight');

  const test: rules.Test = {}, given = (body.test ?? {}) as Record<string, unknown>;
  for (const [id, max] of Object.entries(rules.TEST_MAX))
    if (given[id] !== undefined) test[id as keyof rules.Test] = numberOf(given[id], 0, max, 'test');

  const day = dateIn(timezone);
  const state = rule(() => rules.createCharacter({
    test, tier: tier as rules.Tier,
    limits: listOf(body.limits ?? [], rules.LIMITS, 'limits'),
    gear: listOf(body.gear ?? [], rules.GEAR, 'gear'),
    restDays: body.restDays as number[] | undefined,
  }, day), 422, 'bad-rest-days');

  return await sql.begin(async tx => {
    const made = await tx`
      insert into public.characters (user_id, name, units, timezone, height_cm, state)
      values (${userId}, ${name}, ${units}, ${timezone}, ${heightCm}, ${tx.json(state as never)})
      on conflict (user_id) do nothing returning user_id`;
    if (!made.length) throw new Refusal(409, 'character-exists');
    if (weightKg !== null) await logWeights(tx, userId, [{ day, kg: weightKg }], 'app');
    await log(tx, userId, 'character-created', { stats: state.stats, tests: state.tests });
    return await todayOf(tx, userId);
  });
});
