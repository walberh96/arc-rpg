// Creating the character: six steps, the tests done with the phone as the judge, and then the System shows who came out.
import { type Gear, type Limit, type Measured, QUEST_STATS, TIERS, type Tier, type Units, benchmark, onScale } from '@arc-rpg/rules';
import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chips, Days, Field, GEAR_NAME, HeightField, okHeight, okWeight, Pick, Picks, round2, UnitsPick, WeightField } from '../components/form';
import { LiveTest, type Trial } from '../components/LiveTest';
import { Scan } from '../components/Scan';
import { Btn, IconBtn, Panel, Text, type } from '../components/ui';
import { feel } from '../lib/feel';
import { useGame } from '../lib/game';
import { readTell, setTell } from '../lib/outside';
import { call, sayAuth, sayError, supabase, type Today } from '../lib/supabase';
import { C, RANK_NAME, STAT_NAME } from '../lib/theme';
import { LIMIT_NAME, nameOf } from '../lib/words';

const HOW_MEASURED: Record<Measured, string> = { str: 'in one go', cor: 'in one go', agi: 'in one minute', sta: 'without stopping' };
const TIER_NAME: Record<Tier, string> = { starter: 'Starter', standard: 'Standard', full: 'Full' };
const STEPS = 6;
/** Where the phone is set to pounds and feet, it starts in them. */
const homeUnits = (): Units => (/-(US|LR|MM)\b/.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'imperial' : 'metric');

export default function Create() {
  const { set } = useGame();
  const [[step, forward], setAt] = useState<[number, boolean]>([1, true]);
  const [name, setName] = useState('');
  const [units, setUnits] = useState(homeUnits);
  const [heightCm, setHeight] = useState<number | null>(null);
  const [weightKg, setWeight] = useState<number | null>(null);
  const [limits, setLimits] = useState<Limit[]>([]);
  const [gear, setGear] = useState<Gear[]>([]);
  const [restDays, setRest] = useState<number[]>([6]);
  const [trained, setTrained] = useState(0);
  const [tests, setTests] = useState<Partial<Record<Measured, { workout: string; n: number }>>>({});
  const [tier, setTier] = useState<Tier>('starter');
  const [trial, setTrial] = useState<Trial | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [made, setMade] = useState<Today | null>(null);

  const go = (to: number) => { setNote(''); setAt([to, to > step]); };
  const back = () => (step === 1 ? router.dismissTo('/') : go(step - 1));
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  // A test counts for the workout it was done with: a limit picked afterwards may ask for another one.
  const standard = (stat: Measured) => benchmark(stat, { limits, gear });
  const measured = (stat: Measured) => (tests[stat]?.workout === standard(stat).id ? tests[stat]!.n : undefined);
  const missing = QUEST_STATS.filter(stat => measured(stat) === undefined);

  const make = async () => {
    setBusy(true); setNote('');
    try {
      // The account is made here, with the character: opening the app to look leaves nothing on the server.
      if (!(await supabase.auth.getSession()).data.session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) return setNote(sayAuth(error));
      }
      const test = Object.fromEntries(QUEST_STATS.flatMap(stat => (measured(stat) === undefined ? [] : [[stat, measured(stat)]])));
      const today = await call<Today>('create-character', {
        name: name.trim(), units, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, heightCm: round2(heightCm), weightKg: round2(weightKg),
        limits, gear, restDays, tier, test: { ...test, res: trained },
      });
      feel.done();
      setMade(today);
    } catch (e) { feel.stop(); setNote(sayError(e)); }
    finally { setBusy(false); }
  };

  if (made) return <Made today={made} onGo={() => set(made)} />;

  const steps: { title: string; lead?: string; body: ReactNode; next: string; ok?: boolean }[] = [
    {
      title: 'What should the System call you?',
      body: <Field label="Name" value={name} onChange={setName} placeholder="Kestrel" maxLength={24} autoFocus onSubmit={() => name.trim() && go(2)} />,
      next: 'Next', ok: name.trim().length > 0,
    },
    {
      title: 'Your body', lead: 'Optional. Your weight sets how heavy the lift of a rank exam is, and you can follow it in Body.',
      body: (
        <>
          <UnitsPick units={units} onChange={setUnits} />
          <View key={units} style={s.row}>
            <HeightField units={units} cm={heightCm} onChange={setHeight} />
            <WeightField units={units} kg={weightKg} onChange={setWeight} />
          </View>
          {!(okHeight(heightCm) && okWeight(weightKg)) && <Text style={type.alert}>That height or weight doesn&apos;t look right.</Text>}
        </>
      ),
      next: heightCm || weightKg ? 'Next' : 'Leave it out', ok: okHeight(heightCm) && okWeight(weightKg),
    },
    {
      title: "Anything you can't do?", lead: 'For an injury or for good. You are only issued quests you can do. There is no skip.',
      body: <Picks names={LIMIT_NAME} on={limits} onChange={setLimits} />,
      next: limits.length ? 'Next' : 'I can do all of these',
    },
    {
      title: 'Equipment you have', lead: 'None of it is needed. What you own adds workouts to the daily rotation.',
      body: <Picks names={GEAR_NAME} on={gear} onChange={setGear} />,
      next: gear.length ? 'Next' : 'Body weight only',
    },
    {
      title: 'Pick your rest days', lead: "On a rest day there is no quest, your streak holds and your stats don't slip.",
      body: (
        <>
          <Days rest={restDays} onChange={setRest} />
          <Text style={[type.h2, { marginTop: 16 }]}>How many days did you train last week?</Text>
          <Chips all={[0, 1, 2, 3, 4, 5, 6, 7]} on={n => n === trained} name={String} onPick={setTrained} a11y={n => `${n} days`} />
          <Text style={type.muted}>Your Resolve starts at {Math.max(1, trained)}. It grows with every day you clear.</Text>
        </>
      ),
      next: 'Next',
    },
    {
      title: 'Measure your starting stats', lead: 'Do each one now, with the phone keeping time. Whatever you leave starts at 1, and you can measure it any day.',
      body: (
        <>
          {QUEST_STATS.map(stat => {
            const wk = standard(stat), n = measured(stat);
            return (
              <Panel key={stat} style={s.test} fill={n === undefined ? C.raise : 'transparent'}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={type.h3}>{wk.name}, {HOW_MEASURED[stat]}</Text>
                  <Text style={type.muted}>{n === undefined ? `Measures your ${STAT_NAME[stat]}` : `${n}${stat === 'sta' ? ' minutes' : ''}: ${STAT_NAME[stat]} ${Math.floor(onScale(stat, wk.id, n) + 1e-9)}`}</Text>
                </View>
                <Btn small label={n === undefined ? 'Measure' : 'Again'} a11y={`Measure ${STAT_NAME[stat]}`} onPress={() => setTrial({ stat, workout: wk.id, unit: wk.unit })} />
              </Panel>
            );
          })}
          {missing.length > 0 && (
            <>
              <Text style={[type.h2, { marginTop: 16 }]}>{missing.length === 4 ? 'Until you measure, how much a day?' : 'And for what you leave, how much a day?'}</Text>
              {(Object.keys(TIERS) as Tier[]).map(t => (
                <Pick key={t} one on={tier === t} onPress={() => setTier(t)} label={TIER_NAME[t]} sub={`About ${TIERS[t].reps} reps, or ${TIERS[t].minutes} minutes of Stamina. The first days ask for less`} />
              ))}
            </>
          )}
        </>
      ),
      next: 'Create my character',
    },
  ];
  const at = steps[step - 1];

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={s.top}>
          <IconBtn name="back" a11y="Back" onPress={back} />
          <View style={s.dots}>{steps.map((_, i) => <View key={i} style={[s.dot, i < step && { backgroundColor: C.ink }]} />)}</View>
          <Text style={[type.muted, type.num]}>{step} of {STEPS}</Text>
        </View>
        <Animated.View key={step} style={{ flex: 1 }} entering={(forward ? FadeInRight : FadeInLeft).duration(240)}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <Text style={type.h1} accessibilityRole="header">{at.title}</Text>
            {at.lead && <Text style={type.lead}>{at.lead}</Text>}
            <View style={{ gap: 10 }}>{at.body}</View>
            {note ? <Text style={type.alert} accessibilityLiveRegion="polite">{note}</Text> : null}
          </ScrollView>
        </Animated.View>
        <View style={s.foot}>
          <Btn label={busy ? 'Creating…' : at.next} kind="primary" block disabled={busy || at.ok === false} onPress={() => (step < STEPS ? go(step + 1) : make())} />
        </View>
      </KeyboardAvoidingView>
      <LiveTest trial={trial} units={units} title={trial ? `Measure your ${STAT_NAME[trial.stat]}` : ''} onClose={() => setTrial(null)}
        onDone={n => { if (trial) setTests({ ...tests, [trial.stat]: { workout: trial.workout, n } }); setTrial(null); }} />
    </SafeAreaView>
  );
}

/** Who came out, and one question: whether the System may tell them each morning. */
function Made({ today, onGo }: { today: Today; onGo: () => void }) {
  const [asking, setAsking] = useState(false);
  const { character: c } = today, tell = readTell();
  return (
    <SafeAreaView style={s.screen}>
      {!asking ? (
        <>
          <ScrollView contentContainerStyle={[s.content, { gap: 12 }]}>
            <Text style={type.label}>System</Text>
            <Text style={type.h1} accessibilityRole="header">{today.name}, your character is made</Text>
            <Scan c={c} reveal />
            <Animated.View entering={FadeIn.delay(1900)} style={{ gap: 6 }}>
              <Text style={type.h2}>Level 1, rank {c.rank}: {RANK_NAME[c.rank]}</Text>
              <Text style={type.body}>{today.rest ? 'Today is a rest day. Your first quests are issued tomorrow.' : `Your first quests are issued: ${today.quests.map(q => nameOf(q.workout).toLowerCase()).join(', ')}.`}</Text>
            </Animated.View>
          </ScrollView>
          <View style={s.foot}><Btn label="Next" kind="primary" block onPress={() => setAsking(true)} /></View>
        </>
      ) : (
        <>
          <Animated.View entering={FadeInRight.duration(240)} style={[s.content, { flex: 1, justifyContent: 'center' }]}>
            <Text style={type.h1} accessibilityRole="header">Should the System tell you?</Text>
            <Text style={type.lead}>A notification at 7:00 in the morning with the day&apos;s quest, and one at 9:00 at night if something is still open. Nothing else, and nothing on a rest day.</Text>
            <Text style={type.muted}>You can pick another hour, or turn it off, in Body.</Text>
          </Animated.View>
          <View style={[s.foot, { gap: 6 }]}>
            <Btn label="Tell me" kind="primary" block onPress={() => setTell({ ...tell, on: true }, today).finally(onGo)} />
            <Btn label="No, I'll open the app" kind="quiet" onPress={() => setTell({ ...tell, on: false }, today).finally(onGo)} />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  dots: { flex: 1, flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.edge },
  content: { padding: 24, gap: 16 },
  foot: { paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  test: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 80 },
});
