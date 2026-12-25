// Measuring a stat by doing it: the phone keeps the time and the person says how many. The starting test, a stat
// measured again and an exam's task are all this one, so they all measure the same thing.
import { type ExamTask, TEST_MAX, type Units, formatLift, kgToLb, lbToKg, onScale } from '@arc-rpg/rules';
import { HOW } from '@arc-rpg/rules/howto';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { type ReactNode, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feel } from '../lib/feel';
import { C, F, STAT_NAME } from '../lib/theme';
import { clock, nameOf, taskText } from '../lib/words';
import { Figure } from './Figure';
import { Btn, grows, IconBtn, Text, type } from './ui';

const ASK = {
  str: ['As many as you can, in one go', 'Stop when your form breaks. A pause longer than a breath ends the count.'],
  cor: ['As many as you can, in one go', 'Stop when your form breaks. A pause longer than a breath ends the count.'],
  agi: ['As many as you can in one minute', 'The clock runs for 60 seconds, and the phone buzzes when it ends.'],
  sta: ['As long as you can without stopping', 'Go at a pace you could talk at. The time goes on while the phone sleeps.'],
} as const;

export type Trial = Pick<ExamTask, 'stat' | 'workout' | 'unit'> & { target?: number };

/** A number set with a finger: typed on the figure itself, or moved by one and by ten. */
function Count({ value, onChange, max, label }: { value: number; onChange: (n: number) => void; max: number; label: string }) {
  const to = (n: number) => { feel.pick(); onChange(Math.max(0, Math.min(max, n))); };
  return (
    <View style={s.count}>
      <TextInput style={s.figure} maxFontSizeMultiplier={grows(96)} value={String(value)} onChangeText={t => onChange(Math.min(max, Number(t.replace(/\D/g, '')) || 0))} keyboardType="number-pad" selectTextOnFocus
        accessibilityLabel={label} maxLength={String(max).length} />
      <View style={s.steps}>
        {[-10, -1, 1, 10].map(d => <Btn key={d} small label={d > 0 ? `+${d}` : `−${-d}`} a11y={`${Math.abs(d)} ${d > 0 ? 'more' : 'less'}`} onPress={() => to(value + d)} />)}
      </View>
    </View>
  );
}

/** What stands between the header and the buttons: centred while it fits, scrolled when the keyboard or large text leaves it less room. */
const Middle = ({ children, tight }: { children: ReactNode; tight?: boolean }) => (
  <ScrollView style={{ flex: 1 }} contentContainerStyle={[s.middle, tight && { gap: 8 }]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
);

export function LiveTest({ trial, units, title, onDone, onClose, footer, busy }: {
  /** Null closes it. */
  trial: Trial | null; units: Units; title: string; busy?: boolean;
  /** What was managed: reps, minutes or kg. */
  onDone: (n: number) => void; onClose: () => void;
  footer?: (n: number) => ReactNode;
}) {
  return (
    <Modal visible={!!trial} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {trial && <Run key={`${trial.stat} ${trial.workout} ${trial.target}`} {...{ trial, units, title, onDone, onClose, footer, busy }} />}
    </Modal>
  );
}

function Run({ trial: t, units, title, onDone, onClose, footer, busy }: Omit<Parameters<typeof LiveTest>[0], 'trial'> & { trial: Trial }) {
  const { top, bottom } = useSafeAreaInsets();
  const lift = t.unit === 'kg', shownTarget = t.target === undefined ? null : lift ? parseFloat(formatLift(t.target, units)) : t.target;
  const [phase, setPhase] = useState<'ready' | 'on' | 'say'>(lift ? 'say' : 'ready');
  const [from, setFrom] = useState(0); // when the count-in ends and the test starts
  const [now, setNow] = useState(0);
  const [n, setN] = useState(shownTarget ?? 0);
  const passed = Math.max(0, (now - from) / 1000), lead = Math.ceil((from - now) / 1000);

  useEffect(() => {
    if (phase !== 'on') return;
    activateKeepAwakeAsync('test').catch(() => {});
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => { clearInterval(timer); deactivateKeepAwake('test').catch(() => {}); };
  }, [phase]);
  // The count-in and the start are felt, for whoever is already in position and not looking.
  useEffect(() => { if (phase === 'on') { if (lead > 0) feel.tap(); else feel.set(); } }, [phase, lead > 0 ? lead : 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = phase === 'on' && t.stat === 'agi' && passed >= 60;
  useEffect(() => { if (over) { feel.done(); setPhase('say'); } }, [over]);

  const start = () => { setNow(Date.now()); setFrom(Date.now() + 3000); setPhase('on'); };
  const stop = () => { feel.done(); if (t.stat === 'sta') setN(Math.floor(passed / 60)); setPhase('say'); };
  // A lift is judged by the number on the bar, so rounding to what a bar can hold never fails it.
  const result = !lift ? n : n >= shownTarget! ? Math.max(t.target!, units === 'metric' ? n : lbToKg(n)) : units === 'metric' ? n : lbToKg(n);
  const [ask, how] = ASK[t.stat];

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + 12 }}>
      <View style={s.top}>
        <IconBtn name="close" a11y="Close" onPress={onClose} />
        <View style={{ flex: 1 }}>
          <Text style={type.h3}>{title}</Text>
          <Text style={type.muted}>{nameOf(t.workout)}{t.target === undefined ? '' : `. The task: ${taskText(t as ExamTask, units)}`}</Text>
        </View>
      </View>

      {phase === 'ready' && (
        <>
          <Middle>
            {HOW[t.workout] && <Figure figure={HOW[t.workout].figure} height={180} />}
            <Text style={[type.h1, { textAlign: 'center' }]}>{ask}</Text>
            <Text style={[type.lead, { textAlign: 'center' }]}>{how}</Text>
          </Middle>
          <View style={s.foot}>
            <Btn label="Start" kind="primary" block onPress={start} />
            <Btn label={t.target === undefined ? 'I already know my number' : 'I already did it'} kind="quiet" onPress={() => setPhase('say')} />
          </View>
        </>
      )}

      {phase === 'on' && (
        <>
          <Middle>
            <Text style={s.big}>{lead > 0 ? lead : t.stat === 'agi' ? Math.ceil(60 - passed) : clock(passed / 60)}</Text>
            <Text style={type.lead}>{lead > 0 ? 'Get in position' : t.stat === 'agi' ? 'seconds left. Count your reps.' : t.stat === 'sta' ? 'Keep going' : 'Count your reps'}</Text>
          </Middle>
          <View style={s.foot}><Btn label={t.stat === 'agi' ? 'I stopped early' : 'I stopped'} kind="primary" block disabled={lead > 0} onPress={stop} /></View>
        </>
      )}

      {phase === 'say' && (
        <>
          <Middle tight>
            <Text style={[type.h1, { textAlign: 'center' }]}>{lift ? `What did you lift, once? In ${units === 'metric' ? 'kg' : 'lb'}` : t.stat === 'sta' ? 'How many minutes?' : 'How many did you do?'}</Text>
            <Count value={n} onChange={setN} max={lift ? Math.round(units === 'metric' ? 500 : kgToLb(500)) : TEST_MAX[t.stat]} label="What you managed" />
            {footer ? footer(result) : !lift && <Text style={type.lead}>That is {STAT_NAME[t.stat]} {Math.floor(onScale(t.stat, t.workout, n) + 1e-9)}.</Text>}
          </Middle>
          <View style={s.foot}>
            <Btn label="Save" kind="primary" block disabled={busy} onPress={() => onDone(result)} />
            {!lift && <Btn label="Do it again" kind="quiet" onPress={() => setPhase('ready')} />}
          </View>
        </>
      )}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  middle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 28 },
  big: { fontFamily: F.display, fontSize: 120, lineHeight: 124, color: C.ink, fontVariant: ['tabular-nums'] },
  foot: { paddingHorizontal: 24, gap: 6 },
  count: { alignItems: 'center', gap: 14 },
  figure: { fontFamily: F.display, fontSize: 96, height: 100, minWidth: 180, textAlign: 'center', color: C.ink, borderBottomWidth: 1.5, borderBottomColor: C.edge, padding: 0 },
  steps: { flexDirection: 'row', gap: 8 },
});
