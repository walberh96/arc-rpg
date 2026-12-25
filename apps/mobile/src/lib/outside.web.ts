// A browser tab tells nothing outside itself.
import type { Tell } from './notices';
import type { Today } from './supabase';

export const readTell = (): Tell => ({ on: false, hour: 7 });
export const setTell = async (tell: Tell, today: Today | null): Promise<boolean> => { void tell; void today; return false; };
export const canTell = async (): Promise<boolean> => false;
export function useNoticeTaps(ready: boolean): void { void ready; }
export function tellOutside(today: Today | null): void { void today; }
