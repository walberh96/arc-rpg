// The brand, drawn once: the name as one scene (stacked and on one line) and the logo, the hooded R.
// `node docs/design/brand.mjs` writes every copy of them: the SVGs in docs/design/brand/, the drawing the phone
// and the web page use (apps/mobile/src/components/brand.ts) and the Wear OS drawables. Then run make-icons.sh.
//
// A drawing is { box, layers }: its viewBox, and layers of [paint, path], filled with the even-odd rule so a hole
// is a real hole. A paint is a colour or the name of a gradient in PAINT.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const RAMP = ['#3f7bff', '#7a6cff', '#d44fb0', '#ff6a3d', '#ffb02e', '#fff1b8']; // --t1 to --t6 of the design's css
const INK = '#edf3ff', SHADE = '#a9badb', VOID = '#0b1326';

/** Gradients over a layer's own box: from [x, y] to [x, y], then the stops. */
export const PAINT = {
  strike: [[0, 0], [1, 0], [[0, RAMP[0]], [0.2, RAMP[1]], [0.45, RAMP[2]], [0.68, RAMP[3]], [0.88, RAMP[4]], [1, RAMP[5]]]],
  eye: [[0, 0], [1, 0], [[0, RAMP[1]], [0.22, RAMP[2]], [0.46, RAMP[3]], [0.72, RAMP[4]], [1, RAMP[5]]]],
  gate: [[0, 1], [0, 0], [[0, RAMP[4]], [0.5, RAMP[3]], [1, RAMP[2]]]],
  gold: [[0, 1], [0.6, 0], [[0, RAMP[3]], [0.55, RAMP[4]], [1, RAMP[5]]]],
  amber: [[0, 1], [0.6, 0], [[0, '#f04f1f'], [1, '#f7981d']]], // the gold on a light page
};

const T = 28; // a stem
const n = (v) => +v.toFixed(1);
const P = (...p) => 'M' + p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z';
// A letter's own grid: across in units, down from 0 (its top) to 1 (its foot), which may both slope.
const grid = (x0, top, foot) => (a, b) => { const x = x0 + a, t = top(x); return [x, t + (foot(x) - t) * b]; };

/** R: a hooded hunter, one eye lit, a coat behind and a foot forward. */
function R(x, w, top, foot, tail, skin, eye, fold) {
  const q = grid(x, top, foot);
  return [
    [skin, P(q(2, .10), q(18, 0), q(w - 26, 0), q(w, .17), q(w, .42), q(w - 23, .60), q(w + 2, .92), q(w + 12, 1), q(w - 27, 1), q(w - 52, .665), q(T + 5, .665), q(T, 1), q(T * .45, .94), q(-tail, 1), q(-tail * .35, .80), q(0, .60))
      + P(q(T + 1, .235), q(w - 32, .205), q(w - 20, .285), q(w - 20, .37), q(w - 37, .47), q(T + 9, .47))],
    ...(fold ? [
      [SHADE, P(q(w - 26, 0), q(w, .17), q(w, .42), q(w - 23, .60), q(w - 34, .50), q(w - 12, .385), q(w - 12, .21), q(w - 35, .045))],
      [SHADE, P(q(6, .60), q(T * .45, .94), q(-tail, 1), q(-tail * .35 + 4, .82))],
      [SHADE, P(q(T * .8, .62), q(T + 5, .665), q(T, 1), q(T * .62, .96))]] : []),
    [eye, P(q(T + 8, .395), q(w - 23, .275), q(w - 25, .36), q(w - 41, .425))]];
}
/** A: a mountain, its far side in shade, and an arrow up under the peak. */
function A(x, w, top, foot, rise) {
  const q = grid(x, top, foot), c = w / 2, peak = [x + c, top(x + c) - rise];
  return [
    [INK, P(peak, q(w, 1), q(w - T - 5, 1), q(c, .40), q(T + 5, 1), q(0, 1))],
    [SHADE, P(peak, q(w, 1), q(w - T - 5, 1), q(c, .40), q(c - 8, .25), q(c + 5, .12))],
    [RAMP[1], P(q(c, .60), q(c + 23, 1), q(c + 9, 1), q(c, .83), q(c - 9, 1), q(c - 23, 1))]];
}
/** N: a staircase between two pillars. Its five steps join six ranks, E to S. */
function stairs(x, w, top, foot) {
  const q = grid(x, top, foot), steps = [], a = T, b = w - T;
  for (let i = 0; i < 5; i++) { const y = .68 * (i + 1) / 5 - .02; steps.push(q(a + (b - a) * i / 5, y), q(a + (b - a) * (i + 1) / 5, y)); }
  return [[INK, P(q(0, 0), q(T, 0), ...steps, q(b, 0), q(w, 0), q(w, 1), q(b - 4, 1), q(T, .46), q(T, 1), q(0, 1))]];
}
/** K's arms: two rank chevrons against the blade. */
function chevrons(x, top, foot) {
  const q = grid(x, top, foot), v = (o, t) => P(q(o + 34, 0), q(o + 34 + t, 0), q(o + t, .5), q(o + 38 + t, 1), q(o + 38, 1), q(o, .5));
  return [[INK, v(T + 6, 34)], [RAMP[2], v(T + 53, 17)]];
}
/** B: two of the System's windows, one on the other, with a quest's bar in each. */
function B(x, w, top, foot) {
  const q = grid(x, top, foot);
  return [
    [INK, P(q(0, 0), q(w - 20, 0), q(w - 4, .15), q(w - 4, .44), q(w - 14, .49), q(w + 2, .60), q(w + 2, 1), q(16, 1), q(0, .88))
      + P(q(T, .17), q(T, .35), q(w - T - 4, .35), q(w - T - 4, .25), q(w - T - 14, .17)) + P(q(T, .63), q(T, .83), q(w - T + 2, .83), q(w - T + 2, .73), q(w - T - 8, .63))],
    [RAMP[2], P(q(T + 6, .225), q(T + 21, .225), q(T + 21, .295), q(T + 6, .295))],
    [RAMP[3], P(q(T + 6, .695), q(w - T - 4, .695), q(w - T - 4, .765), q(T + 6, .765))]];
}
/** O: the gate, and who comes out of it. */
function O(x, w, top, foot) {
  const q = grid(x, top, foot), h = foot(x) - top(x), v = 21 / h, i = 25, t = 24 / h, b = 1 - 18 / h, c = 22;
  const hole = P(q(i + 12, t), q(w - i - 12, t), q(w - i, t + .11), q(w - i, b), q(i, b), q(i, t + .11));
  return [
    ['gate', hole], [VOID, person(x + w / 2 + 3, foot(x) - 18, h * .58)],
    [INK, P(q(c, 0), q(w - c, 0), q(w, v), q(w, 1 - v), q(w - c + 4, 1), q(c - 4, 1), q(0, 1 - v), q(0, v)) + hole],
    [SHADE, P(q(i + 12, t), q(i, t + .11), q(i, b), q(i + 7, b), q(i + 7, t + .13), q(i + 15, t + .04), q(w - i - 8, t + .035), q(w - i - 12, t))]];
}
/** Somebody in a long coat, 100 tall before scaling, standing on y0. */
const person = (cx, y0, h) => P(...[[-4, 100], [5, 100], [10, 93], [8, 82], [12, 78], [24, 73], [31, 44], [25, 41], [19, 56], [21, 40], [30, 10], [19, 16], [13, 38], [12, 0], [4, 0], [0, 34], [-6, 0], [-15, 0], [-13, 30], [-22, 8], [-32, 14], [-21, 42], [-19, 58], [-25, 43], [-31, 46], [-24, 74], [-12, 79], [-8, 83], [-10, 93]]
  .map(([x, y]) => [cx + x * h / 100, y0 - y * h / 100]));
/** The sword: K's stem and, in the stacked name, the last N's too. */
function sword(x, top, foot, tip, hilt = 1) {
  const c = x + T / 2, y = (v) => top - v * hilt;
  return [
    [INK, P([x, top], [x + T, top], [x + T, foot], [c, tip], [x, foot])], [SHADE, P([c, top], [x + T, top], [x + T, foot], [c, tip])],
    [SHADE, P([c - 6, y(56)], [c + 6, y(56)], [c + 6, y(12)], [c - 6, y(12)])],
    ['gold', P([x - 20, y(18)], [x - 8, y(12)], [x + T + 8, y(12)], [x + T + 20, y(18)], [x + T + 14, top], [x - 14, top])],
    ['gold', P([c, y(76)], [c + 10, y(65)], [c, y(54)], [c - 10, y(65)])]];
}

/** The name as one scene: one strike cuts the two words apart, one sword holds them together. In parts, back to front. */
export function stackedParts() {
  const upper = (x) => 152 - .12 * x, lower = (x) => upper(x) + 20, top = () => 0, foot = () => 284, mid = (x) => upper(x) + 10;
  const S = 374, W = 480, q = grid(S, lower, foot), r = W - S;
  return {
    strike: [['strike', P([-78, mid(-78)], [70, mid(70) - 3.8], [420, mid(420) - 5], [570, mid(570)], [390, mid(390) + 4.6], [50, mid(50) + 2.6])]],
    r1: R(0, 100, top, upper, 26, INK, RAMP[0], true), a: A(113, 132, top, upper, 34), n1: stairs(253, 106, top, upper), k: chevrons(S, top, upper),
    b: B(0, 98, lower, foot), o: O(110, 124, lower, foot), r2: R(247, 106, lower, foot, 4, 'gold', RAMP[5]),
    n2: [[INK, P(q(T - 1, 0), q(T + 4, 0), q(r - T, .54), q(r - T, 0), q(r, 0), q(r, 1), q(r - T, 1), q(T - 1, .46))]],
    sword: sword(S, -16, 292, 328),
  };
}
export const stacked = { box: [-88, -98, 668, 436], layers: Object.values(stackedParts()).flat() };

/** The name on one line, for a header: the sword stands between the two words. */
export const line = (() => {
  const top = () => 0, foot = () => 150, layers = [];
  let x = 0;
  for (const [w, gap, part] of [
    [100, 13, (x) => R(x, 100, top, foot, 16, INK, RAMP[0], true)], [130, 8, (x) => A(x, 130, top, foot, 24)], [104, 15, (x) => stairs(x, 104, top, foot)],
    [132, 16, (x) => [...chevrons(x, top, foot), ...sword(x, -10, 160, 190, .62)]], [96, 14, (x) => B(x, 96, top, foot)], [118, 16, (x) => O(x, 118, top, foot)],
    [102, 18, (x) => R(x, 102, top, foot, 3, 'gold', RAMP[5])],
    [102, 0, (x) => [[INK, P([x, 0], [x + 30, 0], [x + 74, 81], [x + 74, 0], [x + 102, 0], [x + 102, 150], [x + 72, 150], [x + T, 69], [x + T, 150], [x, 150])]]],
  ]) { layers.push(...part(x)); x += w + gap; }
  return { box: [-20, -60, x + 24, 254], layers };
})();

/** The logo: the first R close up. The light of its eye cuts through the hood. */
const HOOD = P([6, 24], [34, 0], [118, 0], [150, 30], [150, 31.3], [30, 52], [42, 96], [100, 96], [122, 84], [150, 68], [150, 84], [118, 116], [152, 178], [168, 200], [112, 200], [78, 132], [42, 132], [38, 200], [18, 190], [-34, 202], [-10, 160], [2, 112]);
const EYE = P([42, 78], [118, 50], [232, 12], [124, 74], [96, 88]);
export const logo = {
  box: [-41, -39, 280, 280],
  layers: [[INK, HOOD], [SHADE, P([118, 0], [150, 30], [150, 31.3], [133, 34.2], [104, 10])], [SHADE, P([150, 68], [150, 84], [118, 116], [104, 100], [133, 77.7])],
    [SHADE, P([12, 118], [18, 190], [-34, 202], [-4, 162])], [SHADE, P([30, 120], [42, 132], [38, 200], [27, 194])], ['eye', EYE]],
};
/** The same drawing in one colour: a notice, a watch face, an icon a theme tints. */
export const plain = (d, c = '#fff') => ({ box: d.box, layers: d === logo ? [[c, HOOD], [c, EYE]] : d.layers.filter(([p]) => p !== VOID).map(([, path]) => [c, path]) });
/** The same drawing for a light page: the ink turns dark. */
export const onLight = (d) => ({ box: d.box, layers: d.layers.map(([p, path]) => [{ [INK]: '#0b1326', [SHADE]: '#4a5f8f', gold: 'amber', [RAMP[5]]: '#0b1326' }[p] ?? p, path]) });

export function svg({ box, layers }, { id = '', attrs = '' } = {}) {
  const used = [...new Set(layers.map(([p]) => p).filter((p) => PAINT[p]))];
  const defs = used.map((p) => { const [[x1, y1], [x2, y2], stops] = PAINT[p]; return `<linearGradient id="${p}${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"${attrs}>${defs && `<defs>${defs}</defs>`}<g fill-rule="evenodd">${layers.map(([p, d]) => `<path fill="${PAINT[p] ? `url(#${p}${id})` : p}" d="${d}"/>`).join('')}</g></svg>\n`;
}

/** The logo as an Android drawable, `share` of a square of `size` wide. Android's gradients take real coordinates. */
function drawable(d, note, size, share) {
  const k = size * share / d.box[2], off = (i) => n(size / 2 - (d.box[i] + d.box[i + 2] / 2) * k), hex = (c) => c.length === 4 ? c : c.toLowerCase();
  const paths = d.layers.map(([p, path]) => {
    if (!PAINT[p]) return `    <path android:fillType="evenOdd" android:fillColor="${hex(p)}" android:pathData="${path}" />`;
    const xy = path.match(/-?[\d.]+/g).map(Number), xs = xy.filter((_, i) => i % 2 === 0), ys = xy.filter((_, i) => i % 2);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)], w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, [[x1, y1], [x2, y2], stops] = PAINT[p];
    return `    <path android:fillType="evenOdd" android:pathData="${path}">\n      <aapt:attr name="android:fillColor">\n        <gradient android:type="linear" android:startX="${n(x0 + w * x1)}" android:startY="${n(y0 + h * y1)}" android:endX="${n(x0 + w * x2)}" android:endY="${n(y0 + h * y2)}">\n${stops.map(([o, c]) => `          <item android:offset="${o}" android:color="${c}" />`).join('\n')}\n        </gradient>\n      </aapt:attr>\n    </path>`;
  });
  const aapt = paths.some((p) => p.includes('aapt:')) ? ' xmlns:aapt="http://schemas.android.com/aapt"' : '';
  return `<?xml version="1.0" encoding="utf-8"?>\n<!-- ${note} Written by docs/design/brand.mjs. -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"${aapt} android:width="${size}dp" android:height="${size}dp" android:viewportWidth="${size}" android:viewportHeight="${size}">\n  <group android:translateX="${off(0)}" android:translateY="${off(1)}" android:scaleX="${+k.toFixed(4)}" android:scaleY="${+k.toFixed(4)}">\n${paths.join('\n')}\n  </group>\n</vector>\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = new URL('../../', import.meta.url), put = (path, text) => writeFileSync(new URL(path, root), text);
  mkdirSync(new URL('docs/design/brand/', root), { recursive: true });
  const files = { 'rankborn': stacked, 'rankborn-line': line, 'logo': logo, 'rankborn-on-light': onLight(stacked), 'rankborn-line-on-light': onLight(line), 'logo-on-light': onLight(logo), 'logo-one-colour': plain(logo) };
  for (const [name, d] of Object.entries(files)) put(`docs/design/brand/${name}.svg`, svg(d));
  const ts = (d) => `{\n  box: '${d.box.join(' ')}', ratio: ${+(d.box[2] / d.box[3]).toFixed(4)},\n  layers: [\n${d.layers.map(([p, path]) => `    ['${p}', '${path}'],`).join('\n')}\n  ],\n}`;
  put('apps/mobile/src/components/brand.ts', `// The brand's drawings, for Brand in ui.tsx. Written by docs/design/brand.mjs: change them there and run it again.\nexport type Drawing = { box: string; ratio: number; layers: [paint: string, path: string][] };\n/** Gradients over a layer's own box: from, to and the stops. */\nexport const PAINT: Record<string, [from: [number, number], to: [number, number], stops: [at: number, colour: string][]]> = ${JSON.stringify(PAINT)};\n/** The name as one scene. */\nexport const STACKED: Drawing = ${ts(stacked)};\n/** The name on one line, for a header. */\nexport const LINE: Drawing = ${ts(line)};\n/** The logo: the hooded R. */\nexport const LOGO: Drawing = ${ts(logo)};\n`);
  const res = 'apps/wear/src/main/res/drawable/';
  put(res + 'ic_mark.xml', drawable(plain(logo), 'The logo in one colour: for a watch face, a notice and the icon a theme tints.', 24, 1));
  put(res + 'ic_launcher_foreground.xml', drawable(logo, 'The logo, as docs/design/make-icons.sh draws it for the phone.', 108, .54));
  put(res + 'ic_launcher_mono.xml', drawable(plain(logo), 'The launcher icon a theme tints.', 108, .54));
  put(res + 'splash_mark.xml', drawable(logo, 'The logo while the app opens.', 48, 1));
}
