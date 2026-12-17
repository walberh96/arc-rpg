// The character sheet: the rank, the body scan, and each stat with what it means in the body.
import { fromScale } from '@arc-rpg/rules';
import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Scan, shown } from '../components/Scan';
import { Bar, Panel, Tabs, type } from '../components/ui';
import { useGame } from '../lib/game';
import { BODY, C, F, RANK_NAME, STATS, STAT_NAME } from '../lib/theme';

export default function CharacterScreen() {
  const { today } = useGame();
  if (!today) return <Redirect href="/" />;
  const c = today.character;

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
            <Text style={[type.muted, { color: C.void }]}>Placing them comes in a later update. They are kept.</Text>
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
                </View>
                <View style={s.next}>
                  <View style={{ flex: 1 }}><Bar value={c.progress[id]} kind="stat" slim /></View>
                  <Text style={[type.muted, type.num]}>{Math.round(c.progress[id] * 100)}% to {c.stats[id] + 1}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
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
});
