// Only iOS has these faces yet. shortcut: no Android widget, until the Android app is built and tested at all.
import type { LiveActivityFactory, Widget } from 'expo-widgets';
import type { Glance } from '../lib/glance';
import type { QuestLiveProps } from './QuestLive';

export const todayQuest: Pick<Widget<Glance>, 'updateTimeline'> | null = null;
export const questLive: Pick<LiveActivityFactory<QuestLiveProps>, 'start' | 'getInstances'> | null = null;
