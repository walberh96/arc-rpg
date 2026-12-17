// Creating the character, in the six steps of the mockup. The server makes it and issues the first day.
import { type Gear, type Limit, type Measured, type Units, ftInToCm, lbToKg, toScale } from '@arc-rpg/rules';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Days, Field, GEAR, LIMITS, Pick, toggle } from '../components/form';
import { Btn, type } from '../components/ui';
import { useGame } from '../lib/game';
import { call, type Today } from '../lib/supabase';
import { C, F, STAT_NAME, TARGET } from '../lib/theme';

const TESTS: [Measured, string, string][] = [['str', 'Push-ups', 'in one go'], ['cor', 'Sit-ups', 'in one go'], ['agi', 'Squats', 'in one minute'], ['sta', 'Minutes of running', 'without stopping']];
// What the server accepts from a test (create-character's TEST_MAX).
const TEST_MAX: Record<Measured, number> = { str: 500, cor: 500, agi: 200, sta: 300 };

const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

export default function Create() {
  const { set } = useGame();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [units, setUnits] = useState<Units>('imperial');
  const [body, setBody] = useState({ ft: '', inch: '', lb: '', cm: '', kg: '' });
  const [limits, setLimits] = useState<Limit[]>([]);
  const [gear, setGear] = useState<Gear[]>([]);
  const [rest, setRest] = useState<number[]>([6]);
  const [test, setTest] = useState<Record<Measured, string>>({ str: '', cor: '', agi: '', sta: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const metric = units === 'metric';
  const heightCm = metric ? num(body.cm) : num(body.ft) === null ? null : ftInToCm(num(body.ft)!, num(body.inch) ?? 0);
  const weightKg = metric ? num(body.kg) : num(body.lb) === null ? null : lbToKg(num(body.lb)!);
  const measured = (id: Measured) => { const n = num(test[id]); return n !== null && n >= 0 && n <= TEST_MAX[id] ? n : null; };
  const badBody = [heightCm, weightKg].some(v => v !== null && !(v > 0 && v < 500));

  async function make() {
    setBusy(true);
    setError('');
    try {
      const t = Object.fromEntries(TESTS.flatMap(([id]) => (measured(id) === null ? [] : [[id, measured(id)]])));
      const today = await call<Today>('create-character', {
        name: name.trim(), units, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        heightCm: heightCm && Math.round(heightCm), weightKg: weightKg && Math.round(weightKg * 10) / 10,
        limits, gear, restDays: rest, test: t,
      });
      set(today);
      router.replace('/today');
    } catch (e) {
      setError(e instanceof Error ? `The System refused: ${e.message}` : String(e));
      setBusy(false);
    }
  }

  const steps: Record<number, { title: string; lead?: string; body: React.ReactNode; next: string; ok?: boolean }> = {
    1: {
      title: 'What should the System call you?',
      body: <Field label="Name" value={name} onChange={setName} placeholder="Kestrel" maxLength={24} />,
      next: 'Next', ok: name.trim().length > 0,
    },
    2: {
      title: 'Your body', lead: 'Optional. Your weight sets how heavy a rank exam lift is.',
      body: (
        <>
          <View style={s.row}>
            <Pick on={!metric} onPress={() => setUnits('imperial')} label="Imperial" sub="lb, ft, mi" />
            <Pick on={metric} onPress={() => setUnits('metric')} label="Metric" sub="kg, cm, km" />
          </View>
          {metric ? (
            <View style={s.row}>
              <Field label="Height, cm" value={body.cm} onChange={cm => setBody({ ...body, cm })} placeholder="178" numeric />
              <Field label="Weight, kg" value={body.kg} onChange={kg => setBody({ ...body, kg })} placeholder="77" numeric />
            </View>
          ) : (
            <View style={s.row}>
              <Field label="Height, ft" value={body.ft} onChange={ft => setBody({ ...body, ft })} placeholder="5" numeric />
              <Field label="in" value={body.inch} onChange={inch => setBody({ ...body, inch })} placeholder="10" numeric />
              <Field label="Weight, lb" value={body.lb} onChange={lb => setBody({ ...body, lb })} placeholder="170" numeric />
            </View>
          )}
          {badBody && <Text style={type.muted}>That height or weight doesn't look right.</Text>}
        </>
      ),
      next: 'Next', ok: !badBody,
    },
    3: {
      title: "Anything you can't do?", lead: 'For an injury or for good. You are only issued quests you can do. There is no skip.',
      body: LIMITS.map(([id, l]) => <Pick key={id} on={limits.includes(id)} onPress={() => setLimits(toggle(limits, id))} label={l} />),
      next: limits.length ? 'Next' : 'I can do all of these',
    },
    4: {
      title: 'Equipment you have', lead: 'None of it is needed. What you own joins the daily rotation.',
      body: GEAR.map(([id, l]) => <Pick key={id} on={gear.includes(id)} onPress={() => setGear(toggle(gear, id))} label={l} />),
      next: gear.length ? 'Next' : 'Body weight only',
    },
    5: {
      title: 'Pick your rest days', lead: "One or two a week. On a rest day there is no quest, your streak holds and your stats don't slip.",
      body: (
        <>
          <Days rest={rest} onChange={setRest} />
        </>
      ),
      next: 'Next',
    },
    6: {
      title: 'Measure your starting stats', lead: 'Do each test and write what you managed. Leave one empty to start that stat at 1 and measure it later.',
      body: TESTS.map(([id, what, how]) => {
        const n = measured(id);
        return (
          <View key={id} style={{ gap: 4 }}>
            <Field label={`${what}, ${how}`} value={test[id]} onChange={v => setTest({ ...test, [id]: v })} placeholder="Not yet" numeric />
            <Text style={type.muted}>{n === null ? (test[id] ? 'That number is out of range.' : `${STAT_NAME[id]} starts at 1.`) : `That measures as ${STAT_NAME[id]} ${toScale(id, n)}.`}</Text>
          </View>
        );
      }),
      next: 'Create my character', ok: !busy,
    },
  };
  const at = steps[step];

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={s.top}>
          <Pressable style={s.icon} accessibilityRole="button" accessibilityLabel="Back" onPress={() => (step === 1 ? router.back() : setStep(step - 1))}>
            <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M15 6l-6 6 6 6" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
          </Pressable>
          <View style={s.dots}>{[1, 2, 3, 4, 5, 6].map(i => <View key={i} style={[s.dot, i <= step && { backgroundColor: C.ink }]} />)}</View>
          <Text style={[type.muted, type.num]}>{step} of 6</Text>
        </View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={type.h1}>{at.title}</Text>
          {at.lead && <Text style={type.lead}>{at.lead}</Text>}
          <View style={{ gap: 10 }}>{at.body}</View>
          {error ? <Text style={[type.body, { color: C.t5 }]}>{error}</Text> : null}
        </ScrollView>
        <View style={s.foot}>
          <Btn label={busy ? 'Creating…' : at.next} kind="primary" block disabled={at.ok === false} onPress={() => (step < 6 ? setStep(step + 1) : make())} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  icon: { width: TARGET, height: TARGET, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  dots: { flex: 1, flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.edge },
  content: { padding: 24, gap: 16 },
  foot: { paddingHorizontal: 24, paddingBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
});
