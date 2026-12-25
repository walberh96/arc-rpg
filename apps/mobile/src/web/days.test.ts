import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DayRow } from '../lib/supabase';
import { daysOf, isCleared } from './days.ts';

const quest = (day: string, stat: DayRow['stat'], done: boolean): DayRow => ({ day, stat, workout: 'pushups', unit: 'reps', goal: 20, confirmed_at: done ? `${day}T12:00:00Z` : null });

const rows = [quest('2026-12-24', 'str', true), quest('2026-12-24', 'cor', true), quest('2026-12-25', 'str', true), quest('2026-12-25', 'cor', false)];

test('a new character starts the grid, and what is ahead waits in it', () => {
  // 2026-12-24 is a Thursday.
  const days = daysOf(rows, '2026-12-24', '2026-12-25', 3);
  assert.deepEqual([days.length, days[0].day, days.at(-1)!.day], [21, '2026-12-21', '2027-01-10']);
  assert.deepEqual(days.slice(2, 6).map(d => [d.done, isCleared(d), d.ahead]), [[0, false, false], [2, true, false], [1, false, false], [0, false, true]]);
});

test('with more weeks than fit, the grid holds the last ones', () => {
  const days = daysOf(rows, '2025-01-01', '2026-12-25', 3);
  assert.deepEqual([days[0].day, days.at(-1)!.day], ['2026-12-07', '2026-12-27']);
});
