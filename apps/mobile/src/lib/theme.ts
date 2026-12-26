// The tokens of docs/design/rankborn.css, as React Native needs them. A new colour or size goes into
// rankborn.css first, then here.
import type { Rank, Stat } from '@rankborn/rules';

export const C = {
  void: '#060b17',
  surface: '#0b1326',
  raise: '#13203c',
  raise2: '#1c2d52',
  edge: '#4f6fae',
  line: 'rgba(237,243,255,0.14)',
  ink: '#edf3ff',
  ink2: '#aabbd9',
  /** The moving figure: the body and its near side, and the side farther away. */
  fig: '#2a57c4', figFar: '#16295a', figFarLine: '#7f95c4',
  t1: '#3f7bff',
  t5: '#ffb02e',
  t6: '#fff1b8',
  /** Text on hot surfaces. */
  ember: '#1c0d05',
};

/** The thermal ramp, cold to hot: today's effort and nothing else. */
export const THERMAL: [number, string][] = [[0, '#3f7bff'], [0.25, '#7a6cff'], [0.5, '#d44fb0'], [0.72, '#ff6a3d'], [0.9, '#ffb02e'], [1, '#fff1b8']];

/** The ramp and the hot face as backgrounds. */
export const RAMP = `linear-gradient(90deg, ${THERMAL.map(([at, c]) => `${c} ${at * 100}%`).join(', ')})`;
export const HOT_STOPS = ['#ffd45e', '#ff9a2e', THERMAL[3][1]];
export const HOT = `linear-gradient(180deg, ${HOT_STOPS.join(', ')})`;

/** Two hex colours, mixed: 0 is the first, 1 the second. */
export const mix = (a: string, b: string, share: number): string =>
  `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - share) + parseInt(b.slice(i, i + 2), 16) * share).toString(16).padStart(2, '0')).join('')}`;
/** The ramp's colour at a share of the day's effort. */
export function heatColour(share: number): string {
  const i = Math.max(1, THERMAL.findIndex(([at]) => at >= Math.min(1, share))), [from, a] = THERMAL[i - 1], [to, b] = THERMAL[i];
  return mix(a, b, Math.max(0, (share - from) / (to - from)));
}

export const F = {
  display: 'ChakraPetch_700Bold',
  body: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semi: 'InstrumentSans_600SemiBold',
};

export const CUT = 14;
export const TARGET = 48;

export const STAT_NAME: Record<Stat, string> = { str: 'Strength', cor: 'Core', agi: 'Agility', sta: 'Stamina', res: 'Resolve' };
export const STATS: Stat[] = ['str', 'cor', 'agi', 'sta', 'res'];
export const RANK_NAME: Record<Rank, string> = { E: 'Newcomer', D: 'Regular', C: 'Contender', B: 'Veteran', A: 'Vanguard', S: 'Apex' };
