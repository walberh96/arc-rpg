import type { Days } from './index';
import todayQuest from './TodayQuest';

export { default as questLive } from './QuestLive';
export const showDays = (days: Days): void => todayQuest.updateTimeline(days);
