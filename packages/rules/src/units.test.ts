import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cmToFtIn, formatDistance, formatHeight, formatLift, formatWeight, ftInToCm, kgToLb, lbToKg, miToKm } from './units.ts';

test('weight: stored in kg, shown in either', () => {
  assert.equal(formatWeight(lbToKg(178.4), 'imperial'), '178.4 lb');
  assert.equal(formatWeight(lbToKg(178.4), 'metric'), '80.9 kg');
  assert.equal(Math.round(kgToLb(100)), 220);
});

test('height: whole inches, never 12 of them', () => {
  assert.deepEqual(cmToFtIn(ftInToCm(5, 10)), [5, 10]);
  assert.deepEqual(cmToFtIn(182.5), [6, 0]); // 71.85 in rounds to 72, which is 6 ft 0 in
  assert.equal(formatHeight(177.8, 'imperial'), '5 ft 10 in');
  assert.equal(formatHeight(177.8, 'metric'), '178 cm');
});

test('distance', () => {
  assert.equal(formatDistance(miToKm(2.5), 'imperial'), '2.5 mi');
  assert.equal(formatDistance(4, 'metric'), '4.0 km');
});

test('a lift target rounds to 5 lb or 2.5 kg', () => {
  assert.equal(formatLift(lbToKg(100), 'imperial'), '100 lb');
  assert.equal(formatLift(lbToKg(100), 'metric'), '45 kg');
  assert.equal(formatLift(lbToKg(150), 'metric'), '67.5 kg');
  assert.equal(formatLift(0.6 * 80.9, 'imperial'), '105 lb'); // 48.5 kg is 107 lb
  assert.equal(formatLift(0.6 * 80.9, 'metric'), '47.5 kg');
});
