// Eight of the app's moving figures as one picture for the README, drawn by the same code: make.sh runs it with Node.
// It writes figures.svg, and figures-still.svg for whoever asks for less motion.
import { writeFileSync } from 'node:fs';
import { BOX, HOW, draw, poseAt } from '../../packages/rules/src/howto.ts';
import { getWorkout } from '../../packages/rules/src/index.ts';

const SHOW = ['run', 'pullups', 'kbswing', 'jacks', 'climbers', 'cycling', 'deadlift', 'chairbox'];
const COLS = 4, W = BOX.w + 40, H = BOX.h + 40, PARTS = ['far', 'body', 'near', 'held'] as const;
// The tokens of docs/design/rankborn.css.
const STYLE = `svg{stroke-linejoin:round;stroke-linecap:round;stroke-width:1.2}
.g1{fill:none;stroke:#3f7bff;stroke-width:11;opacity:.12}.g2{fill:none;stroke:#3f7bff;stroke-width:6;opacity:.22}
.far{fill:#16295a;stroke:#7f95c4}.body,.near{fill:#2a57c4;stroke:#edf3ff}.held{fill:#aabbd9;stroke:#edf3ff}
.box{fill:#1c2d52;stroke:#4f6fae}.dot{fill:none;stroke:#aabbd9;stroke-width:2}.floor{stroke:#4f6fae}
text{fill:#aabbd9;font:500 14px system-ui,-apple-system,"Segoe UI",sans-serif;text-anchor:middle}`;

const cell = (id: string, i: number, still: boolean): string => {
  const f = HOW[id].figure, n = f.poses.length, period = (f.round ? n : 2 * (n - 1)) * (f.pace ?? 0.9);
  const at = still ? [draw(f, f.poses[n - 1])] : Array.from({ length: Math.round(period * 10) + 1 }, (_, k, all = Math.round(period * 10)) => draw(f, poseAt(f, (period * (k % all)) / all)));
  const parts = PARTS.filter(p => at[0][p]);
  const path = (p: (typeof PARTS)[number]) => `<path id="${id}-${p}" d="${at[0][p]}">${still ? '' : `<animate attributeName="d" dur="${period}s" repeatCount="indefinite" values="${at.map(d => d[p]).join(';')}"/>`}</path>`;
  const use = (p: string, kind: string) => `<use href="#${id}-${p}" class="${kind}"/>`;
  return `<g transform="translate(${(i % COLS) * W + 20} ${Math.floor(i / COLS) * H + 14})"><defs>${parts.map(path).join('')}</defs>`
    + (f.boxes ?? []).map(([x, y, w, h]) => `<rect class="box" x="${x}" y="${BOX.floor - y - h}" width="${w}" height="${h}"/>`).join('')
    + `<path class="floor" d="M8 ${BOX.floor + 0.8}H${BOX.w - 8}"/>`
    + ['g1', 'g2'].flatMap(g => (['body', 'near'] as const).filter(p => at[0][p]).map(p => use(p, g))).join('') + parts.map(p => use(p, p)).join('')
    + (f.dots ?? []).map(([x, y, r]) => `<circle class="dot" cx="${x}" cy="${BOX.floor - y}" r="${r}"/>`).join('')
    + `<text x="${BOX.w / 2}" y="${BOX.floor + 22}">${getWorkout(id)!.name}</text></g>`;
};

for (const still of [false, true])
  writeFileSync(new URL(still ? 'figures-still.svg' : 'figures.svg', import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * COLS} ${(H * SHOW.length) / COLS}" role="img" aria-label="${SHOW.map(id => getWorkout(id)!.name).join(', ')}"><style>${STYLE}</style><rect width="100%" height="100%" fill="#0b1326" style="stroke:none"/>${SHOW.map((id, i) => cell(id, i, still)).join('')}</svg>\n`);
