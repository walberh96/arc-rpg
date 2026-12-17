// Today: the level, the XP, the stats and the day's four quests, as the server issued them.
import { type ExamTask, EXAM_RETRY_DAYS, RANK_BARS, XP_PER_CLEARED_DAY, XP_PER_QUEST, dayNumber, formatLift, getWorkout, xpToClear } from '@arc-rpg/rules';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { shown } from '../components/Scan';
import { Bar, Btn, Chip, Moment, Panel, Sheet, Tabs, type } from '../components/ui';
import { useGame } from '../lib/game';
import { Refused, type ServerQuest, type Today } from '../lib/supabase';
import { C, F, RANK_NAME, STATS, STAT_NAME, clock } from '../lib/theme';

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

        <Exam today={today} />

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
              <Text style={type.muted}>{q.confirmed ? `+${XP_PER_QUEST} XP, ${STAT_NAME[q.stat]}` : q.swappedFrom ? `Swapped for today. Was ${getWorkout(q.swappedFrom)?.name ?? q.swappedFrom}.` : `${STAT_NAME[q.stat]}, ${w?.focus ?? ''}`}</Text>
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

/** A task as words: "30 push-ups in one go", "Run, 10 minutes without stopping", "Bench press 105 lb". */
const taskText = (t: ExamTask, units: Today['units']) => {
  const name = getWorkout(t.workout)?.name ?? t.workout;
  if (t.unit === 'kg') return `${name} ${formatLift(t.target, units)}`;
  if (t.unit === 'minutes') return `${name}, ${t.target} minutes without stopping`;
  return `${t.target} ${name.toLowerCase()} ${t.stat === 'agi' ? 'in one minute' : 'in one go'}`;
};

/** The rank exam: a card when it opens, the tasks on exam day, the wait after a miss, the rank when it passes. */
function Exam({ today }: { today: Today }) {
  const { act } = useGame();
  const [sheet, setSheet] = useState<'start' | number | null>(null);
  const [got, setGot] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [ranked, setRanked] = useState<string | null>(null);
  const exam = today.character.exam;

  const run = async (body: { action: string } & Record<string, unknown>) => {
    setBusy(true); setNote('');
    try {
      const before = today.character.rank, next = await act(body);
      if (next.character.rank !== before) setRanked(next.character.rank);
      setSheet(null); setGot('');
    } catch (e) { setNote(e instanceof Refused ? `The System refused: ${e.reason}` : String(e)); }
    finally { setBusy(false); }
  };

  const moment = (
    <Moment visible={!!ranked} label="Rank" figure={ranked ?? ''} title={ranked ? `${RANK_NAME[ranked as keyof typeof RANK_NAME]}. 5 stat points to place.` : ''}
      actions={<><Btn label="Place them" kind="primary" hot block onPress={() => { setRanked(null); router.replace('/character'); }} /><Btn label="Keep going" hot block onPress={() => setRanked(null)} /></>}>
      <Text style={[type.body, { color: C.ember }]}>Every task confirmed in one day. The rank is yours.</Text>
    </Moment>
  );
  if (!exam) return moment;

  if (exam.state === 'wait') {
    const left = Math.max(1, EXAM_RETRY_DAYS - (dayNumber(today.day) - dayNumber(exam.day!)));
    return (
      <>
        <Panel style={s.exam}>
          <View style={s.letter}><Text style={s.letterText}>{exam.rank}</Text></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.qName}>Rank {exam.rank} exam</Text>
            <Text style={type.muted}>You can try again in {left} {left === 1 ? 'day' : 'days'}</Text>
          </View>
          <Chip label="Waiting" />
        </Panel>
        <Text style={type.muted}>
          {exam.miss
            ? `Work on ${STAT_NAME[exam.miss.stat]}. The exam asked for ${exam.miss.target} and you managed ${exam.miss.got}.`
            : 'The day ran out before every task was confirmed.'}
        </Text>
        {moment}
      </>
    );
  }

  if (exam.state === 'open')
    return (
      <>
        <Pressable onPress={() => setSheet('start')} accessibilityRole="button" accessibilityLabel={`Rank ${exam.rank} exam`}>
          <Panel style={s.exam}>
            <View style={s.letter}><Text style={s.letterText}>{exam.rank}</Text></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.qName}>Rank {exam.rank} exam</Text>
              <Text style={type.muted}>Your stats clear the bar. Every task in one day.</Text>
            </View>
          </Panel>
        </Pressable>
        <Sheet visible={sheet === 'start'} onClose={() => setSheet(null)}>
          <Text style={type.h2}>Take the rank {exam.rank} exam today?</Text>
          <Text style={type.body}>Your benchmark workouts at the rank {exam.rank} bar ({RANK_BARS[exam.rank]} on every stat), all in one day, before midnight. Fall short on one and you can try again in {EXAM_RETRY_DAYS} days.</Text>
          {note ? <Text style={[type.body, { color: C.t5 }]}>{note}</Text> : null}
          <Btn label="Start the exam" kind="primary" block disabled={busy} onPress={() => run({ action: 'exam-start' })} />
          <Btn kind="quiet" label="Not today" onPress={() => setSheet(null)} />
        </Sheet>
        {moment}
      </>
    );

  const task = typeof sheet === 'number' ? exam.tasks[sheet] : null;
  return (
    <>
      <View style={s.sec}>
        <Text style={type.h2}>Rank {exam.rank} exam</Text>
        <Chip label={`${exam.tasks.filter(t => t.done).length} of ${exam.tasks.length} confirmed`} />
      </View>
      <Text style={type.muted}>Ends at midnight. Your daily quests below still pay as usual.</Text>
      {exam.tasks.map((t, i) => (
        <Panel key={i} style={[s.task, t.done && { opacity: 0.7 }]} border={t.done ? C.line : C.edge} fill={t.done ? 'transparent' : C.raise}>
          <Text style={s.qName}>{taskText(t, today.units)}</Text>
          <Text style={type.muted}>{STAT_NAME[t.stat]}</Text>
          {t.done ? <Text style={s.stateText}>Confirmed</Text> : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Btn label="I did it" a11y={`I did it: ${taskText(t, today.units)}`} kind="primary" disabled={busy} onPress={() => run({ action: 'exam-task', index: i })} /></View>
              <View style={{ flex: 1 }}><Btn label="I fell short" a11y={`I fell short: ${taskText(t, today.units)}`} disabled={busy} onPress={() => setSheet(i)} /></View>
            </View>
          )}
        </Panel>
      ))}
      {note ? <Text style={[type.body, { color: C.t5 }]}>{note}</Text> : null}
      <Sheet visible={!!task} onClose={() => setSheet(null)}>
        <Text style={type.h2}>What did you manage?</Text>
        <Text style={type.muted}>{task ? `The task: ${taskText(task, today.units)}. Write what you really did. Short of it, the exam ends and you can try again in ${EXAM_RETRY_DAYS} days.` : ''}</Text>
        <TextInput style={s.input} value={got} onChangeText={setGot} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.edge} accessibilityLabel="What you managed" />
        <Btn label="Record it" kind="primary" block disabled={busy || got.trim() === '' || isNaN(Number(got))}
          onPress={() => run({ action: 'exam-task', index: sheet as number, got: Number(got) })} />
      </Sheet>
      {moment}
    </>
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
  exam: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  letter: { width: 56, height: 56, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  letterText: { fontFamily: F.display, fontSize: 34, color: C.void },
  task: { padding: 16, gap: 8 },
  input: { height: 56, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.void, color: C.ink, fontFamily: F.body, fontSize: 18 },
});
