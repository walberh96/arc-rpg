// One quest, being done: count the reps in sets or run the timer, then hold to confirm. The device only
// counts; the server pays (confirm-quest) and the System says what it paid.
import { type Paid, type SwapReason, getWorkout, swapReasons } from '@arc-rpg/rules';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Btn, Moment, Sheet, SysWindow, type } from '../../components/ui';
import { useGame } from '../../lib/game';
import { HOW, REASON } from '../../lib/howto';
import { call, type ConfirmResult, Refused, supabase, type Today } from '../../lib/supabase';
import { C, F, STAT_NAME, TARGET, clock } from '../../lib/theme';

const REFUSALS: Record<string, string> = {
  'day-closed': "That day is over. Today's quests are new.",
  'under-goal': 'Reach the time first.',
  'already-confirmed': 'This quest is already confirmed.',
  'no-swap': 'There is no other workout for that reason today.',
};

export default function QuestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { today, set, act } = useGame();
  const q = today?.quests.find(x => x.id === id);
  const [n, setN] = useState(q?.progress ?? 0);
  const [undo, setUndo] = useState<number[]>([]);
  const [size, setSize] = useState(Math.max(1, Math.ceil((q?.goal ?? 10) / 10)));
  const [since, setSince] = useState<number | null>(null); // when the timer started, while it runs
  const [, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [paid, setPaid] = useState<Paid | null>(null);
  const [sheet, setSheet] = useState<'how' | 'swap' | null>(null);

  // A swap gives the quest another workout and a new goal: the count starts again.
  useEffect(() => {
    if (!q) return;
    setN(q.progress); setUndo([]); setSince(null); setSize(Math.max(1, Math.ceil(q.goal / 10)));
  }, [q?.workout]); // eslint-disable-line react-hooks/exhaustive-deps

  const minutes = q?.unit === 'minutes';
  const shownN = since === null ? n : n + (Date.now() - since) / 60000;
  const ready = !!q && shownN >= q.goal - 1e-9;

  // The timer: redraw each second, and stop by itself at the goal.
  useEffect(() => {
    if (since === null || !q) return;
    const t = setInterval(() => {
      if (n + (Date.now() - since) / 60000 >= q.goal) stop(q.goal);
      else tick(x => x + 1);
    }, 1000);
    return () => clearInterval(t);
  });

  if (!today || !q) return <Redirect href="/today" />;
  const w = getWorkout(q.workout);
  const name = w?.name ?? q.workout;

  // shortcut: progress is saved on pause, close and confirm, not on every tap; save as it changes if a killed app must keep its count.
  const save = async (value: number) => { const { error } = await supabase.from('quests').update({ progress: value }).eq('id', q.id); if (error) throw error; };
  const stop = (at = shownN) => { setSince(null); setN(at); save(at).catch(() => setNote('Could not save the time. It will be saved when you confirm.')); };
  const add = (k: number) => { setUndo([...undo, n]); setN(Math.min(q.goal, n + k)); setNote(''); };
  const close = () => { if (!q.confirmed) save(since === null ? n : shownN).catch(() => {}); router.back(); };

  const confirm = async () => {
    setBusy(true);
    setNote('');
    try {
      if (minutes) { setSince(null); setN(shownN); await save(shownN); }
      const r = await call<ConfirmResult>('confirm-quest', { questId: q.id });
      set({ ...(today as Today), character: r.character, quests: r.quests });
      setPaid(r.paid);
    } catch (e) {
      setNote(e instanceof Refused ? REFUSALS[e.reason] ?? `The System refused: ${e.reason}` : String(e));
    } finally {
      setBusy(false);
    }
  };

  const swap = async (reason: SwapReason) => {
    setBusy(true);
    try { await act({ action: 'swap', questId: q.id, reason }); setSheet(null); setNote(''); }
    catch (e) { setSheet(null); setNote(e instanceof Refused ? REFUSALS[e.reason] ?? `The System refused: ${e.reason}` : String(e)); }
    finally { setBusy(false); }
  };

  const sets = Math.min(20, Math.ceil(q.goal / size)), filled = Math.floor(n / size);
  const heat = today.quests.reduce((a, x) => a + (x.confirmed ? 1 : Math.min(1, x.progress / x.goal)), 0) / today.quests.length;

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.top}>
        <Pressable style={s.icon} onPress={close} accessibilityRole="button" accessibilityLabel="Back to Today">
          <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M6 6l12 12M18 6L6 18" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" /></Svg>
        </Pressable>
        <View style={s.title}>
          <Text style={s.titleText}>{name}</Text>
          <Text style={type.muted}>{q.swappedFrom ? `Swapped for today. Was ${getWorkout(q.swappedFrom)?.name ?? q.swappedFrom}.` : `${STAT_NAME[q.stat]}, ${w?.focus}`}</Text>
        </View>
        <Btn label="How" onPress={() => setSheet('how')} />
      </View>

      {minutes ? (
        <Pressable style={s.middle} disabled={ready || q.confirmed} onPress={() => (since === null ? setSince(Date.now()) : stop())}
          accessibilityRole="button" accessibilityLabel={since === null ? 'Start the timer' : 'Pause the timer'}>
          <Text style={[s.count, { fontSize: 96, lineHeight: 100 }]}>{clock(shownN)}</Text>
          <Text style={s.of}>of {q.goal} min</Text>
          <Text style={type.muted}>{ready ? 'The time is in. Confirm it below.' : since === null ? 'Tap anywhere to start the timer' : 'Tap anywhere to pause'}</Text>
        </Pressable>
      ) : (
        <Pressable style={s.middle} disabled={ready || q.confirmed} onPress={() => add(size)} accessibilityRole="button" accessibilityLabel={`Add a set of ${size}`}>
          <Text style={s.count}>{Math.round(n)}</Text>
          <Text style={s.of}>of {q.goal}</Text>
          <View style={s.sets}>{Array.from({ length: sets }, (_, i) => <View key={i} style={[s.setBox, i < filled && s.setOn]} />)}</View>
          <Text style={type.muted}>{ready ? 'The count is in. Confirm it below.' : `Tap anywhere to add a set of ${size}`}</Text>
        </Pressable>
      )}

      <View style={s.bottom}>
        {!minutes && (
          <View style={s.row}>
            <View style={s.size}>
              <Btn label="−" a11y="Smaller sets" onPress={() => setSize(Math.max(1, size - (size > 10 ? 5 : 1)))} />
              <Text style={type.body}>Sets of <Text style={{ fontFamily: F.semi }}>{size}</Text></Text>
              <Btn label="+" a11y="Larger sets" onPress={() => setSize(Math.min(q.goal, size + (size >= 10 ? 5 : 1)))} />
            </View>
            <Btn label="Undo" disabled={!undo.length} onPress={() => { setN(undo[undo.length - 1]); setUndo(undo.slice(0, -1)); }} />
          </View>
        )}
        {note ? <Text style={[type.body, { color: C.t5, textAlign: 'center' }]}>{note}</Text> : null}
        <Btn
          kind="primary" block disabled={busy || q.confirmed || (minutes && !ready)}
          label={busy ? 'Confirming…' : minutes && !ready ? `Reach ${q.goal} min to confirm` : ready ? 'Hold to confirm' : `Hold to confirm all ${q.goal}`}
          onPress={() => setNote('Hold the button to confirm.')} onLongPress={confirm}
        />
        {!q.confirmed && <Btn kind="quiet" label="I can't do this today" onPress={() => setSheet('swap')} />}
      </View>

      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)}>
        <Text style={type.h2}>{name}</Text>
        {HOW[q.workout] ? (
          <>
            <Text style={type.muted}>Works your {HOW[q.workout].works}.</Text>
            {HOW[q.workout].steps.map((step, i) => (
              <View key={i} style={s.step}><Text style={s.stepN}>{i + 1}</Text><Text style={[type.body, { flex: 1 }]}>{step}</Text></View>
            ))}
            <View style={s.mistake}><Text style={[type.label, { color: C.ink }]}>Most common mistake</Text><Text style={type.body}>{HOW[q.workout].mistake}</Text></View>
          </>
        ) : <Text style={type.muted}>Works your {w?.focus}. The how-to for this workout is not written yet.</Text>}
        <Btn label="Got it" block onPress={() => setSheet(null)} />
      </Sheet>

      <Sheet visible={sheet === 'swap'} onClose={() => setSheet(null)}>
        <Text style={type.h2}>Why not today?</Text>
        <Text style={type.muted}>The System issues another {STAT_NAME[q.stat]} workout for today. Your lasting limits don't change, and the new one starts at zero.</Text>
        {swapReasons(q.workout).map(r => <Btn key={r} label={REASON[r]} block disabled={busy} onPress={() => swap(r)} />)}
        <Btn kind="quiet" label="Never mind" onPress={() => setSheet(null)} />
      </Sheet>

      <SysWindow visible={!!paid && !paid.day && !paid.levels.length} heat={heat} title={paid ? titleOf(paid) : ''} actions={<Btn label="Done" kind="primary" onPress={() => router.back()} />}>
        {paid && <Lines paid={paid} quest={name} />}
      </SysWindow>

      <Sheet visible={!!paid?.day && !paid.levels.length} hot onClose={() => router.back()}>
        <Text style={[type.label, { color: C.ember }]}>Day cleared</Text>
        <Text style={s.streak}>{paid?.day?.streak}</Text>
        <Text style={[type.h2, { color: C.ember }]}>day streak</Text>
        {paid && <Lines paid={paid} quest={name} hot />}
        <Btn label="Done" kind="primary" hot block onPress={() => router.back()} />
      </Sheet>

      <Moment visible={!!paid?.levels.length} label="Level" figure={String(paid?.levels.at(-1) ?? '')} title={`${paid?.points ?? 0} stat points to place`}
        actions={<><Btn label="Place them" kind="primary" hot block onPress={() => router.replace('/character')} /><Btn label="Keep going" hot block onPress={() => router.back()} /></>}>
        <Text style={[type.body, { color: C.ember }]}>Place them on any stat. They sit beside what your body measures, never on top of it.</Text>
        {paid && <Lines paid={paid} quest={name} hot />}
      </Moment>
    </SafeAreaView>
  );
}

const titleOf = (p: Paid) => (p.statRose ? `${STAT_NAME[p.stat]} rose to ${p.statRose}` : 'Quest confirmed');
const pct = (g: number) => `+${Math.round(g * 100)}%`;

function Lines({ paid: p, quest, hot }: { paid: Paid; quest: string; hot?: boolean }) {
  const lines: [string, string][] = [
    [`${quest} confirmed`, `+${p.xp - (p.day?.xp ?? 0)} XP`],
    [p.statRose ? `${STAT_NAME[p.stat]} rose to ${p.statRose}` : STAT_NAME[p.stat], pct(p.statGain)],
  ];
  if (p.day) {
    lines.push(['All four quests', `+${p.day.xp} XP`]);
    lines.push([p.day.resolveRose ? `Resolve rose to ${p.day.resolveRose}` : 'Resolve', pct(p.day.resolveGain)]);
    lines.push(['Streak', `${p.day.streak} ${p.day.streak === 1 ? 'day' : 'days'}`]);
  }
  if (p.points) lines.push(['Stat points to place', `+${p.points}`]);
  return (
    <View style={{ gap: 6 }}>
      {lines.map(([l, r]) => (
        <View key={l} style={s.line}>
          <Text style={[type.body, hot && { color: C.ember }]}>{l}</Text>
          <Text style={[type.body, type.num, { fontFamily: F.semi }, hot && { color: C.ember }]}>{r}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  icon: { width: TARGET, height: TARGET, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  titleText: { fontFamily: F.semi, fontSize: 18, color: C.ink, textAlign: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  count: { fontFamily: F.display, fontSize: 148, lineHeight: 150, color: C.ink, fontVariant: ['tabular-nums'] },
  of: { fontFamily: F.semi, fontSize: 20, color: C.ink, fontVariant: ['tabular-nums'] },
  sets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 300 },
  setBox: { width: 20, height: 10, borderRadius: 2, borderWidth: 1.5, borderColor: C.edge },
  setOn: { backgroundColor: C.ink, borderColor: C.ink },
  bottom: { paddingHorizontal: 20, paddingBottom: 12, gap: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  size: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepN: { fontFamily: F.display, fontSize: 20, color: C.ink, width: 20 },
  mistake: { gap: 4, padding: 12, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
  streak: { fontFamily: F.display, fontSize: 96, lineHeight: 100, color: C.ember, fontVariant: ['tabular-nums'] },
});
