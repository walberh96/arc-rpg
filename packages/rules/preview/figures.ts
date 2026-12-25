// Draws the how-to figures as a contact sheet, to look at them without the app:
//   node packages/rules/preview/figures.ts out.svg [id id …]
// Each row is one workout: its name, then its poses. With no ids it draws them all.

import { writeFileSync } from 'node:fs';
import { BOX, draw } from '../src/figure.ts';
import { HOW } from '../src/howto.ts';
import { getWorkout } from '../src/workouts.ts';

const [out, ...ids] = process.argv.slice(2);
if (!out) throw new Error('usage: node packages/rules/preview/figures.ts out.svg [id …]');
const list = ids.length ? ids : Object.keys(HOW);
const COLS = 3, W = BOX.w * 2 + 8, H = BOX.h + 16;

const cell = (id: string, i: number) => {
  const f = HOW[id].figure, poses = f.poses.length > 2 ? [f.poses[0], f.poses[Math.floor(f.poses.length / 2)]] : f.poses;
  const body = poses.map((p, n) => {
    const d = draw(f, p);
    return `<g transform="translate(${n * BOX.w} 14)">
      ${(f.boxes ?? []).map(([x, y, w, h]) => `<rect x="${x}" y="${BOX.floor - y - h}" width="${w}" height="${h}" fill="#1c2d52" stroke="#4f6fae"/>`).join('')}
      <path d="M4 ${BOX.floor}H${BOX.w - 4}" stroke="#4f6fae" stroke-width="1.5"/>
      <g stroke-linejoin="round" stroke-width="1.1">
      <path d="${d.far}" fill="#16295a" stroke="#7f95c4"/>
      <path d="${d.body}" fill="#2a57c4" stroke="#edf3ff"/>
      ${d.band ? `<path d="${d.band}" stroke="#aabbd9" stroke-width="1.6" fill="none"/>` : ''}
      <path d="${d.near}" fill="#2a57c4" stroke="#edf3ff"/>
      <path d="${d.held}" fill="#aabbd9" stroke="#edf3ff"/></g>
      ${(f.dots ?? []).map(([x, y, r]) => `<circle cx="${x}" cy="${BOX.floor - y}" r="${r}" fill="none" stroke="#aabbd9" stroke-width="2"/>`).join('')}</g>`;
  }).join('');
  return `<g transform="translate(${(i % COLS) * W} ${Math.floor(i / COLS) * H})"><text x="4" y="10" font-size="9" font-family="Helvetica" fill="#edf3ff">${id}: ${getWorkout(id)?.name}</text>${body}</g>`;
};
const w = COLS * W, h = Math.ceil(list.length / COLS) * H;
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 1.6}" height="${h * 1.6}"><rect width="${w}" height="${h}" fill="#0b1326"/>${list.map(cell).join('')}</svg>`);
