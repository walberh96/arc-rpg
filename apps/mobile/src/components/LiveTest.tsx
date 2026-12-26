// Measuring a stat by doing it: the phone keeps the time and the person says how many. The starting test, a stat
// measured again and an exam's task are all this one, so they all measure the same thing.
import { type ExamTask, TEST_MAX, type Units, formatLift, kgToLb, lbToKg, onScale } from '@rankborn/rules';
import { HOW } from '@rankborn/rules/howto';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feel } from '../lib/feel';
import { read, write } from '../lib/store';
import { C, F, STAT_NAME } from '../lib/theme';
import { clock, nameOf, taskText } from '../lib/words';
import { Figure } from './Figure';
import { CARET } from './form';
import { Btn, grows, IconBtn, Said, Text, type } from './ui';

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
      <TextInput {...CARET} style={s.figure} maxFontSizeMultiplier={grows(96)} value={String(value)} onChangeText={t => onChange(Math.min(max, Number(t.replace(/\D/g, '')) || 0))} keyboardType="number-pad" selectTextOnFocus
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

export function LiveTest({ trial, units, title, onDone, onClose, footer, busy, note }: {
  /** Null closes it. */
  trial: Trial | null; units: Units; title: string; busy?: boolean;
  /** Why it could not be saved. The test stays open with its number. */
  note?: string;
  /** What was managed: reps, minutes or kg. */
  onDone: (n: number) => void; onClose: () => void;
  footer?: (n: number) => ReactNode;
}) {
  const close = () => { write('trial', null); onClose(); };
  return (
    <Modal visible={!!trial} animationType="slide" onRequestClose={close} statusBarTranslucent>
      {trial && <Run key={keyOf(trial)} {...{ trial, units, title, onDone, onClose: close, footer, busy, note }} />}
    </Modal>
  );
}

const keyOf = (t: Trial) => `${t.stat} ${t.workout} ${t.target}`;
/** When the Stamina test that is running started: an hour's run goes on though the phone closes the app meanwhile. */
const started = (t: Trial): number => {
  const left = read<{ key: string; from: number }>('trial');
  return left?.key === keyOf(t) && Date.now() - left.from < TEST_MAX.sta * 60000 ? left.from : 0;
};

function Run({ trial: t, units, title, onDone, onClose, footer, busy, note }: Omit<Parameters<typeof LiveTest>[0], 'trial'> & { trial: Trial }) {
  const { top, bottom } = useSafeAreaInsets();
  const lift = t.unit === 'kg', shownTarget = t.target === undefined ? null : lift ? parseFloat(formatLift(t.target, units)) : t.target;
  const [from, setFrom] = useState(() => started(t)); // when the count-in ends and the test starts
  const [phase, setPhase] = useState<'ready' | 'on' | 'say'>(lift ? 'say' : from ? 'on' : 'ready');
  const [now, setNow] = useState(() => Date.now());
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

  const start = () => {
    const begins = Date.now() + 3000;
    setNow(Date.now()); setFrom(begins); setPhase('on');
    if (t.stat === 'sta') write('trial', { key: keyOf(t), from: begins });
  };
  const stop = () => { feel.done(); if (t.stat === 'sta') setN(Math.floor(passed / 60)); setPhase('say'); write('trial', null); };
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
            {note ? <Said style={[type.alert, { textAlign: 'center' }]}>{note}</Said> : null}
            <Btn label="Save" kind="primary" block disabled={busy} onPress={() => { Keyboard.dismiss(); onDone(result); }} />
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
  // Android scrolls a field to its cursor when the line is taller than the box, and cuts the figure in half.
  figure: { ...(Platform.OS === 'android' && { lineHeight: 100, includeFontPadding: false }), fontFamily: F.display, fontSize: 96, height: 100, minWidth: 180, textAlign: 'center', color: C.ink, borderBottomWidth: 1.5, borderBottomColor: C.edge, padding: 0 },
  steps: { flexDirection: 'row', gap: 8 },
});
