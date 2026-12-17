// Today: the level, the XP, the stats and the day's four quests, as the server issued them.
import { XP_PER_CLEARED_DAY, XP_PER_QUEST, getWorkout, xpToClear } from '@arc-rpg/rules';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { shown } from '../components/Scan';
import { Bar, Chip, Panel, Tabs, type } from '../components/ui';
import { useGame } from '../lib/game';
import type { ServerQuest } from '../lib/supabase';
import { C, F, STATS, STAT_NAME, clock } from '../lib/theme';

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Time left until local midnight, when the day's quests close: "12:58". */
function resetsIn(now = new Date()) {
  const m = 24 * 60 - (now.getHours() * 60 + now.getMinutes());
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

export default function TodayScreen() {
  const { today, status, load } = useGame();
  // Back from a quest, or back in the app on a new day: ask the server again.
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!today) return status === 'loading' ? null : <Redirect href="/" />;

  const c = today.character, need = xpToClear(c.level);
  const done = today.quests.filter(q => q.confirmed).length;

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.ink} />}>
        <View style={s.hero}>
          <View style={s.lv}>
            <Text style={type.label}>Level</Text>
            <Text style={s.big}>{c.level}</Text>
          </View>
          <View style={s.who}>
            <Text style={s.name}>{today.name}</Text>
            <Chip label={`Rank ${c.rank}`} />
            <Text style={type.muted}>{c.streak}-day streak</Text>
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Bar value={c.xp / need} kind="xp" />
          <View style={s.meta}>
            <Text style={[type.muted, type.num]}>{fmt(c.xp)} / {fmt(need)} XP</Text>
            <Text style={[type.muted, type.num]}>{fmt(need - c.xp)} to level {c.level + 1}</Text>
          </View>
        </View>

        <Pressable style={s.strip} onPress={() => router.replace('/character')} accessibilityRole="button" accessibilityLabel="Open your stats">
          {STATS.map(id => (
            <View key={id} style={s.stripCell}>
              <Text style={s.stripVal}>{shown(c, id)}</Text>
              <Text style={type.muted}>{STAT_NAME[id]}</Text>
            </View>
          ))}
        </Pressable>

        {today.rest ? (
          <Panel style={s.rest}>
            <Text style={type.h2}>Rest day</Text>
            <Text style={type.body}>No quest today. Your streak holds at {c.streak} days and your stats don't slip.</Text>
          </Panel>
        ) : (
          <>
            <View style={s.sec}>
              <Text style={type.h2}>Today's quest</Text>
              <Text style={[type.muted, type.num]}>Resets in {resetsIn()}</Text>
            </View>
            <View style={{ gap: 10 }}>{today.quests.map(q => <QuestCard key={q.id} q={q} />)}</View>
            <Text style={type.muted}>
              {done === today.quests.length
                ? `All four confirmed. Day cleared, streak at ${c.streak} days.`
                : `${done} of ${today.quests.length} confirmed. Confirm all four by midnight for +${XP_PER_CLEARED_DAY} XP.`}
            </Text>
          </>
        )}
      </ScrollView>
      <Tabs on="today" />
    </SafeAreaView>
  );
}

function QuestCard({ q }: { q: ServerQuest }) {
  const w = getWorkout(q.workout);
  const amount = (n: number) => (q.unit === 'reps' ? `${Math.round(n)}` : clock(n));
  const goal = q.unit === 'reps' ? `${q.goal}` : `${q.goal} min`;
  return (
    <Pressable disabled={q.confirmed} onPress={() => router.push({ pathname: '/quest/[id]', params: { id: q.id } })} accessibilityRole="button"
      accessibilityLabel={`${w?.name ?? q.workout}. ${q.confirmed ? 'Done' : `${amount(q.progress)} of ${goal}`}`}>
      {({ pressed }) => (
        <Panel style={s.quest} border={q.confirmed ? C.line : pressed ? C.ink : C.edge} fill={q.confirmed ? 'transparent' : C.raise}>
          <View style={s.questTop}>
            <View style={{ flex: 1 }}>
              <Text style={[s.qName, q.confirmed && { color: C.ink2 }]}>{w?.name ?? q.workout}</Text>
              <Text style={type.muted}>{q.confirmed ? `+${XP_PER_QUEST} XP, ${STAT_NAME[q.stat]}` : `${STAT_NAME[q.stat]}, ${w?.focus ?? ''}`}</Text>
            </View>
            {q.confirmed ? (
              <View style={s.state}>
                <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={C.ink} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>
                <Text style={s.stateText}>Done</Text>
              </View>
            ) : (
              <View style={s.state}>
                <Text style={[s.stateText, type.num]}>{amount(q.progress)} / {goal}</Text>
                <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M9 6l6 6-6 6" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
              </View>
            )}
          </View>
          <Bar value={q.confirmed ? 1 : q.progress / q.goal} />
        </Panel>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 18 },
  hero: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  lv: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  big: { fontFamily: F.display, fontSize: 96, lineHeight: 96, color: C.ink, fontVariant: ['tabular-nums'] },
  who: { alignItems: 'flex-end', gap: 6, paddingBottom: 8 },
  name: { fontFamily: F.semi, fontSize: 20, color: C.ink },
  meta: { flexDirection: 'row', justifyContent: 'space-between' },
  strip: { flexDirection: 'row', borderWidth: 1.5, borderColor: C.edge, borderRadius: 3, paddingVertical: 10 },
  stripCell: { flex: 1, alignItems: 'center', gap: 2 },
  stripVal: { fontFamily: F.display, fontSize: 24, color: C.ink, fontVariant: ['tabular-nums'] },
  sec: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  rest: { padding: 20, gap: 8 },
  quest: { minHeight: 88, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  questTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qName: { fontFamily: F.semi, fontSize: 16, lineHeight: 20, color: C.ink },
  state: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stateText: { fontFamily: F.semi, fontSize: 14, color: C.ink },
});
