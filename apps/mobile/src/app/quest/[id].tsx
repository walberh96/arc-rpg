// One quest, being done: count the reps in sets or run the timer, then hold to confirm. The screen heats up with the
// count, and turns hot when it is in. The device only counts; the server pays and the System says what it paid.
import { type SwapReason, cutGoal, formatAmount, getWorkout, isLoaded, loadFor, setSize, swapReasons } from '@rankborn/rules';
import { HOW } from '@rankborn/rules/howto';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Figure } from '../../components/Figure';
import { Heat } from '../../components/Heat';
import { Hold } from '../../components/Hold';
import { Reward } from '../../components/Reward';
import { Btn, Foot, IconBtn, Num, SafeAreaView, Said, say, Sheet, SysWindow, Text, type } from '../../components/ui';
import { feel } from '../../lib/feel';
import { heatOf, nextQuest } from '../../lib/day';
import { readCount, readTimer, timerRuns, writeCount, writeTimer } from '../../lib/counts';
import { type Payout, useGame } from '../../lib/game';
import { minutesInHealth } from '../../lib/health';
import { showLive, watch } from '../../lib/live';
import { read } from '../../lib/store';
import { sayError, type ServerQuest, type Today, wake } from '../../lib/supabase';
import { C, F, STAT_NAME } from '../../lib/theme';
import { useBack } from '../../lib/useBack';
import { aboutQuest, clock, nameOf, REASON } from '../../lib/words';

export default function QuestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { today } = useGame();
  const q = today?.quests.find(x => x.id === id);
  if (!today || !q) return <Redirect href="/today" />;
  // A swap or a cut makes it another quest: the count starts from what the server holds.
  return <Session key={`${q.id} ${q.workout} ${q.goal}`} q={q} today={today} />;
}

function Session({ q, today }: { q: ServerQuest; today: Today }) {
  const { act, confirm, count: keep } = useGame();
  const { height, fontScale } = useWindowDimensions(), room = height > 700 && fontScale < 1.4; // for the figure over the count
  const minutes = q.unit === 'minutes', hold = minutes && q.stat !== 'sta', name = nameOf(q.workout), how = HOW[q.workout], wk = getWorkout(q.workout);
  const load = wk && isLoaded(wk) ? loadFor(q.goal) : 0; // with a weight: one they could lift this many times
  const done = q.confirmed || !!q.waiting;

  const n = readCount(today.day, q); // the watch counts too
  const [undo, setUndo] = useState<number[]>([]); // the sets added here
  const [size, setSet] = useState(setSize(q.goal));
  const [since, setSince] = useState(() => readTimer(today.day, q)); // when the running timer started; a hold starts 3 seconds ahead
  const [rest, setRest] = useState<number | null>(null); // when the rest between two sets ends
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [payout, setPayout] = useState<Payout | null>(null);
  const [kept, setKept] = useState(false);
  const [sheet, setSheet] = useState<'how' | 'swap' | null>(null);
  const [inHealth, setInHealth] = useState(0); // minutes of it that Apple Health already holds today

  const lead = since === null ? 0 : Math.max(0, Math.ceil((since - now) / 1000));
  const shown = since === null ? n : Math.min(q.goal, n + Math.max(0, now - since) / 60000);
  const ready = shown >= q.goal - 1e-9, hot = ready && !payout && !kept;
  const restLeft = rest === null ? 0 : Math.max(0, Math.ceil((rest - now) / 1000));
  const ticking = since !== null || rest !== null;

  const count = (to: number) => keep(q, to);
  const pause = (at: number) => { setSince(null); writeTimer(today.day, q, null); count(at); };

  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [ticking]);
  useEffect(() => {
    if (since === null) return;
    activateKeepAwakeAsync('quest').catch(() => {});
    return () => { deactivateKeepAwake('quest').catch(() => {}); };
  }, [since]);
  // The timer stops by itself at the goal, and the rest at its end. Both are felt, and said to who can't see them.
  useEffect(() => { if (since !== null && ready) { feel.done(); say('The time is in. Confirm it.'); pause(q.goal); } }, [since, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (rest !== null && restLeft === 0) { feel.set(); say('The rest is over.'); setRest(null); } }, [rest, restLeft]);
  useEffect(() => { if (lead > 0) feel.tap(); else if (since !== null && hold) feel.set(); }, [lead]); // eslint-disable-line react-hooks/exhaustive-deps
  // Outside the app: the timer that runs, or the rest. One left running for another quest stays there.
  useEffect(() => {
    if (since !== null) showLive({ quest: q, count: n, from: since - n * 60000, until: since + (q.goal - n) * 60000 });
    else if (rest !== null) showLive({ quest: q, count: n, from: Date.now(), until: rest, rest: { set: Math.min(size, q.goal - n) } });
    else if (!timerRuns()) showLive(null);
  }, [since, rest]); // eslint-disable-line react-hooks/exhaustive-deps
  // A timer goes on when this screen closes; a rest ends with it.
  useEffect(() => { watch(q.id); return () => { watch(null); if (!timerRuns()) showLive(null); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q.stat === 'sta' && !done) minutesInHealth(q.workout).then(m => setInHealth(Math.floor(m)), () => {}); }, [q, done]); // again when the app comes back and loads the day
  // Confirmed somewhere else, on the watch or before this opened: nothing is left to do here.
  const elsewhere = done && !busy && !payout && !kept;
  useEffect(() => { if (elsewhere) router.dismissTo('/today'); }, [elsewhere]);
  const nearly = shown >= q.goal * 0.8 && !done;
  useEffect(() => { if (nearly) wake('confirm-quest'); }, [nearly]);

  const toggle = () => {
    if (since !== null) { feel.tap(); pause(shown); return; }
    feel.set();
    const from = Date.now() + (hold ? 3000 : 0);
    setNow(Date.now()); setSince(from); writeCount(today.day, q, n); writeTimer(today.day, q, from); setNote('');
  };
  const add = () => {
    const to = Math.min(q.goal, n + size);
    setUndo([...undo, to - n]); count(to); setNote('');
    writeTimer(today.day, q, null); // a timer left running for another quest ends here
    say(to >= q.goal ? 'The count is in. Confirm it.' : `${to} of ${q.goal}`);
    if (to >= q.goal) { feel.done(); setRest(null); }
    else { feel.set(); setNow(Date.now()); setRest(Date.now() + (read<number>('rest') ?? 45) * 1000); }
  };

  const takeBack = () => { feel.pick(); count(Math.max(0, n - undo[undo.length - 1])); setUndo(undo.slice(0, -1)); setRest(null); };

  /** A timer that runs goes on, and what it ran until here is in the count. Today may not be underneath: a widget or a
   *  notification can open the app right here. */
  const close = () => {
    if (!done && since !== null) { writeTimer(today.day, q, Math.max(Date.now(), since)); count(shown); }
    router.dismissTo('/today');
  };
  useBack(close);
  const run = async (what: () => Promise<unknown>) => {
    setBusy(true); setNote('');
    try { await what(); } catch (e) { feel.stop(); setNote(sayError(e)); } finally { setBusy(false); }
  };
  const confirmIt = () => run(async () => {
    if (since !== null) pause(shown);
    setRest(null);
    const paid = await confirm(q, minutes ? q.goal : shown);
    if (paid) setPayout(paid); else setKept(true);
  });
  const swap = (reason: SwapReason) => run(async () => { if (since !== null) pause(shown); await act({ action: 'swap', questId: q.id, reason }).finally(() => setSheet(null)); feel.done(); });
  const cut = () => run(async () => { if (since !== null) pause(shown); await act({ action: 'cut', questId: q.id }).finally(() => setSheet(null)); feel.done(); });

  const next = nextQuest(today.quests, q.id);
  const open = (id: string) => router.replace({ pathname: '/quest/[id]', params: { id } });
  const sets = Math.min(24, Math.ceil(q.goal / size)), filled = Math.floor(n / size + 1e-9);
  const ink = hot ? C.ember : C.ink, ink2 = hot ? C.ember : C.ink2;
  const goal = formatAmount(q.goal, q.unit);
  const hint = ready ? (minutes ? 'The time is in. Confirm it below.' : 'The count is in. Confirm it below.')
    : !minutes ? (load && !n ? `Take a weight you could lift ${load} times.\nTap anywhere to add a set of ${size}` : `Tap anywhere to add a set of ${size}`)
      : lead ? 'Get in position' : since === null ? (n ? 'Tap anywhere to go on' : 'Tap anywhere to start the timer') : hold ? 'Hold it. Tap to rest.' : 'Tap anywhere to pause';

  return (
    <View style={s.screen}>
      <StatusBar style={hot ? 'dark' : 'light'} animated />
      <Heat share={shown / q.goal} hot={hot} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={s.top}>
          <IconBtn name="close" a11y="Back to Today" hot={hot} onPress={close} />
          <View style={s.title}>
            <Text style={[s.titleText, { color: ink }]} accessibilityRole="header">{name}</Text>
            <Text style={[type.muted, { color: ink2, textAlign: 'center' }]}>
              {aboutQuest(q)}
            </Text>
          </View>
          <Btn label="How" hot={hot} small onPress={() => setSheet('how')} />
        </View>

        <Pressable style={s.middle} disabled={ready || done} onPress={minutes ? toggle : add} accessibilityRole="button"
          accessibilityLabel={minutes ? `${since !== null ? 'Pause the timer' : n ? 'Go on with the timer' : 'Start the timer'}. ${clock(shown)} of ${goal}` : `Add a set of ${size}. ${n} of ${q.goal} done`}>
          {how && room && !ready && (
            <Animated.View entering={FadeIn} exiting={FadeOut.duration(160)}><Figure figure={how.figure} height={132} paused={minutes && since === null && n > 0} /></Animated.View>
          )}
          {minutes
            ? <Text style={[s.count, s.time, { color: ink }]}>{lead || clock(shown)}</Text>
            : <Num value={Math.round(n)} style={[s.count, { color: ink }]} />}
          <Text style={[s.of, { color: ink }]}>of {goal}</Text>
          {!minutes && <View style={s.sets}>{Array.from({ length: sets }, (_, i) => <View key={i} style={[s.setBox, hot && { borderColor: C.ember }, (i < filled || ready) && { backgroundColor: ink, borderColor: ink }]} />)}</View>}
          {rest !== null && !ready ? (
            <Text style={[type.h2, type.num]}>Rest {clock(restLeft / 60)}</Text>
          ) : <Text style={[type.muted, { color: ink2, textAlign: 'center' }]}>{hint}</Text>}
        </Pressable>

        <View style={s.bottom}>
          {!minutes && (rest !== null && !ready ? (
            <View style={s.row}>
              <Btn small label="+15 sec" onPress={() => setRest(rest + 15000)} />
              <Btn small label="Undo" disabled={!undo.length} onPress={takeBack} />
              <Btn small label="Skip rest" onPress={() => setRest(null)} />
            </View>
          ) : (
            <View style={s.row}>
              <View style={s.size}>
                <Btn label="−" a11y="Smaller sets" hot={hot} small disabled={size <= 1} onPress={() => { feel.pick(); setSet(Math.max(1, size - (size > 10 ? 5 : 1))); }} />
                <Text style={[type.body, { color: ink }]} maxFontSizeMultiplier={1.4}>Sets of <Text style={{ fontFamily: F.semi }}>{size}</Text></Text>
                <Btn label="+" a11y="Larger sets" hot={hot} small disabled={size >= q.goal} onPress={() => { feel.pick(); setSet(Math.min(q.goal, size + (size >= 10 ? 5 : 1))); }} />
              </View>
              <Btn label="Undo" small hot={hot} disabled={!undo.length} onPress={takeBack} />
            </View>
          ))}
          {inHealth > shown && !ready && <Btn label={`Count the ${formatAmount(inHealth, 'minutes')} in Apple Health`} block onPress={() => { feel.done(); pause(Math.min(q.goal, inHealth)); }} />}
          {note ? <Said style={[type.alert, { textAlign: 'center', color: ink }]}>{note}</Said> : null}
          <Hold label={busy ? 'Confirming…' : ready ? 'Hold to confirm' : minutes ? `Reach ${goal} to confirm` : `Hold to confirm all ${q.goal}`} hot={hot} disabled={busy || done || (minutes && !ready)} onDone={confirmIt} />
          <Btn kind="quiet" hot={hot} label="I can't do this today" disabled={done} onPress={() => setSheet('swap')} />
        </View>
      </SafeAreaView>

      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)}>
        <Text style={type.h2} accessibilityRole="header">{name}</Text>
        {how && (
          <>
            <Figure figure={how.figure} height={190} />
            <Text style={type.muted}>Works {wk?.focus.startsWith('the ') ? '' : 'your '}{wk?.focus}.</Text>
            {how.steps.map((step, i) => (
              <View key={i} style={s.step}><Text style={s.stepN}>{i + 1}</Text><Text style={[type.body, { flex: 1 }]}>{step}</Text></View>
            ))}
            {load > 0 && <Text style={type.body}><Text style={{ fontFamily: F.semi }}>How heavy.</Text> A weight you could lift about {load} times without stopping. When the last set feels as easy as the first, take more.</Text>}
            <View style={s.mistake}><Text style={type.h3}>Most common mistake</Text><Text style={type.body}>{how.mistake}</Text></View>
          </>
        )}
        <Foot><Btn label="Got it" block onPress={() => setSheet(null)} /></Foot>
      </Sheet>

      <Sheet visible={sheet === 'swap'} onClose={() => setSheet(null)}>
        <Text style={type.h2} accessibilityRole="header">Why not today?</Text>
        {swapReasons(q.workout).length > 0 && (
          <>
            <Text style={type.muted}>The System issues another {STAT_NAME[q.stat]} workout for today. Your lasting limits don&apos;t change, and the new one starts at zero.</Text>
            {swapReasons(q.workout).map(r => <Btn key={r} label={REASON[r]} block disabled={busy} onPress={() => swap(r)} />)}
          </>
        )}
        {!q.cut && (
          <>
            <Text style={[type.muted, { marginTop: 4 }]}>Or the System cuts it to {formatAmount(cutGoal(q), q.unit)}. It pays the same and clears the day, and your {STAT_NAME[q.stat]} waits.</Text>
            <Btn label="It's too much for me today" block disabled={busy} onPress={cut} />
          </>
        )}
        <Foot><Btn kind="quiet" label="Never mind" onPress={() => setSheet(null)} /></Foot>
      </Sheet>

      {payout && (
        <Reward payout={payout} heat={heatOf(today.quests)} next={next && nameOf(next.workout)} onNext={() => next && open(next.id)}
          onPoints={() => router.dismissTo('/character')} onClose={() => router.dismissTo('/today')} />
      )}
      <SysWindow visible={kept} onBack={() => router.dismissTo('/today')} heat={heatOf(today.quests)} title="Saved on this phone"
        actions={<>{next && <Btn small label={`Next: ${nameOf(next.workout)}`} kind="primary" onPress={() => open(next.id)} />}<Btn small label="Today" kind={next ? 'default' : 'primary'} onPress={() => router.dismissTo('/today')} /></>}>
        <Text style={type.body}>There is no signal. The System pays when it is back, and it has to be before midnight.</Text>
      </SysWindow>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  title: { flex: 1, alignItems: 'center' },
  titleText: { fontFamily: F.semi, fontSize: 18, textAlign: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  count: { fontFamily: F.display, fontSize: 140, lineHeight: 144, fontVariant: ['tabular-nums'] },
  time: { fontSize: 96, lineHeight: 104 },
  of: { fontFamily: F.semi, fontSize: 20, fontVariant: ['tabular-nums'] },
  sets: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, maxWidth: 300, marginVertical: 4 },
  setBox: { width: 28, height: 10, borderRadius: 2, borderWidth: 1.5, borderColor: C.edge },
  bottom: { paddingHorizontal: 20, paddingBottom: 8, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  size: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepN: { fontFamily: F.display, fontSize: 20, color: C.ink, width: 20 },
  mistake: { gap: 4, padding: 12, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
});
