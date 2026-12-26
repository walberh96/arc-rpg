// Body: the weight, and everything the person sets. Each row opens a sheet that saves by itself. Limits, gear and rest
// days shape the days from tomorrow on.
import { QUEST_STATS, type Units, formatHeight, isMeasured } from '@rankborn/rules';
import Constants from 'expo-constants';
import { type ReactNode, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Delete, LinkEmail, useUser } from '../../components/Account';
import { Chips, Days, Field, GEAR_NAME, HeightField, okHeight, okWeight, Pick, Picks, round2, Stepper, UnitsPick, WeightField } from '../../components/form';
import { WeightCard } from '../../components/Weight';
import { Btn, Foot, Panel, Row, SafeAreaView, Said, Sheet, Text, type } from '../../components/ui';
import { feel } from '../../lib/feel';
import { useGame } from '../../lib/game';
import { connectHealth, hasHealth, leaveHealth, readsHealth, sendWeights } from '../../lib/health';
import { canTell, onTime, readTell, setTell } from '../../lib/outside';
import { read, write } from '../../lib/store';
import { sayError, type Today } from '../../lib/supabase';
import { C, STAT_NAME } from '../../lib/theme';
import { DAY_NAME, LIMIT_NAME, plural, shortDay } from '../../lib/words';

type What = 'weight' | 'rest' | 'limits' | 'gear' | 'full' | 'tell' | 'sets' | 'health' | 'you' | 'account' | 'delete';
const REST_BETWEEN = [30, 45, 60, 90, 120];
const hourName = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
const listed = <T extends string>(ids: T[], names: Record<T, string>, none: string) => (ids.length ? ids.map(id => names[id]).join(', ') : none);

export default function BodyScreen() {
  'use no memo'; // what this phone keeps is read each time it is drawn
  const { today } = useGame();
  const [user, setUser] = useUser();
  // The sheet keeps what it shows while it slides away; each opening starts its form again.
  const [sheet, setSheet] = useState<{ what: What; open: boolean; n: number }>({ what: 'rest', open: false, n: 0 });
  const [allowed, setAllowed] = useState(true);
  useEffect(() => { canTell().then(setAllowed); }, [sheet.open]);
  if (!today) return null;

  const c = today.character, tell = readTell();
  const open = (what: What) => setSheet({ what, open: true, n: sheet.n + 1 }), close = () => setSheet({ ...sheet, open: false });
  const linked = !!user?.email;
  // The phone's own sheet says what is read and asks; ours would cover it, so it opens after.
  const health = async () => { if (!readsHealth()) await connectHealth().catch(() => {}); open('health'); };

  const editor: Record<What, ReactNode> = {
    weight: <EditWeight today={today} done={close} />,
    rest: <EditRest today={today} done={close} />,
    limits: <EditLimits today={today} done={close} />,
    gear: <EditGear today={today} done={close} />,
    full: <EditFull today={today} done={close} />,
    tell: <EditTell today={today} done={close} />,
    sets: <EditSets done={close} />,
    health: <Health done={close} />,
    you: <EditYou today={today} done={close} />,
    account: <LinkEmail user={user} onLinked={setUser} onClose={close} />,
    delete: <Delete name={today.name} onClose={close} />,
  };

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={type.h1} accessibilityRole="header">Body</Text>
        <WeightCard today={today} onLog={() => open('weight')} />

        {user && !linked && (
          <Panel style={s.keep} fill="transparent">
            <Text style={type.h3}>Your character opens on this phone only</Text>
            <Text style={type.muted}>Lose the phone and it is lost. Link an email to keep it.</Text>
            <Btn label="Keep my character" block onPress={() => open('account')} />
          </Panel>
        )}

        <Group title="Training">
          <Row label="Rest days" detail={c.restDays.map(d => DAY_NAME[d]).join(' and ')} onPress={() => open('rest')} />
          <Row line label="What you can't do" detail={listed(c.limits, LIMIT_NAME, 'Nothing: every workout is in')} onPress={() => open('limits')} />
          <Row line label="Equipment you have" detail={listed(c.gear, GEAR_NAME, 'None: body weight only')} onPress={() => open('gear')} />
          <Row line label="Full rest" detail={c.resting ? `Since ${shortDay(c.resting)}. No quests until you end it` : 'For an injury or an illness: no quests, and the streak holds'} onPress={() => open('full')} />
        </Group>
        <Group title="On this phone">
          <Row label="Notifications" detail={!tell.on ? 'Off' : !allowed ? "Not allowed in the phone's settings" : `${hourName(tell.hour)}, and 9:00 PM if a quest is open`} onPress={() => open('tell')} />
          <Row line label="Rest between sets" detail={`${read<number>('rest') ?? 45} seconds`} onPress={() => open('sets')} />
          {hasHealth && <Row line label="Apple Health" detail={readsHealth() ? 'It gives your weight and the day\'s workouts' : 'Not connected'} onPress={health} />}
        </Group>
        <Group title="You">
          <Row label={today.name} detail={`${today.heightCm ? `${formatHeight(today.heightCm, today.units)}, ` : ''}${today.units} units`} onPress={() => open('you')} />
          <Row line label="Account" detail={!user ? 'Not known without signal' : linked ? `Linked to ${user.email}` : 'No email linked'} onPress={() => open('account')} />
          <Row line label="Delete my character" detail="And everything the server keeps about you" onPress={() => open('delete')} />
        </Group>
        <Text style={type.muted}>Rankborn {Constants.expoConfig?.version}. The workouts are general, not medical advice. If something hurts, stop.</Text>
      </ScrollView>
      <Sheet visible={sheet.open} onClose={close}><View key={sheet.n} style={{ gap: 14 }}>{editor[sheet.what]}</View></Sheet>
    </SafeAreaView>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <View><Text style={[type.label, { paddingBottom: 4 }]} accessibilityRole="header">{title}</Text>{children}</View>
);

type Edit = { today: Today; done: () => void };
/** The foot of an editor: what went wrong, and Save, which closes the sheet when the server has it. */
function Save({ body, done, disabled, label = 'Save', children }: { body: { action: string } & Record<string, unknown>; done: () => void; disabled?: boolean; label?: string; children?: ReactNode }) {
  const { act } = useGame();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const save = async () => {
    setBusy(true); setNote('');
    try { await act(body); feel.done(); done(); } catch (e) { feel.stop(); setNote(sayError(e)); } finally { setBusy(false); }
  };
  return (
    <Foot>
      {note ? <Said style={type.alert}>{note}</Said> : null}
      <Btn label={busy ? 'Saving…' : label} kind="primary" block disabled={busy || disabled} onPress={save} />
      {children}
    </Foot>
  );
}
const Title = ({ children, lead }: { children: string; lead?: string }) => (
  <><Text style={type.h2} accessibilityRole="header">{children}</Text>{lead && <Text style={type.muted}>{lead}</Text>}</>
);

function EditWeight({ today, done }: Edit) {
  const [kg, setKg] = useState(today.weightKg);
  return (
    <>
      <Title lead="One a day: logging it again changes today's.">Your weight today</Title>
      <WeightField units={today.units} kg={kg} onChange={setKg} autoFocus />
      {!okWeight(kg) && <Text style={type.alert}>That weight doesn&apos;t look right.</Text>}
      <Save body={{ action: 'weight', entries: [{ day: today.day, kg: round2(kg) }] }} done={done} disabled={kg === null || !okWeight(kg)} />
    </>
  );
}
function EditRest({ today, done }: Edit) {
  const [restDays, setRest] = useState(today.character.restDays);
  return (
    <>
      <Title lead="No quest, the streak holds and your stats don't slip. A change counts from tomorrow.">Rest days</Title>
      <Days rest={restDays} onChange={setRest} />
      <Save body={{ action: 'settings', restDays }} done={done} />
    </>
  );
}
function EditLimits({ today, done }: Edit) {
  const c = today.character, [limits, setLimits] = useState(c.limits);
  const again = QUEST_STATS.filter(stat => isMeasured(c, stat) && !isMeasured({ ...c, limits }, stat));
  return (
    <>
      <Title lead="For an injury or for good. You are not issued a quest that needs it, from tomorrow.">What you can&apos;t do</Title>
      <Picks names={LIMIT_NAME} on={limits} onChange={setLimits} />
      {again.length > 0 && (
        <Said style={type.muted}>
          {again.map(stat => STAT_NAME[stat]).join(', ')}: another workout measures {again.length > 1 ? 'them' : 'it'} now. The numbers stay, and the quests start small until you measure again, on Character.
        </Said>
      )}
      <Save body={{ action: 'settings', limits }} done={done} />
    </>
  );
}
function EditGear({ today, done }: Edit) {
  const [gear, setGear] = useState(today.character.gear);
  return (
    <>
      <Title lead="What you own adds workouts to the rotation, from tomorrow.">Equipment you have</Title>
      <Picks names={GEAR_NAME} on={gear} onChange={setGear} />
      <Save body={{ action: 'settings', gear }} done={done} />
    </>
  );
}
function EditFull({ today, done }: Edit) {
  const { resting, streak } = today.character;
  return resting ? (
    <>
      <Title>Full rest</Title>
      <Text style={type.body}>It began on {shortDay(resting)}. When you end it, the quests come back{streak ? `, your streak goes on from ${streak}` : ''}, and the first days ask for less.</Text>
      <Save body={{ action: 'rest', on: false }} done={done} label="End the full rest" />
    </>
  ) : (
    <>
      <Title>Take a full rest?</Title>
      <Text style={type.body}>For an injury or an illness. No quests are issued and your streak holds until you end it. After 7 training days your stats start to slip a little each day, because the body does.</Text>
      {today.character.exam?.state === 'on' && <Text style={type.body}>The exam you are taking ends, and you can try again in 3 days.</Text>}
      <Save body={{ action: 'rest', on: true }} done={done} label="Start the full rest"><Btn label="Not now" kind="quiet" onPress={done} /></Save>
    </>
  );
}
function EditTell({ today, done }: Edit) {
  const [tell, setMine] = useState(readTell);
  const [refused, setRefused] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => { onTime().then(on => setLate(!on), () => {}); }, []);
  const save = async () => { const granted = await setTell(tell, today); if (tell.on && !granted) setRefused(true); else { feel.done(); done(); } };
  return (
    <>
      <Title lead="Only on training days, and never between 10:00 PM and 7:00 AM.">Notifications</Title>
      <Pick one on={tell.on} onPress={() => setMine({ ...tell, on: true })} label="On" sub="The day's quest in the morning, and at 9:00 PM if one is still open" />
      <Pick one on={!tell.on} onPress={() => setMine({ ...tell, on: false })} label="Off" />
      {tell.on && <Stepper a11y="The morning one" value={tell.hour} min={7} max={20} onChange={hour => setMine({ ...tell, hour })} name={hourName} />}
      {tell.on && late && (
        <>
          <Text style={type.muted}>To save battery, Android may hold them back: half a minute for the end of a rest, up to an hour for the evening one. Allow exact alarms and they ring on time.</Text>
          <Btn label="Ring on time" block onPress={() => onTime(true).then(on => setLate(!on), () => {})} />
        </>
      )}
      {refused && (
        <>
          <Said style={type.alert}>The phone doesn&apos;t let Rankborn send notifications. You can allow them in its settings.</Said>
          <Btn label="Open the settings" block onPress={() => Linking.openSettings()} />
        </>
      )}
      <Foot><Btn label="Save" kind="primary" block onPress={save} /></Foot>
    </>
  );
}
function EditSets({ done }: { done: () => void }) {
  const [rest, setRest] = useState(read<number>('rest') ?? 45);
  return (
    <>
      <Title lead="A timer starts after each set, and the phone buzzes when it ends. You can always skip it.">Rest between sets</Title>
      <Chips all={REST_BETWEEN} on={n => n === rest} onPick={setRest} name={n => `${n} s`} a11y={n => `${n} seconds`} />
      <Foot><Btn label="Save" kind="primary" block onPress={() => { write('rest', rest); feel.done(); done(); }} /></Foot>
    </>
  );
}
function Health({ done }: { done: () => void }) {
  const { load } = useGame(), on = readsHealth();
  const [note, setNote] = useState('');
  useEffect(() => {
    sendWeights().then(weighed => {
      if (weighed) { load(); setNote(`${plural(weighed.sent, 'weight')} read from it now.`); }
    }, e => setNote(sayError(e)));
  }, [load]);
  return (
    <>
      <Title>{on ? 'Apple Health is connected' : 'Apple Health is not connected'}</Title>
      <Text style={type.body}>Rankborn reads two things and writes none. Your weight, to follow it here. And the workouts of the day: a run, a walk or a ride you already did is offered when it is that day&apos;s quest. The workouts never leave this phone.</Text>
      {note ? <Said style={type.body}>{note}</Said> : null}
      <Text style={type.muted}>If nothing comes, look at what it may read: in the Health app, your picture, then Apps, then Rankborn.</Text>
      <Foot>
        <Btn label="Done" kind="primary" block onPress={done} />
        {on && <Btn label="Stop reading it" kind="quiet" onPress={() => { leaveHealth(); done(); }} />}
      </Foot>
    </>
  );
}
function EditYou({ today, done }: Edit) {
  const [name, setName] = useState(today.name);
  const [units, setUnits] = useState<Units>(today.units);
  const [heightCm, setHeight] = useState(today.heightCm);
  return (
    <>
      <Title>You</Title>
      <Field label="Name" value={name} onChange={setName} maxLength={24} />
      <UnitsPick units={units} onChange={setUnits} />
      <View key={units} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}><HeightField units={units} cm={heightCm} onChange={setHeight} /></View>
      {!okHeight(heightCm) && <Text style={type.alert}>That height doesn&apos;t look right.</Text>}
      <Save body={{ action: 'settings', name: name.trim(), units, ...(heightCm ? { heightCm: round2(heightCm) } : {}) }} done={done} disabled={!name.trim() || !okHeight(heightCm)} />
    </>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 22, paddingBottom: 32 },
  keep: { padding: 18, gap: 10 },
});
