import type { Days } from './index';
import todayQuest from './TodayQuest.android';

export const showDays = (days: Days): void => todayQuest.updateSnapshot({ days: days.map(d => ({ from: d.date.getTime(), ...d.props })) });
export const questLive = null; // Android has no Live Activities
