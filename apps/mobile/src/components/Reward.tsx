// What a confirmation paid, one moment after another, each larger than the one before: the quest in a System window,
// the day cleared in a hot sheet, the level on the whole screen. docs/concept.md, "Moments".
import { benchmark, bodyAt, inBody, isMeasured, xpToClear } from '@rankborn/rules';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedProps, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Payout } from '../lib/game';
import { feel } from '../lib/feel';
import { C, F, STAT_NAME } from '../lib/theme';
import { bodyText, nameOf, plural } from '../lib/words';
import { Bar, Btn, Foot, grows, Moment, Num, Sheet, SysWindow, Text, type } from './ui';

const pct = (n: number) => `+${Math.round(n * 100)}%`;

export function Reward({ payout, heat, next, onNext, onPoints, onClose }: {
  payout: Payout; heat: number;
  /** The next quest's name, when one is left. */
  next?: string; onNext?: () => void; onPoints: () => void; onClose: () => void;
}) {
  const { paid, before, after, workout } = payout;
  const [at, setAt] = useState(0);
  const stages = ['quest' as const, ...(paid.day ? ['day' as const] : []), ...(paid.levels.length ? ['level' as const] : [])];
  const stage = stages[at], last = at === stages.length - 1;
  const on = () => { feel.done(); setAt(at + 1); };

  const questXp = paid.xp - (paid.day?.xp ?? 0), need = xpToClear(before.level), stat = paid.stat;
  const passes = before.xp + questXp >= need; // this quest alone already fills the bar
  const now = after.stats[stat], bench = benchmark(stat, after).id;

  return (
    <>
      <SysWindow visible={stage === 'quest'} onBack={last ? onClose : on} heat={heat} title={`${nameOf(workout)} confirmed`}
        actions={last ? (
          <>
            {next && <Btn small label={`Next: ${next}`} kind="primary" onPress={onNext} />}
            <Btn small label="Today" kind={next ? 'default' : 'primary'} onPress={onClose} />
          </>
        ) : <Btn label="Continue" kind="primary" onPress={on} />}>
        <Gain label="XP" amount={`+${questXp}`} delay={150}><Bar kind="xp" from={before.xp / need} value={passes ? 1 : (before.xp + questXp) / need} delay={350} /></Gain>
        <Gain label={STAT_NAME[stat]} amount={paid.statGain ? pct(paid.statGain) : 'stays'} delay={300}>
          <Bar kind="stat" from={before.progress[stat]} value={paid.statRose ? 1 : after.progress[stat]} delay={500} />
        </Gain>
        {paid.statRose !== null && (
          <Animated.Text entering={FadeInDown.delay(700)} style={type.body} maxFontSizeMultiplier={grows()}>
            {STAT_NAME[stat]} rose to {now}{isMeasured(after, stat) ? `: about ${bodyText(stat, bench, inBody(stat, bench, bodyAt(after, stat)))}` : ''}.{paid.unlocked.length ? ` Unlocked: ${paid.unlocked.map(nameOf).join(', ')}.` : ''}
          </Animated.Text>
        )}
        {!paid.statGain && <Text style={type.muted}>The quest was cut, so it pays its XP and {STAT_NAME[stat]} waits.</Text>}
      </SysWindow>

      <Sheet visible={stage === 'day'} hot onClose={last ? onClose : on}>
        <Text style={[type.label, { color: C.ember }]}>Day cleared</Text>
        <Animated.View entering={ZoomIn.delay(200).springify().damping(12)} style={s.streak}>
          <Num style={s.streakN} from={(paid.day?.streak ?? 1) - 1} value={paid.day?.streak ?? 0} delay={450} />
          <Text style={[type.h1, { color: C.ember, marginBottom: 12 }]}>day streak</Text>
        </Animated.View>
        {paid.day && (
          <View style={{ gap: 6 }}>
            <Line l="All four quests" r={`+${paid.day.xp} XP`} />
            <Line l={paid.day.resolveRose ? `Resolve rose to ${paid.day.resolveRose}` : 'Resolve'} r={pct(paid.day.resolveGain)} />
            {paid.day.streakMark && <Line l={`${paid.day.streak} days in a row`} r="+5 stat points" />}
          </View>
        )}
        <Foot>
          {last && !!paid.points && <Btn label="Place the points" kind="primary" hot block onPress={onPoints} />}
          <Btn label={last ? 'Done' : 'Continue'} kind={last && paid.points ? 'default' : 'primary'} hot block onPress={last ? onClose : on} />
        </Foot>
      </Sheet>

      <Moment visible={stage === 'level'} onBack={onClose} label="Level" figure={String(paid.levels.at(-1) ?? '')} title={`${plural(paid.points, 'stat point')} to place`}
        actions={<><Btn label="Place them" kind="primary" hot block onPress={onPoints} /><Btn label={next ? `Next: ${next}` : 'Keep going'} hot block onPress={next ? onNext : onClose} /></>}>
        <Text style={[type.body, { color: C.ember }]}>Each one adds XP to its stat&apos;s quest, every day. They sit beside what your body measures, never on top of it.</Text>
      </Moment>
    </>
  );
}

const Arc = Animated.createAnimatedComponent(Path);
const ARC_LENGTH = 103;
/** An open arc, as the day's ring, drawn around the new rank while the hand feels it grow. */
function RankArt({ rank }: { rank: string }) {
  const { width } = useWindowDimensions(), size = Math.min(320, width - 48);
  const drawn = useSharedValue(0);
  const props = useAnimatedProps(() => ({ strokeDashoffset: ARC_LENGTH * (1 - drawn.get()) }));
  useEffect(() => {
    drawn.set(withDelay(250, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) })));
    let n = 0;
    const beat = setInterval(() => { feel.hold(++n); if (n === 8) { clearInterval(beat); feel.done(); } }, 165);
    return () => clearInterval(beat);
  }, [drawn]);
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg style={StyleSheet.absoluteFill} viewBox="16 21 56 56"><Arc animatedProps={props} d="M22 50A22 22 0 1 1 46 71" fill="none" stroke={C.ember} strokeWidth={5} strokeLinecap="round" strokeDasharray={[ARC_LENGTH, ARC_LENGTH]} /></Svg>
      <Animated.Text style={[s.rank, { fontSize: size * 0.56, lineHeight: size * 0.6 }]} allowFontScaling={false} entering={ZoomIn.delay(1050).springify().damping(9).stiffness(130)}>{rank}</Animated.Text>
    </View>
  );
}

/** The largest moment in the app, when an exam is passed. */
export const RankMoment = ({ rank, title, onPoints, onClose }: { rank: string | null; title: string; onPoints: () => void; onClose: () => void }) => (
  <Moment visible={!!rank} onBack={onClose} label="Rank" art={rank && <RankArt rank={rank} />} title={title}
    actions={<><Btn label="Place them" kind="primary" hot block onPress={onPoints} /><Btn label="Keep going" hot block onPress={onClose} /></>}>
    <Text style={[type.body, { color: C.ember }]}>Every task confirmed in one day. The rank is yours, with 5 stat points to place.</Text>
  </Moment>
);

const Gain = ({ label, amount, children, delay }: { label: string; amount: string; children: ReactNode; delay: number }) => (
  <Animated.View entering={FadeInDown.delay(delay).duration(260)} style={{ gap: 6 }}>
    <View style={s.line}><Text style={type.h3}>{label}</Text><Text style={[type.h3, type.num]}>{amount}</Text></View>
    {children}
  </Animated.View>
);
const Line = ({ l, r }: { l: string; r: string }) => (
  <View style={s.line}><Text style={[type.body, { color: C.ember }]}>{l}</Text><Text style={[type.body, type.num, { color: C.ember, fontFamily: F.semi }]}>{r}</Text></View>
);

const s = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rank: { fontFamily: F.display, color: C.ember, top: '7%' }, // the face sits high in its line
  streak: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  streakN: { fontFamily: F.display, fontSize: 96, lineHeight: 100, color: C.ember, fontVariant: ['tabular-nums'] },
});
