// The figure that shows how a workout is done: the body of the scan, side-on or facing, moving between
// poses. A pose says where the hip, the hands and the feet are; the elbows and the knees follow. Pure
// geometry in and SVG paths out, so the phone can draw it on its UI thread ('worklet').

export type Point = [number, number];

/** A place in the drawing's box, 160 wide and 110 high: x to the right, y up from the floor at 0. */
export type Pose = {
  hip: Point;
  /** Where the back points, from the hip: 0 is straight up, 90 is to the right (forward), -90 to the left. */
  back: number;
  /** Where the head points, in the same angles. The back's when left out. */
  head?: number;
  /** The two hands: side-on, the near one and the far one; facing, the one drawn on the left and the one on the right. One point is both. */
  hands: Point | [Point, Point];
  /** The two ankles, the same way. */
  feet: Point | [Point, Point];
  /** Where the toes point from each ankle: 90 is flat, to the right; 0 is up; 180 is down (on the toes). 90 when left out. */
  toes?: number | [number, number];
};

export type Figure = {
  /** Facing the reader; side-on, looking to the right, when left out. */
  facing?: true;
  /** Two or more. It goes from the first to the last and back, and rests a little at each end; one pose is a hold, and it breathes. */
  poses: Pose[];
  /** It goes round (last to first) instead of back: running, cycling. */
  round?: true;
  /** Seconds from one pose to the next. 0.9 when left out. */
  pace?: number;
  /** Which way the elbows and the knees bend, side-on: 1 is backward for an elbow and forward for a knee, as standing up; -1 the other way. */
  elbow?: 1 | -1;
  knee?: 1 | -1;
  /** What stands in the drawing: boxes [x, y, width, height] for a chair, a step, a wall; dots [x, y, radius] for a bar seen from its end or a wheel. */
  boxes?: [number, number, number, number][];
  dots?: [number, number, number][];
  /** What the hands hold. */
  holds?: 'dumbbells' | 'barbell' | 'kettlebell';
  /** A band or a rope: from this point, or from the feet, to each hand; or between the hands. */
  band?: Point | 'feet' | 'hands';
};

export const BOX = { w: 160, h: 122, floor: 114 };
const LEN = { torso: 31, neck: 11, arm: 16, forearm: 17, thigh: 24, shin: 24, foot: 8 };

const pair = <T>(v: T | [T, T], isOne: (x: unknown) => boolean): [T, T] => {
  'worklet';
  return isOne(v) ? [v as T, v as T] : (v as [T, T]);
};
const isPoint = (v: unknown): boolean => { 'worklet'; return typeof (v as Point)[0] === 'number'; };
const isNumber = (v: unknown): boolean => { 'worklet'; return typeof v === 'number'; };
const step = (from: Point, angle: number, length: number): Point => {
  'worklet';
  const a = (angle * Math.PI) / 180;
  return [from[0] + Math.sin(a) * length, from[1] + Math.cos(a) * length];
};

/** The joint between two bones that go from a to b: it bends to the side asked for, and a point out of reach is pulled in. */
function joint(a: Point, b: Point, first: number, second: number, side: number): { mid: Point; end: Point } {
  'worklet';
  const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 0.001;
  const d = Math.min(far, first + second - 0.01), ux = dx / far, uy = dy / far;
  const along = (first * first - second * second + d * d) / (2 * d), up = Math.sqrt(Math.max(0, first * first - along * along));
  return { mid: [a[0] + ux * along - uy * up * side, a[1] + uy * along + ux * up * side], end: [a[0] + ux * d, a[1] + uy * d] };
}

const at = (p: Point): string => { 'worklet'; return `${p[0].toFixed(1)} ${(BOX.floor - p[1]).toFixed(1)}`; };

/** A plate of the body between two joints, wider at one end, a little short of both so the plates do not touch. Every
 *  piece winds the same way, or two that overlap in one path would cut a hole in each other. */
function plate(a: Point, b: Point, wa: number, wb: number, gap = 0.7): string {
  'worklet';
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.001, ux = dx / d, uy = dy / d;
  const s: Point = [a[0] + ux * gap, a[1] + uy * gap], e: Point = [b[0] - ux * gap, b[1] - uy * gap];
  const side = (p: Point, w: number): Point => [p[0] + uy * w, p[1] - ux * w];
  return `M${at(side(s, wa))}L${at(side(e, wb))}L${at(side(e, -wb))}L${at(side(s, -wa))}Z`;
}

/** Points given on the axes of a direction (along it, and to its right) as a closed path. */
function shape(from: Point, angle: number, points: [number, number][]): string {
  'worklet';
  const a = (angle * Math.PI) / 180, sin = Math.sin(a), cos = Math.cos(a);
  return `M${points.map(([along, right]) => at([from[0] + sin * along + cos * right, from[1] + cos * along - sin * right])).join('L')}Z`;
}
// The head of the scan, spikes and all: side-on, looking right; and facing.
const HEAD_SIDE: [number, number][] = [[-1, -1.5], [0, 3], [3, 5.2], [6, 5.6], [9, 5], [10.5, 5.8], [12.5, 4.4], [14.6, 1.6], [12.6, 0], [15, -3.6], [11.6, -3.6], [12, -7.4], [8.4, -5.6], [6.6, -8], [4.6, -5], [1.6, -4.4]];
const HEAD_FACING: [number, number][] = [[-1.4, 0], [1.4, 3.6], [6, 5], [8.4, 6.8], [9.6, 5], [13.6, 6.2], [12.4, 2.8], [15.8, 1.4], [13, -0.6], [15, -4], [11.6, -4], [11.6, -7.4], [8.4, -5.2], [6, -5], [1.4, -3.6]];

/** What is drawn, back to front: the far limbs, the body and the head, the near limbs, what is held, and a band. */
export type Drawn = { far: string; body: string; near: string; held: string; band: string };

/** A pose as paths. */
export function draw(f: Figure, p: Pose): Drawn {
  'worklet';
  const facing = !!f.facing;
  const hands = pair<Point>(p.hands, isPoint), feet = pair<Point>(p.feet, isPoint), toes = pair<number>(p.toes ?? 90, isNumber);
  const chest = step(p.hip, p.back, LEN.torso), waist = step(p.hip, p.back, LEN.torso * 0.42), headAt = p.head ?? p.back;
  const elbow = f.elbow ?? 1, knee = f.knee ?? 1;
  const limb = (i: 0 | 1): { path: string; hand: Point; foot: Point } => {
    // Facing, the left and the right limbs start apart and bend away from each other.
    const out = i === 0 ? -1 : 1;
    const shoulder = facing ? step(step(p.hip, p.back, LEN.torso - 2), p.back + 90 * out, 10.5) : step(p.hip, p.back, LEN.torso - 2.5);
    const socket = facing ? step(p.hip, p.back + 90 * out, 5.5) : p.hip;
    const arm = joint(shoulder, hands[i], LEN.arm, LEN.forearm, facing ? out * elbow : -elbow);
    const leg = joint(socket, feet[i], LEN.thigh, LEN.shin, facing ? out * knee : knee);
    const foot = facing && toes[i] === 90 ? shape(leg.end, 0, [[-3.4, -3.4], [-3.4, 3.4], [1, 2], [1, -2]]) : plate(leg.end, step(leg.end, toes[i], LEN.foot), 2.6, 1.8, -1.2);
    return {
      path: plate(shoulder, arm.mid, 3.6, 2.8) + plate(arm.mid, arm.end, 2.9, 1.9) + shape(arm.end, 0, [[-2, -2], [-2, 2], [2, 2], [2, -2]])
        + plate(socket, leg.mid, 5.2, 3.6) + plate(leg.mid, leg.end, 3.8, 2.2) + foot,
      hand: arm.end, foot: leg.end,
    };
  };
  const a = limb(0), b = limb(1);
  const body = facing
    ? shape(p.hip, p.back, [[-3, -7.4], [-3, 7.4], [6, 8.4], [6, -8.4]]) + shape(waist, p.back, [[-6, -7.6], [-6, 7.6], [3, 7.4], [3, -7.4]])
      + shape(waist, p.back, [[4.4, -7.8], [4.4, 7.8], [11, 11], [17, 11.4], [18.6, 4], [18.6, -4], [17, -11.4], [11, -11]])
    : shape(p.hip, p.back, [[-3.4, -4.4], [-3.4, 4], [5.6, 4.6], [5.6, -5]]) + shape(waist, p.back, [[-6.2, -4.8], [-6.2, 4.4], [2, 4.6], [2, -4.2]])
      + shape(waist, p.back, [[3.4, -4.4], [3.4, 4.8], [11, 7], [16.4, 5], [17.8, 0], [15.6, -5.4], [9, -6]]);
  const chin = step(chest, headAt, LEN.neck - 7);
  const head = plate(step(chest, p.back, -3), step(chin, headAt, 2.5), 2.8, 2.2, 0) + shape(chin, headAt, facing ? HEAD_FACING : HEAD_SIDE);

  const held = (h: Point): string => {
    if (f.holds === 'dumbbells') return facing ? shape(h, 90, [[-6, -2.6], [-6, 2.6], [-3, 2.6], [-3, 1], [3, 1], [3, 2.6], [6, 2.6], [6, -2.6], [3, -2.6], [3, -1], [-3, -1], [-3, -2.6]]) : shape(h, 0, [[-3.4, -3.4], [-3.4, 3.4], [3.4, 3.4], [3.4, -3.4]]);
    if (f.holds === 'kettlebell') return shape([h[0], h[1] - 5], 0, [[4.6, -2], [4.6, 2], [1.6, 3], [-1, 4.8], [-4.6, 3], [-4.6, -3], [-1, -4.8], [1.6, -3]]);
    return '';
  };
  let things = held(a.hand) + (f.holds === 'kettlebell' ? '' : held(b.hand));
  if (f.holds === 'barbell') {
    // Side-on, the plate at the end of the bar; facing, the bar across both hands.
    const mid: Point = [(a.hand[0] + b.hand[0]) / 2, (a.hand[1] + b.hand[1]) / 2];
    things = facing
      ? shape(mid, 90, [[-40, -1], [-40, 1], [40, 1], [40, -1]]) + shape(mid, 90, [[-40, -9], [-40, 9], [-35, 9], [-35, -9]]) + shape(mid, 90, [[35, -9], [35, 9], [40, 9], [40, -9]])
      : shape(a.hand, 0, [[-10, -4], [-10, 4], [-4, 10], [4, 10], [10, 4], [10, -4], [4, -10], [-4, -10]]);
  }
  const from = f.band === 'feet' ? null : f.band === 'hands' ? a.hand : f.band;
  const band = !f.band ? '' : f.band === 'hands' ? `M${at(a.hand)}L${at(b.hand)}` : `M${at(from ?? a.foot)}L${at(a.hand)}M${at(from ?? b.foot)}L${at(b.hand)}`;
  return facing ? { far: '', body: a.path + b.path + body + head, near: '', held: things, band } : { far: b.path, body: body + head, near: a.path, held: things, band };
}

const mix = (a: number, b: number, k: number): number => { 'worklet'; return a + (b - a) * k; };
const mixPoint = (a: Point, b: Point, k: number): Point => { 'worklet'; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };

/** The figure at a moment, in seconds from its start. It loops for as long as it is asked. */
export function poseAt(f: Figure, seconds: number): Pose {
  'worklet';
  const n = f.poses.length, pace = f.pace ?? 0.9;
  if (n === 1) {
    // A hold: only the breath moves.
    const p = f.poses[0], breath = Math.sin((seconds * 2 * Math.PI) / 3.6) * 0.6;
    return { ...p, back: p.back + breath, hip: [p.hip[0], p.hip[1] + breath * 0.4] };
  }
  // Round: 0, 1, 2, 0… There and back: 0, 1, 2, 1, 0…, each end held for a fifth of a step.
  const steps = f.round ? n : 2 * (n - 1), t = (seconds / pace) % steps, i = Math.floor(t);
  const from = i < n ? i : steps - i, to = f.round ? (i + 1) % n : i + 1 < n ? i + 1 : steps - i - 1;
  const raw = f.round ? t - i : Math.min(1, Math.max(0, (t - i - 0.1) / 0.8));
  const k = f.round && n > 2 ? raw : raw * raw * (3 - 2 * raw), a = f.poses[from], b = f.poses[to];
  const ha = pair<Point>(a.hands, isPoint), hb = pair<Point>(b.hands, isPoint), fa = pair<Point>(a.feet, isPoint), fb = pair<Point>(b.feet, isPoint);
  const ta = pair<number>(a.toes ?? 90, isNumber), tb = pair<number>(b.toes ?? 90, isNumber);
  return {
    hip: mixPoint(a.hip, b.hip, k), back: mix(a.back, b.back, k), head: mix(a.head ?? a.back, b.head ?? b.back, k),
    hands: [mixPoint(ha[0], hb[0], k), mixPoint(ha[1], hb[1], k)], feet: [mixPoint(fa[0], fb[0], k), mixPoint(fa[1], fb[1], k)],
    toes: [mix(ta[0], tb[0], k), mix(ta[1], tb[1], k)],
  };
}
