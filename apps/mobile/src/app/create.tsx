// Creating the character, in the six steps of the mockup. The server makes it and issues the first day.
import { type Gear, type Limit, type Measured, type Units, ftInToCm, lbToKg, toScale } from '@arc-rpg/rules';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Btn, type } from '../components/ui';
import { useGame } from '../lib/game';
import { call, type Today } from '../lib/supabase';
import { C, F, STAT_NAME, TARGET } from '../lib/theme';

const LIMITS: [Limit, string][] = [['run', 'Running'], ['impact', 'Jumping or high impact'], ['floor', 'Getting down on the floor'], ['knees', 'Squatting or kneeling'], ['push', 'Pushing with my arms'], ['hands', 'Using my hands or wrists'], ['stand', 'Exercising on my feet']];
const GEAR: [Gear, string][] = [['dumbbells', 'Dumbbells'], ['barbell', 'Barbell and bench'], ['pullup', 'Pull-up bar'], ['bands', 'Resistance bands'], ['kettlebell', 'Kettlebell'], ['rope', 'Jump rope']];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TESTS: [Measured, string, string][] = [['str', 'Push-ups', 'in one go'], ['cor', 'Sit-ups', 'in one go'], ['agi', 'Squats', 'in one minute'], ['sta', 'Minutes of running', 'without stopping']];
// What the server accepts from a test (create-character's TEST_MAX).
const TEST_MAX: Record<Measured, number> = { str: 500, cor: 500, agi: 200, sta: 300 };

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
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
          <View style={s.days}>
            {DAYS.map((d, i) => {
              const on = rest.includes(i), next = toggle(rest, i);
              return (
                <Pressable key={d} style={[s.day, on && s.dayOn]} accessibilityRole="button" accessibilityState={{ selected: on }}
                  onPress={() => next.length >= 1 && next.length <= 2 && setRest(next)}>
                  <Text style={s.dayName}>{d}</Text>
                  <Text style={type.muted}>{on ? 'Rest' : 'Train'}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={type.muted}>You train {7 - rest.length} days a week. Rest: {rest.slice().sort().map(i => DAYS[i]).join(' and ')}.</Text>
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

function Field({ label, value, onChange, placeholder, numeric, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; numeric?: boolean; maxLength?: number }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput style={s.input} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.edge}
        keyboardType={numeric ? 'decimal-pad' : 'default'} autoCorrect={false} maxLength={maxLength} accessibilityLabel={label} />
    </View>
  );
}

/** One choice in a list: a square that shows a check when it is on. */
function Pick({ on, onPress, label, sub }: { on: boolean; onPress: () => void; label: string; sub?: string }) {
  return (
    <Pressable style={[s.pick, on && s.pickOn]} onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[s.box, on && { backgroundColor: C.ink, borderColor: C.ink }]}>
        {on && <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={C.void} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        {sub && <Text style={type.muted}>{sub}</Text>}
      </View>
    </Pressable>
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
  fieldLabel: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  input: { height: 56, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.void, color: C.ink, fontFamily: F.body, fontSize: 18 },
  pick: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge },
  pickOn: { borderColor: C.ink, backgroundColor: C.raise2 },
  box: { width: 22, height: 22, borderRadius: 2, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center' },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 64, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayOn: { borderColor: C.ink, backgroundColor: C.raise2 },
  dayName: { fontFamily: F.semi, fontSize: 14, color: C.ink },
});
