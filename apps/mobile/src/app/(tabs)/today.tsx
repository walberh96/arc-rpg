// Today: the level, the XP, the stats and the day's four quests, as the server issued them.
import { XP_PER_CLEARED_DAY, XP_PER_PLACED_POINT, XP_PER_QUEST, addDays, dayNumber, formatAmount, startDay, xpToClear } from '@rankborn/rules';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Exam, ExamHero, hero } from '../../components/Exam';
import { Heat } from '../../components/Heat';
import { News } from '../../components/News';
import { Placed } from '../../components/Scan';
import { Bar, Btn, Chip, Icon, Num, Panel, SafeAreaView, Said, Text, type } from '../../components/ui';
import { feel } from '../../lib/feel';
import { heatOf, isStale } from '../../lib/day';
import { readCount, readTimer } from '../../lib/counts';
import { useGame } from '../../lib/game';
import { sayError, type ServerQuest, type Today } from '../../lib/supabase';
import { C, F, STATS, STAT_NAME } from '../../lib/theme';
import { aboutQuest, clock, fmt, nameOf, plural, shortDay, weekdayName } from '../../lib/words';

/** The time, which moves: a screen is not drawn again by the clock alone. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 10000); return () => clearInterval(t); }, []);
  return now;
}
/** Time left until local midnight, when the day's quests close: "12:58". */
function resetsIn(now: Date): string {
  const m = 24 * 60 - (now.getHours() * 60 + now.getMinutes());
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

export default function TodayScreen() {
  const { today, load, offline, error } = useGame();
  const focused = useIsFocused(), now = useNow();
  const [pulling, setPulling] = useState(false);
  if (!today) return null;

  const c = today.character, need = xpToClear(c.level), quests = today.quests;
  const done = quests.filter(q => q.confirmed).length, cleared = quests.length > 0 && done === quests.length;
  const waiting = quests.some(q => q.waiting), stale = isStale(today, now);
  const pull = () => { setPulling(true); load().finally(() => setPulling(false)); };

  return (
    <View style={s.screen}>
      <Heat share={heatOf(quests) * 0.7} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} tintColor={C.ink} />}>
          {c.exam?.state === 'on' && !c.resting ? <ExamHero today={today} /> : (
            <View style={hero.hero}>
              <View style={hero.lv}><Text style={[type.label, { paddingBottom: 13 }]}>Level</Text><Num value={c.level} style={hero.big} /></View>
              <View style={hero.who}>
                <Text style={type.h2} numberOfLines={1}>{today.name}</Text>
                <Chip label={`Rank ${c.rank}`} />
                <Text style={type.muted}>{c.streak}-day streak</Text>
              </View>
            </View>
          )}

          {offline ? <Said style={type.alert}>{stale ? 'No signal. Your new quests are issued when it is back.' : waiting ? 'No signal. What you confirmed is on this phone, and it is sent when it is back.' : 'No signal. You can go on: what you do is kept on this phone.'}</Said>
            : error ? <Said style={type.alert}>{error}</Said> : null}

          <Exam today={today} />

          <View style={{ gap: 8 }}>
            <Bar value={c.xp / need} kind="xp" />
            <View style={s.meta}>
              <Text style={[type.muted, type.num]}>{fmt(c.xp)} / {fmt(need)} XP</Text>
              <Text style={[type.muted, type.num]}>{fmt(need - c.xp)} to level {c.level + 1}</Text>
            </View>
          </View>

          <Pressable style={({ pressed }) => [s.strip, pressed && { opacity: 0.7 }]} onPress={() => router.navigate('/character')} accessibilityRole="button"
            accessibilityLabel={`Open your stats. ${STATS.map(id => `${STAT_NAME[id]} ${c.stats[id]}`).join(', ')}`}>
            {STATS.map(id => (
              <View key={id} style={s.stripCell}>
                <View style={s.stripNum}><Text style={s.stripVal} maxFontSizeMultiplier={1.2}>{c.stats[id]}</Text><Placed c={c} id={id} /></View>
                <Text style={type.muted} maxFontSizeMultiplier={1.15}>{STAT_NAME[id]}</Text>
              </View>
            ))}
          </Pressable>

          {c.resting ? <FullRest today={today} /> : today.rest ? (
            <Panel style={s.rest}>
              <Text style={type.h2}>Rest day</Text>
              <Text style={type.body}>No quest today. {c.streak ? `Your streak holds at ${plural(c.streak, 'day')}, and your stats don't slip.` : "Your stats don't slip."}</Text>
            </Panel>
          ) : (
            <>
              <View style={s.sec}>
                <Text style={type.h2} accessibilityRole="header">Today&apos;s quest</Text>
                <Text style={[type.muted, type.num]}>{stale ? 'Closed' : `Resets in ${resetsIn(now)}`}</Text>
              </View>
              <View style={{ gap: 10 }}>{quests.map(q => <QuestCard key={q.id} q={q} today={today} closed={stale} />)}</View>
              <Text style={type.muted}>
                {cleared ? `All four confirmed. Day cleared, streak at ${plural(c.streak, 'day')}.`
                  : `${done} of ${quests.length} confirmed. Confirm all four by midnight for +${XP_PER_CLEARED_DAY + XP_PER_PLACED_POINT * c.placed.res} XP.`}
              </Text>
            </>
          )}
          {(cleared || today.rest) && !c.resting && <Ahead today={today} />}
        </ScrollView>
      </SafeAreaView>
      {focused && <News today={today} />}
    </View>
  );
}

function QuestCard({ q, today, closed }: { q: ServerQuest; today: Today; closed: boolean }) {
  'use no memo'; // the count and the timer are read from the phone each time it is drawn
  const off = q.confirmed || q.waiting || closed, since = off ? null : readTimer(today.day, q);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { // a timer left running goes on here
    if (since === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [since]);
  const progress = off ? q.progress : Math.min(q.goal, readCount(today.day, q) + (since === null ? 0 : Math.max(0, now - since) / 60000));
  const at = q.unit === 'reps' ? fmt(progress) : clock(progress), goal = q.unit === 'reps' ? fmt(q.goal) : formatAmount(q.goal, q.unit);
  const about = q.confirmed ? `+${XP_PER_QUEST + XP_PER_PLACED_POINT * today.character.placed[q.stat]} XP, ${STAT_NAME[q.stat]}` : q.waiting ? 'Waiting for signal'
    : progress >= q.goal ? `The ${q.unit === 'reps' ? 'count' : 'time'} is in: confirm it` : since !== null ? 'The timer is running' : aboutQuest(q);
  return (
    <Pressable disabled={off} onPress={() => { feel.tap(); router.push({ pathname: '/quest/[id]', params: { id: q.id } }); }} accessibilityRole="button" accessibilityState={{ disabled: off }}
      accessibilityLabel={`${nameOf(q.workout)}. ${about}. ${q.confirmed ? 'Done' : `${at} of ${goal}`}`}>
      {({ pressed }) => (
        <Panel style={s.quest} border={off ? C.line : pressed ? C.ink : C.edge} fill={off ? 'transparent' : pressed ? C.raise2 : C.raise}>
          <View style={s.questTop}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.h3, off && { color: C.ink2 }]}>{nameOf(q.workout)}</Text>
              <Text style={type.muted}>{about}</Text>
            </View>
            <View style={s.state}>
              {q.confirmed && <Icon name="check" size={20} />}
              {q.waiting && <Icon name="wait" size={20} />}
              <Text style={[s.stateText, type.num]} maxFontSizeMultiplier={1.4}>{q.confirmed ? 'Done' : q.waiting ? 'Saved' : `${at} / ${goal}`}</Text>
              {!off && <Icon name="next" size={20} />}
            </View>
          </View>
          <Bar value={q.confirmed || q.waiting ? 1 : progress / q.goal} />
        </Panel>
      )}
    </Pressable>
  );
}

function FullRest({ today }: { today: Today }) {
  const { act } = useGame();
  const [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const { resting, streak } = today.character, days = dayNumber(today.day) - dayNumber(resting!);
  const end = () => { setBusy(true); act({ action: 'rest', on: false }).then(feel.done, e => setNote(sayError(e))).finally(() => setBusy(false)); };
  return (
    <Panel style={s.rest}>
      <Text style={type.h2}>Full rest</Text>
      <Text style={type.body}>{days ? `Since ${shortDay(resting!)}.` : 'From today.'} No quests{streak ? `, and your streak holds at ${plural(streak, 'day')}` : ''}. After 7 training days your stats start to slip, because the body does.</Text>
      {note ? <Said style={type.alert}>{note}</Said> : null}
      <Btn label="End the full rest" block disabled={busy} onPress={end} />
    </Panel>
  );
}

/** The next day's quests, worked out with the same rules the server will use. */
function Ahead({ today }: { today: Today }) {
  const ahead = [1, 2, 3].map(n => addDays(today.day, n)).map(day => ({ day, quests: startDay(today.character, day).quests })).find(d => d.quests.length);
  if (!ahead) return null;
  return (
    <View style={s.ahead}>
      <Text style={type.label}>{dayNumber(ahead.day) - dayNumber(today.day) === 1 ? 'Tomorrow' : weekdayName(ahead.day)}</Text>
      {ahead.quests.map(q => <View key={q.stat} style={s.meta}><Text style={type.body}>{nameOf(q.workout)}</Text><Text style={[type.body, type.num, { color: C.ink2 }]}>{formatAmount(q.goal, q.unit)}</Text></View>)}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, paddingTop: 4, gap: 18 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  strip: { flexDirection: 'row', borderWidth: 1.5, borderColor: C.edge, borderRadius: 3, paddingVertical: 10 },
  stripCell: { flex: 1, alignItems: 'center', gap: 2 },
  stripNum: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  stripVal: { fontFamily: F.display, fontSize: 24, color: C.ink, fontVariant: ['tabular-nums'] },
  sec: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  rest: { padding: 20, gap: 12 },
  quest: { minHeight: 88, paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  questTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stateText: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  ahead: { gap: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line },
});
