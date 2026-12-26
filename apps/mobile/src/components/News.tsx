// What happened while nobody was looking, told once, one System window at a time.
import { RANK_BARS } from '@rankborn/rules';
import { router } from 'expo-router';
import { heatOf } from '../lib/day';
import { type News as Item, useGame } from '../lib/game';
import type { Today } from '../lib/supabase';
import { nameOf, plural, slipText } from '../lib/words';
import { Reward } from './Reward';
import { Btn, SysWindow, Text, type } from './ui';

function words(item: Exclude<Item, { kind: 'paid' }>, today: Today): { title: string; text: string } {
  if (item.kind === 'late') return { title: 'It arrived too late', text: `${nameOf(item.workout)} was confirmed without signal, and it reached the System after its day had closed. It can't be paid.` };
  const { kind, data: d } = item.event, { best } = today.character;
  if (kind === 'streak-lost') return { title: 'Your streak ended', text: `It reached ${plural(d.streak, 'day')}. A training day passed without its four quests.${best > d.streak ? ` Your longest is still ${plural(best, 'day')}.` : ''} Clear today and a new one starts.` };
  if (kind === 'stats-slipped') return { title: 'Your stats slipped', text: `${slipText(d)}. It happens after 7 training days without a quest. The next quests ask for less, and ease you back in.` };
  return { title: `Rank ${d.rank} exam open`, text: `Every stat is at ${RANK_BARS[d.rank as keyof typeof RANK_BARS]} or more. The exam is your benchmark workouts at that bar, all in one day. It waits for you on Today.` };
}

export function News({ today }: { today: Today }) {
  const { news, nextNews } = useGame();
  const item = news[0];
  if (!item) return null;
  if (item.kind === 'paid')
    return <Reward key={item.payout.workout} payout={item.payout} heat={heatOf(today.quests)} onClose={nextNews} onPoints={() => { nextNews(); router.navigate('/character'); }} />;
  const { title, text } = words(item, today);
  return (
    <SysWindow visible onBack={nextNews} title={title} heat={heatOf(today.quests)} actions={<Btn label="OK" kind="primary" onPress={nextNews} />}>
      <Text style={type.body}>{text}</Text>
    </SysWindow>
  );
}
