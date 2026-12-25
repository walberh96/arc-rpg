// Apple Health, read and never written: the body weight, which goes to the server, and today's workouts, which a
// Stamina quest offers to count and never leave the phone. Nothing is read until the person connects it in Body.
import { isHealthDataAvailable, queryQuantitySamples, queryWorkoutSamples, requestAuthorization, WorkoutActivityType as Did } from '@kingstinct/react-native-healthkit';
import { Platform } from 'react-native';
import { lastOfEachDay, minutesOf } from './day';
import { read, write } from './store';
import { call, type Today } from './supabase';

const DANCE = [Did.cardioDance, Did.socialDance, Did.dance], BOXING = [Did.boxing, Did.kickboxing], WALKING = [Did.walking, Did.hiking];
/** What Health calls each Stamina workout. It has no name for a seated march. */
const SAME: Record<string, Did[]> = {
  run: [Did.running], hillrun: [Did.running], runwalk: [Did.running, ...WALKING], walk: WALKING, packwalk: WALKING, stairs: [Did.stairClimbing, Did.stairs],
  cycling: [Did.cycling], armbike: [Did.handCycling], dance: DANCE, chairdance: DANCE, shadowbox: BOXING, chairbox: BOXING,
};

export const hasHealth = Platform.OS === 'ios' && isHealthDataAvailable();
export const readsHealth = (): boolean => hasHealth && !!read<boolean>('health');

/** Asks once; iOS never says what the person answered, so what comes back is the only sign. */
export async function connectHealth(): Promise<void> {
  await requestAuthorization({ toRead: ['HKQuantityTypeIdentifierBodyMass', 'HKWorkoutTypeIdentifier'] });
  write('health', true);
}
export const leaveHealth = (): void => { write('health', null); write('healthSent', null); };

/** Sends the weights the server does not have from here: a year of them the first time. Null when there is nothing new. */
export async function sendWeights(): Promise<{ today: Today; sent: number } | null> {
  if (!readsHealth()) return null;
  const before = read<{ day: string; kg: number }[]>('healthSent'), days = before ? 14 : 365;
  const samples = await queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { unit: 'kg', limit: 0, filter: { date: { startDate: new Date(Date.now() - days * 86400000) } } });
  const found = lastOfEachDay(samples.map(s => ({ at: s.startDate, kg: s.quantity }))).filter(e => e.kg >= 20 && e.kg <= 500);
  const entries = found.filter(e => !before?.some(b => b.day === e.day && b.kg === e.kg));
  if (!entries.length) return null;
  const today = await call<Today>('act', { action: 'weight', source: 'health', entries });
  write('healthSent', found);
  return { today, sent: entries.length };
}

/** The minutes of this workout that Health already holds today. */
export async function minutesInHealth(workout: string): Promise<number> {
  if (!readsHealth() || !SAME[workout]) return 0;
  const startDate = new Date(new Date().setHours(0, 0, 0, 0));
  const kept = await queryWorkoutSamples({ limit: 0, filter: { date: { startDate, strictStartDate: true } } });
  // Health gives a duration in seconds.
  return minutesOf(kept.filter(w => SAME[workout].includes(w.workoutActivityType)).map(w => ({ from: w.startDate, to: w.endDate, minutes: w.duration.quantity / 60 })));
}
