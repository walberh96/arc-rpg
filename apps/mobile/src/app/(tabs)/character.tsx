// The character sheet: the rank, the body scan, each stat with what it means in the body, and what is still ahead.
import { type Measured, RANK_BARS, XP_PER_PLACED_POINT, benchmark, isMeasured, nextUnlocks } from '@rankborn/rules';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { LiveTest, type Trial } from '../../components/LiveTest';
import { Placed, Scan } from '../../components/Scan';
import { Bar, Btn, Num, Panel, Row, SafeAreaView, Said, SysWindow, Text, type } from '../../components/ui';
import { feel } from '../../lib/feel';
import { useGame } from '../../lib/game';
import { sayError } from '../../lib/supabase';
import { C, F, RANK_NAME, STATS, STAT_NAME } from '../../lib/theme';
import { bodyText, meaning, plural, unlockText } from '../../lib/words';

export default function CharacterScreen() {
  const { today, act } = useGame();
  const [trial, setTrial] = useState<Trial | null>(null);
  const [result, setResult] = useState<{ stat: Measured; n: number; from: number; to: number; progress: number; lower: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  if (!today) return null;
  const c = today.character;

  const run = async (what: () => Promise<unknown>) => {
    setBusy(true); setNote('');
    try { await what(); setTrial(null); } catch (e) { feel.stop(); setNote(sayError(e)); } finally { setBusy(false); }
  };
  const place = (stat: string) => { feel.set(); run(() => act({ action: 'place-point', stat })); };
  const save = (stat: Measured, n: number) => run(async () => {
    const next = await act({ action: 'retest', stat, measured: n });
    feel.done();
    const { stats, progress, tests } = next.character;
    setResult({ stat, n, from: c.stats[stat], to: stats[stat], progress: progress[stat], lower: tests[stat]!.over > 0 });
  });

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.head}>
          <Panel style={s.badge}>
            <Text style={type.muted}>Rank</Text>
            <Text style={s.rank}>{c.rank}</Text>
          </Panel>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.h2} numberOfLines={1} accessibilityRole="header">{today.name}</Text>
            <Text style={type.muted}>{RANK_NAME[c.rank]}, level {c.level}, {c.streak}-day streak</Text>
          </View>
        </View>

        {c.points > 0 && (
          <Animated.View entering={FadeInDown} exiting={FadeOut} style={s.points}>
            <Text style={[type.h3, { color: C.void }]}>{plural(c.points, 'stat point')} to place</Text>
            <Text style={[type.muted, { color: C.void }]}>Tap + on a stat. Each point adds {XP_PER_PLACED_POINT} XP to its quest, every day, and shows beside what your body measures.</Text>
          </Animated.View>
        )}

        <Scan c={c} />
        <Text style={type.muted}>Each part of the body is lit by its stat, and the heart is Stamina.</Text>
        {note && !trial ? <Said style={type.alert}>{note}</Said> : null}

        <View>
          {STATS.map((id, i) => {
            const measured = id !== 'res', test = measured && isMeasured(c, id);
            return (
              <View key={id} style={[s.stat, i > 0 && s.line]}>
                <View style={s.statTop}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.h3}>{STAT_NAME[id]}</Text>
                    <Text style={type.muted}>{meaning(c, id)}</Text>
                  </View>
                  <View style={s.number}><Num style={s.val} value={c.stats[id]} /><Placed c={c} id={id} /></View>
                  {c.points > 0 && <Btn label="+" a11y={`Place a point on ${STAT_NAME[id]}`} disabled={busy} onPress={() => place(id)} />}
                </View>
                <View style={s.next}>
                  <View style={{ flex: 1 }}><Bar value={c.progress[id]} kind="stat" slim /></View>
                  <Text style={[type.muted, type.num]}>{Math.min(99, Math.round(c.progress[id] * 100))}% to {c.stats[id] + 1}</Text>
                </View>
                {measured && (
                  <View style={s.measure}>
                    <Text style={[type.muted, { flex: 1 }]}>{test && c.stats[id] > c.start[id] ? `Started at ${c.start[id]}` : ''}</Text>
                    <Btn kind={test ? 'quiet' : 'default'} small label={test ? 'Measure again' : 'Measure it'} a11y={`Measure ${STAT_NAME[id]}${test ? ' again' : ''}`} disabled={busy}
                      onPress={() => { const wk = benchmark(id, c); setNote(''); setTrial({ stat: id, workout: wk.id, unit: wk.unit }); }} />
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View>
          <Text style={type.h2} accessibilityRole="header">What&apos;s next</Text>
          {nextUnlocks(c).map((u, i) => {
            const { title, detail } = unlockText(u);
            return <View key={title} style={[s.unlock, i > 0 && s.line]}><Text style={type.h3}>{title}</Text><Text style={type.muted}>{detail}</Text></View>;
          })}
        </View>

        <View>
          <Row line label="History" detail={`Your days, and everything you have done. Longest streak: ${plural(c.best, 'day')}`} onPress={() => router.push('/history')} />
          <Row line label="System log" detail="What was issued, what was paid and why" onPress={() => router.push('/log')} />
        </View>
      </ScrollView>

      <LiveTest trial={trial} units={today.units} title={trial ? `Measure your ${STAT_NAME[trial.stat]}` : ''} busy={busy} note={note} onClose={() => setTrial(null)} onDone={n => save(trial!.stat, n)} />
      <SysWindow visible={!!result} onBack={() => setResult(null)} title={result ? `${STAT_NAME[result.stat]} measured` : ''} actions={<Btn label="OK" kind="primary" onPress={() => setResult(null)} />}>
        {result && (
          <>
            <Text style={type.body}>{bodyText(result.stat, benchmark(result.stat, c).id, result.n)}.</Text>
            <View style={s.next}><View style={{ flex: 1 }}><Bar kind="stat" from={0} value={result.progress} delay={250} /></View><Num style={s.val} from={result.from} value={result.to} delay={250} /></View>
            <Text style={type.muted}>
              {result.to > result.from ? `It rose from ${result.from} to ${result.to}, and tomorrow's quest follows it.`
                : result.lower ? `It stays at ${result.to}: a test never lowers a stat. Tomorrow's quest is sized from this one.`
                  : `It stays at ${result.to}, ${Math.min(99, Math.round(result.progress * 100))}% of the way to ${result.to + 1}, and tomorrow's quest follows it.`}
              {c.exam?.state === 'open' ? ` Every stat is at ${RANK_BARS[c.exam.rank]} or more: the rank ${c.exam.rank} exam is open.` : ''}
            </Text>
          </>
        )}
      </SysWindow>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  badge: { width: 76, height: 84, alignItems: 'center', justifyContent: 'center' },
  rank: { fontFamily: F.display, fontSize: 44, lineHeight: 48, color: C.ink },
  points: { backgroundColor: C.ink, borderRadius: 3, padding: 14, gap: 2 },
  stat: { paddingVertical: 14, gap: 8 },
  line: { borderTopWidth: 1, borderTopColor: C.line },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  val: { fontFamily: F.display, fontSize: 28, color: C.ink, fontVariant: ['tabular-nums'] },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  measure: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  unlock: { paddingVertical: 12, gap: 2 },
});
