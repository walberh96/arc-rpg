// The character sheet: the rank, the body scan, and each stat with what it means in the body.
import { type Measured, type Stat, fromScale, toScale } from '@arc-rpg/rules';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Scan, shown } from '../components/Scan';
import { Bar, Btn, Panel, Sheet, Tabs, type } from '../components/ui';
import { useGame } from '../lib/game';
import { Refused } from '../lib/supabase';
import { BODY, C, F, RANK_NAME, STATS, STAT_NAME } from '../lib/theme';

// What a re-test asks for each stat, as the starting test did.
const TEST: Record<Measured, string> = { str: 'Push-ups in one go', cor: 'Sit-ups in one go', agi: 'Squats in one minute', sta: 'Minutes of running without stopping' };

export default function CharacterScreen() {
  const { today, act } = useGame();
  const [measure, setMeasure] = useState<Measured | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!today) return <Redirect href="/" />;
  const c = today.character;

  const run = async (body: { action: string } & Record<string, unknown>) => {
    setBusy(true); setNote('');
    try { await act(body); setMeasure(null); setValue(''); }
    catch (e) { setNote(e instanceof Refused ? `The System refused: ${e.reason}` : String(e)); }
    finally { setBusy(false); }
  };
  const n = Number(value);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.head}>
          <Panel style={s.badge}>
            <Text style={type.muted}>Rank</Text>
            <Text style={s.rank}>{c.rank}</Text>
          </Panel>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.name}>{today.name}</Text>
            <Text style={type.muted}>{RANK_NAME[c.rank]}, level {c.level}, {c.streak}-day streak</Text>
          </View>
        </View>

        {c.points > 0 && (
          <View style={s.points}>
            <Text style={[type.body, { color: C.void, fontFamily: F.semi }]}>{c.points} stat points to place</Text>
            <Text style={[type.muted, { color: C.void }]}>Tap + on any stat. A placed point sits beside what your body measures.</Text>
          </View>
        )}

        <Scan c={c} />
        <Text style={type.muted}>Each part of the body is lit by its stat, and the heart is Stamina.</Text>

        <View>
          {STATS.map((id, i) => {
            const means = id === 'res' ? 'Grows each day you clear all four quests' : c.measured[id] ? BODY[id](fromScale(id, c.stats[id])) : 'Not measured yet';
            const placed = c.placed[id] ? `, plus ${c.placed[id]} placed` : '';
            return (
              <View key={id} style={[s.stat, i > 0 && s.statLine]}>
                <View style={s.statTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.statName}>{STAT_NAME[id]}</Text>
                    <Text style={type.muted}>{means}{placed}</Text>
                  </View>
                  <Text style={s.statVal}>{shown(c, id)}</Text>
                  {c.points > 0 && <Btn label="+" a11y={`Place a point on ${STAT_NAME[id]}`} disabled={busy} onPress={() => run({ action: 'place-point', stat: id })} />}
                </View>
                <View style={s.next}>
                  <View style={{ flex: 1 }}><Bar value={c.progress[id]} kind="stat" slim /></View>
                  <Text style={[type.muted, type.num]}>{Math.round(c.progress[id] * 100)}% to {shown(c, id) + 1}</Text>
                </View>
                {id !== 'res' && <View style={{ alignItems: 'flex-start' }}><Btn kind="quiet" label="Measure again" onPress={() => setMeasure(id as Measured)} /></View>}
              </View>
            );
          })}
        </View>
        {note ? <Text style={[type.body, { color: C.t5 }]}>{note}</Text> : null}
      </ScrollView>
      <Sheet visible={!!measure} onClose={() => setMeasure(null)}>
        {measure && (
          <>
            <Text style={type.h2}>Measure {STAT_NAME[measure]} again</Text>
            <Text style={type.muted}>Do the test and write what you managed. It can raise the stat, never lower it.</Text>
            <Text style={s.fieldLabel}>{TEST[measure]}</Text>
            <TextInput style={s.input} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.edge} accessibilityLabel={TEST[measure]} />
            {value.trim() !== '' && !isNaN(n) && <Text style={type.muted}>That measures as {STAT_NAME[measure]} {toScale(measure, n)}{toScale(measure, n) <= c.stats[measure] ? `, not above ${c.stats[measure]}` : ''}.</Text>}
            <Btn label="Save" kind="primary" block disabled={busy || value.trim() === '' || isNaN(n) || n < 0} onPress={() => run({ action: 'retest', stat: measure, measured: n })} />
          </>
        )}
      </Sheet>
      <Tabs on="character" />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  badge: { width: 76, height: 84, alignItems: 'center', justifyContent: 'center' },
  rank: { fontFamily: F.display, fontSize: 44, lineHeight: 48, color: C.ink },
  name: { fontFamily: F.semi, fontSize: 20, color: C.ink },
  points: { backgroundColor: C.ink, borderRadius: 3, padding: 14, gap: 2 },
  stat: { paddingVertical: 12, gap: 8 },
  statLine: { borderTopWidth: 1, borderTopColor: C.line },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statName: { fontFamily: F.semi, fontSize: 16, color: C.ink },
  statVal: { fontFamily: F.display, fontSize: 28, color: C.ink, fontVariant: ['tabular-nums'] },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldLabel: { fontFamily: F.semi, fontSize: 14, color: C.ink },
  input: { height: 56, paddingHorizontal: 16, borderRadius: 3, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.void, color: C.ink, fontFamily: F.body, fontSize: 18 },
});
