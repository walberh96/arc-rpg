// What the watch is sent: the days in words and numbers, so it needs no rule of the game. targets/_shared/Wrist.swift
// reads it, and a name that changes here changes there.
import { formatAmount, getWorkout, isLoaded, loadFor, setSize, xpToClear } from '@rankborn/rules';
import { isDone, keyOf } from './day.ts';
import { daysAhead, glance } from './glance.ts';
import type { Today } from './supabase';
import { aboutQuest, nameOf } from './words.ts';

export function wristOf(today: Today, rest: number, countedAt: Record<string, number> = {}) {
  const { level, xp } = today.character;
  return {
    level, xp: xp / xpToClear(level),
    /** Seconds between two sets. */
    rest,
    /** Today as it was issued, then six days as they will be: those have no ids yet, so nothing can be done in them. */
    days: daysAhead(today).map(d => {
      const { over, title, detail } = glance(d);
      return {
        day: d.day, over, title, detail, streak: d.character.streak,
        quests: d.quests.map(q => {
          const id = q.id ?? '', wk = getWorkout(q.workout), key = keyOf({ id, workout: q.workout });
          return {
            id, key, name: nameOf(q.workout), about: aboutQuest(q), amount: formatAmount(q.goal, q.unit),
            timed: q.unit === 'minutes',
            /** Held still: it starts after 3 seconds to get in position. */
            hold: q.unit === 'minutes' && q.stat !== 'sta',
            goal: q.goal, progress: q.progress, when: countedAt[key] ?? 0, done: isDone(q),
            /** Confirmed here and not at the server yet, for want of signal: the watch may have some. */
            waits: !!q.waiting,
            set: setSize(q.goal),
            /** With a weight, one they could lift this many times; 0 without. */
            load: wk && isLoaded(wk) ? loadFor(q.goal) : 0,
          };
        }),
      };
    }),
  };
}
