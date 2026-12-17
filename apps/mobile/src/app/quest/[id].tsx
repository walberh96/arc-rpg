// One quest, being done: count the reps in sets or run the timer, then hold to confirm. The device only
// counts; the server pays (confirm-quest) and the System says what it paid.
import { type Paid, getWorkout } from '@arc-rpg/rules';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Btn, SysWindow, type } from '../../components/ui';
import { useGame } from '../../lib/game';
import { call, type ConfirmResult, Refused, supabase, type Today } from '../../lib/supabase';
import { C, F, STAT_NAME, TARGET, clock } from '../../lib/theme';

const REFUSALS: Record<string, string> = {
  'day-closed': "That day is over. Today's quests are new.",
  'under-goal': 'Reach the time first.',
  'already-confirmed': 'This quest is already confirmed.',
};

export default function QuestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { today, set } = useGame();
  const q = today?.quests.find(x => x.id === id);
  const [n, setN] = useState(q?.progress ?? 0);
  const [undo, setUndo] = useState<number[]>([]);
  const [size, setSize] = useState(Math.max(1, Math.ceil((q?.goal ?? 10) / 10)));
  const [since, setSince] = useState<number | null>(null); // when the timer started, while it runs
  const [, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [paid, setPaid] = useState<Paid | null>(null);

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
          <Text style={type.muted}>{STAT_NAME[q.stat]}, {w?.focus}</Text>
        </View>
        <View style={{ width: TARGET }} />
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
              <Btn label="−" onPress={() => setSize(Math.max(1, size - (size > 10 ? 5 : 1)))} />
              <Text style={type.body}>Sets of <Text style={{ fontFamily: F.semi }}>{size}</Text></Text>
              <Btn label="+" onPress={() => setSize(Math.min(q.goal, size + (size >= 10 ? 5 : 1)))} />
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
      </View>

      <SysWindow visible={!!paid} heat={heat} title={paid ? titleOf(paid) : ''} actions={<Btn label="Done" kind="primary" onPress={() => router.back()} />}>
        {paid && <Lines paid={paid} quest={name} />}
      </SysWindow>
    </SafeAreaView>
  );
}

const titleOf = (p: Paid) => (p.levels.length ? `Level ${p.levels[p.levels.length - 1]}` : p.day ? 'Day cleared' : 'Quest confirmed');
const pct = (g: number) => `+${Math.round(g * 100)}%`;

function Lines({ paid: p, quest }: { paid: Paid; quest: string }) {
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
          <Text style={type.body}>{l}</Text>
          <Text style={[type.body, type.num, { fontFamily: F.semi }]}>{r}</Text>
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
});
