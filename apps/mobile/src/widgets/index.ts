// A browser has none of these faces.
import type { LiveActivityFactory } from 'expo-widgets';
import type { glances } from '../lib/glance';
import type { QuestLiveProps } from './QuestLive';

export type Days = ReturnType<typeof glances>;
export const showDays: ((days: Days) => void) | null = null;
export const questLive: Pick<LiveActivityFactory<QuestLiveProps>, 'start' | 'getInstances'> | null = null;
