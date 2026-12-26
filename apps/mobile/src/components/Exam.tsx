// The rank exam on Today: a card when it opens, the day itself, the wait after a miss, the rank when it passes.
import { type ExamTask, EXAM_RETRY_DAYS, RANK_BARS, dayNumber, examTasks } from '@rankborn/rules';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { feel } from '../lib/feel';
import { useGame } from '../lib/game';
import { sayError, type Today } from '../lib/supabase';
import { C, F, RANK_NAME, STAT_NAME } from '../lib/theme';
import { resultText, taskText } from '../lib/words';
import { LiveTest } from './LiveTest';
import { RankMoment } from './Reward';
import { Btn, Chip, Foot, Icon, Panel, Said, Sheet, Text, type } from './ui';

export function Exam({ today }: { today: Today }) {
  const { act } = useGame();
  const [asking, setAsking] = useState(false);
  const [taking, setTaking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [ranked, setRanked] = useState<string | null>(null);
  const c = today.character, exam = c.resting ? null : c.exam;

  const run = async (body: { action: string } & Record<string, unknown>) => {
    setBusy(true); setNote('');
    try {
      const next = await act(body);
      setAsking(false); setTaking(null);
      if (next.character.rank !== c.rank) { feel.done(); setRanked(next.character.rank); }
    } catch (e) { feel.stop(); setNote(sayError(e)); }
    finally { setBusy(false); }
  };

  const task = taking === null ? null : exam?.tasks[taking] ?? null;
  return (
    <>
      {exam?.state === 'open' && (
        <Pressable onPress={() => { setNote(''); setAsking(true); }} accessibilityRole="button" accessibilityLabel={`Rank ${exam.rank} exam. Your stats clear the bar.`}>
          <Panel style={s.card} border={C.ink} fill={C.void}>
            <Letter rank={exam.rank} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={type.h3}>Rank {exam.rank} exam</Text>
              <Text style={type.muted}>Your stats clear the bar. Every task in one day.</Text>
            </View>
            <Icon name="next" size={20} />
          </Panel>
        </Pressable>
      )}

      {exam?.state === 'wait' && (
        <Panel style={s.card} border={C.line} fill="transparent">
          <Letter rank={exam.rank} dim />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={type.h3}>{again(exam.day!, today.day)}</Text>
            <Text style={type.muted}>
              {exam.miss
                ? `Work on ${STAT_NAME[exam.miss.stat]}. The exam asked for ${taskText(exam.miss as Pick<ExamTask, 'stat' | 'workout' | 'unit' | 'target'>, today.units)} and you managed ${resultText(exam.miss.got, exam.miss.unit, today.units)}.`
                : 'The day ended before every task was confirmed.'}
            </Text>
          </View>
        </Panel>
      )}

      {exam?.state === 'on' && (
        <View style={{ gap: 10 }}>
          {exam.tasks.map((t, i) => (
            <Panel key={i} style={s.task} border={t.done ? C.line : C.edge} fill={t.done ? 'transparent' : C.raise}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.h3, t.done && { color: C.ink2 }]}>{taskText(t, today.units)}</Text>
                <Text style={type.muted}>{STAT_NAME[t.stat]}</Text>
              </View>
              {t.done
                ? <View style={s.done}><Icon name="check" size={20} /><Text style={type.h3}>Done</Text></View>
                : <Btn label="Take it" a11y={`Take it: ${taskText(t, today.units)}`} kind="primary" small disabled={busy} onPress={() => { setNote(''); setTaking(i); }} />}
            </Panel>
          ))}
          <Text style={type.muted}>Fall short on a task and you record what you managed. The exam ends, and you can try again in {EXAM_RETRY_DAYS} days.</Text>
        </View>
      )}

      <Sheet visible={asking && exam?.state === 'open'} onClose={() => setAsking(false)}>
        {exam && (
          <>
            <Text style={type.h2} accessibilityRole="header">Take the rank {exam.rank} exam today?</Text>
            <Text style={type.body}>All of these before midnight, in any order. It is the rank {exam.rank} bar: {RANK_BARS[exam.rank]} on every stat.</Text>
            {examTasks(c, exam.rank, today.weightKg).map(t => (
              <View key={`${t.stat} ${t.workout}`} style={s.line}><Text style={[type.body, { flex: 1 }]}>{taskText(t, today.units)}</Text><Text style={type.muted}>{STAT_NAME[t.stat]}</Text></View>
            ))}
            <Text style={type.muted}>Your daily quests pay as usual. Fall short on one task and you can try again in {EXAM_RETRY_DAYS} days.</Text>
            <Foot>
              {note ? <Said style={type.alert}>{note}</Said> : null}
              <Btn label="Start the exam" kind="primary" block disabled={busy} onPress={() => run({ action: 'exam-start' })} />
              <Btn kind="quiet" label="Not today" onPress={() => setAsking(false)} />
            </Foot>
          </>
        )}
      </Sheet>
      <LiveTest trial={task} units={today.units} title={`Rank ${exam?.rank} exam`} busy={busy} note={note} onClose={() => setTaking(null)}
        onDone={n => run({ action: 'exam-task', index: taking, got: n })}
        footer={n => task && <Text style={[type.lead, { textAlign: 'center' }]}>{n >= task.target ? 'That is the bar. The task is done.' : `Short of ${resultText(task.target, task.unit, today.units)}. Saving it ends the exam.`}</Text>} />
      <RankMoment rank={ranked} title={ranked ? RANK_NAME[ranked as keyof typeof RANK_NAME] : ''} onClose={() => setRanked(null)} onPoints={() => { setRanked(null); router.navigate('/character'); }} />
    </>
  );
}

const again = (failed: string, day: string): string => {
  const left = Math.max(1, EXAM_RETRY_DAYS - (dayNumber(day) - dayNumber(failed)));
  return `Try again ${left === 1 ? 'tomorrow' : `in ${left} days`}`;
};
const Letter = ({ rank, dim }: { rank: string; dim?: boolean }) => (
  <View style={[s.letter, dim && { backgroundColor: C.raise2 }]}><Text style={[s.letterText, dim && { color: C.ink }]}>{rank}</Text></View>
);

/** On exam day the rank takes the level's place at the head of Today. */
export const ExamHero = ({ today }: { today: Today }) => {
  const exam = today.character.exam!;
  return (
    <View style={s.hero}>
      <View style={s.lv}><Text style={[type.label, { paddingBottom: 13 }]}>Exam day</Text><Text style={s.big}>{exam.rank}</Text></View>
      <View style={s.who}>
        <Text style={type.h2}>Rank {exam.rank} exam</Text>
        <Chip label={`${exam.tasks.filter(t => t.done).length} of ${exam.tasks.length} confirmed`} />
        <Text style={type.muted}>Ends at midnight</Text>
      </View>
    </View>
  );
};

export const hero = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  lv: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  big: { fontFamily: F.display, fontSize: 96, lineHeight: 100, color: C.ink, fontVariant: ['tabular-nums'] },
  who: { flexShrink: 1, alignItems: 'flex-end', gap: 6, paddingBottom: 10 },
});
const s = StyleSheet.create({
  ...hero,
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  letter: { width: 56, height: 56, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  letterText: { fontFamily: F.display, fontSize: 34, color: C.void },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 80 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
});
