// The days that were trained, month by month, and everything done since the character was made.
import { QUEST_STATS, addDays, formatAmount, weekday } from '@rankborn/rules';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Btn, Head, Icon, IconBtn, SafeAreaView, Text, type } from '../components/ui';
import { useGame } from '../lib/game';
import { type DayRow, type Lifetime, readDays, readLifetime, sayError } from '../lib/supabase';
import { C, F, STAT_NAME } from '../lib/theme';
import { DAY_NAME, fmt, nameOf, plural, shortDay } from '../lib/words';

/** A hair under a seventh: seven rounded ones would not fit in a row. */
const SEVENTH = '14.28%';

const monthOf = (day: string) => day.slice(0, 7);
const shift = (month: string, by: number) => monthOf(addDays(`${month}-15`, by * 30));
const lastDay = (month: string) => addDays(`${shift(month, 1)}-01`, -1);

export default function History() {
  const { today } = useGame();
  const [month, setMonth] = useState(monthOf(today?.day ?? ''));
  const [months, setMonths] = useState<Record<string, DayRow[]>>({});
  const [all, setAll] = useState<Lifetime[] | null>(null);
  const [note, setNote] = useState('');
  const [tries, setTries] = useState(0);
  const have = !!months[month];

  useEffect(() => {
    if (have) return;
    let on = true;
    readDays(`${month}-01`, lastDay(month)).then(rows => { if (on) { setMonths(m => ({ ...m, [month]: rows })); setNote(''); } }, e => { if (on) setNote(sayError(e)); });
    return () => { on = false; };
  }, [month, have, tries]);
  useEffect(() => { readLifetime().then(setAll, e => setNote(sayError(e))); }, [tries]);
  if (!today) return null;

  const c = today.character, rows = months[month] ?? [];
  const first = weekday(`${month}-01`), count = Number(lastDay(month).slice(8));
  const title = new Date(`${month}-15T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const stat = (of: (typeof QUEST_STATS)[number]) => (all ?? []).filter(x => x.stat === of);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <Head title="History" onBack={() => router.dismissTo('/character')} />
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.tiles}>
          <Tile n={c.streak} label="day streak" /><Tile n={c.best} label="longest" /><Tile n={all?.reduce((a, x) => a + x.times, 0)} label="quests done" />
        </View>

        <View style={s.month}>
          <IconBtn name="back" a11y="The month before" disabled={month <= monthOf(c.since)} onPress={() => setMonth(shift(month, -1))} />
          <Text style={type.h2} accessibilityRole="header">{title}</Text>
          <IconBtn name="next" a11y="The month after" disabled={month >= monthOf(today.day)} onPress={() => setMonth(shift(month, 1))} />
        </View>
        <View style={s.grid}>
          {DAY_NAME.map(d => <Text key={d} style={[type.muted, s.dayName]} accessibilityLabel={d}>{d.slice(0, 3)}</Text>)}
          {Array.from({ length: first }, (_, i) => <View key={`b${i}`} style={s.cell} />)}
          {Array.from({ length: count }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`, quests = rows.filter(r => r.day === day);
            const done = quests.filter(q => q.confirmed_at).length, cleared = quests.length > 0 && done === quests.length;
            return (
              <View key={day} style={s.cell} accessible accessibilityLabel={!have ? shortDay(day) : `${shortDay(day)}: ${cleared ? 'day cleared' : quests.length ? `${done} of ${quests.length} quests` : 'no quests'}`}>
                <View style={[s.day, quests.length > 0 && { borderColor: C.edge }, cleared && s.cleared, day === today.day && s.now]}>
                  <Text style={[s.dayN, !quests.length && { color: C.ink2 }]}>{i + 1}</Text>
                  {cleared ? <Icon name="check" size={14} /> : (
                    <View style={s.pips}>{quests.map((q, j) => <View key={j} style={[s.pip, j < done && { backgroundColor: C.ink }]} />)}</View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
        {note
          ? <View style={{ gap: 10, alignItems: 'flex-start' }}><Text style={type.alert}>{note}</Text><Btn label="Try again" small onPress={() => { setNote(''); setTries(tries + 1); }} /></View>
          : <Text style={type.muted}>A check is a day cleared. The marks under a number are its quests, filled when they were confirmed.</Text>}

        <Text style={type.h2} accessibilityRole="header">Everything you have done</Text>
        {all && !all.length && <Text style={type.lead}>Nothing yet. Your first confirmed quest starts this list.</Text>}
        {QUEST_STATS.filter(id => stat(id).length).map(id => (
          <View key={id} style={{ gap: 2 }}>
            <Text style={type.label}>{STAT_NAME[id]}</Text>
            {stat(id).map((x, i) => (
              <View key={x.workout} style={[s.row, i > 0 && s.line]}>
                <View style={{ flex: 1 }}><Text style={type.body}>{nameOf(x.workout)}</Text><Text style={type.muted}>{plural(x.times, 'time')}, last on {shortDay(x.last_day)}</Text></View>
                <Text style={[type.h3, type.num]}>{x.unit === 'reps' ? `${fmt(x.total)} reps` : x.total >= 120 ? `${(x.total / 60).toFixed(1)} hours` : formatAmount(x.total, 'minutes')}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/** A number, or a dash until it is known. */
const Tile = ({ n, label }: { n?: number; label: string }) => (
  <View style={s.tile} accessible accessibilityLabel={`${n ?? 'Unknown'} ${label}`}><Text style={s.tileN}>{n === undefined ? '–' : fmt(n)}</Text><Text style={type.muted}>{label}</Text></View>
);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.surface },
  content: { padding: 20, gap: 18, paddingBottom: 40 },
  tiles: { flexDirection: 'row', borderWidth: 1.5, borderColor: C.edge, borderRadius: 3, paddingVertical: 12 },
  tile: { flex: 1, alignItems: 'center', gap: 2 },
  tileN: { fontFamily: F.display, fontSize: 28, color: C.ink, fontVariant: ['tabular-nums'] },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayName: { width: SEVENTH, textAlign: 'center', paddingBottom: 4 },
  cell: { width: SEVENTH, padding: 2 },
  day: { minHeight: 52, borderRadius: 3, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', gap: 4 },
  cleared: { backgroundColor: C.raise2, borderColor: C.raise2 },
  now: { borderColor: C.ink },
  dayN: { fontFamily: F.semi, fontSize: 15, color: C.ink, fontVariant: ['tabular-nums'] },
  pips: { flexDirection: 'row', gap: 3, height: 14, alignItems: 'center' },
  pip: { width: 6, height: 6, borderRadius: 1, borderWidth: 1, borderColor: C.ink2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderTopColor: C.line },
});
