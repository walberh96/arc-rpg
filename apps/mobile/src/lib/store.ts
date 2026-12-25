// Small things kept on this device, as JSON. localStorage is expo-sqlite's on the phone and the browser's own on the web.
import 'expo-sqlite/localStorage/install';

export function read<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
export const write = (key: string, value: unknown): void =>
  value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value));
