// Units. Values are stored in metric (kg, cm, km); the person picks how they are shown.

export type Units = 'imperial' | 'metric';

const LB_PER_KG = 2.2046226218;
const KM_PER_MI = 1.609344;

export const kgToLb = (kg: number): number => kg * LB_PER_KG;
export const lbToKg = (lb: number): number => lb / LB_PER_KG;
export const kmToMi = (km: number): number => km / KM_PER_MI;
export const miToKm = (mi: number): number => mi * KM_PER_MI;
export const ftInToCm = (ft: number, inches: number): number => (ft * 12 + inches) * 2.54;
/** Whole inches, so 177.8 cm is 5 ft 10 in and never 5 ft 12 in. */
export function cmToFtIn(cm: number): [number, number] {
  const inches = Math.round(cm / 2.54);
  return [Math.floor(inches / 12), inches % 12];
}

const one = (n: number): string => n.toFixed(1);

/** "178.4 lb" or "80.9 kg". */
export const formatWeight = (kg: number, units: Units): string =>
  units === 'metric' ? `${one(kg)} kg` : `${one(kgToLb(kg))} lb`;

/** "5 ft 10 in" or "178 cm". */
export function formatHeight(cm: number, units: Units): string {
  if (units === 'metric') return `${Math.round(cm)} cm`;
  const [ft, inches] = cmToFtIn(cm);
  return `${ft} ft ${inches} in`;
}

/** "2.5 mi" or "4.0 km". */
export const formatDistance = (km: number, units: Units): string =>
  units === 'metric' ? `${one(km)} km` : `${one(kmToMi(km))} mi`;

/** A lift target as the bar can be loaded: to the nearest 5 lb or 2.5 kg. */
export function formatLift(kg: number, units: Units): string {
  if (units === 'metric') return `${Math.round(kg / 2.5) * 2.5} kg`;
  return `${Math.round(kgToLb(kg) / 5) * 5} lb`;
}

/** An amount as it is read: "40 reps", "15 min", a hold's "90 sec" or "2:30 min". */
export function formatAmount(n: number, unit: 'reps' | 'minutes'): string {
  if (unit === 'reps') return `${n} reps`;
  if (Number.isInteger(n) && n > 1) return `${n} min`;
  const sec = Math.round(n * 60);
  return sec < 120 ? `${sec} sec` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} min`;
}
