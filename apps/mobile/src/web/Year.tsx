// The days trained, week by week. A day's blue grows with the quests confirmed in it; in words, under the mouse or the arrows.
import { addDays, formatAmount } from '@rankborn/rules';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import type { DayRow } from '../lib/supabase';
import { nameOf, plural, shortDay, weekdayName } from '../lib/words';
import { type Day, daysOf, isCleared } from './days';

const LEFT = 40, TOP = 22, GAP = 3;
const kind = (d: Day) => (d.ahead ? 'ahead' : !d.quests.length ? 'none' : isCleared(d) ? 'q4' : `q${d.done}`);

export function Year({ rows, since, today, best }: { rows: DayRow[]; since: string; today: string; best: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    const fit = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    fit.observe(box.current!);
    return () => fit.disconnect();
  }, []);

  // As many weeks as fit, a year at most, and then as large as they fit.
  const weeks = Math.max(8, Math.min(53, Math.floor((width - LEFT) / 17))), step = Math.min(24, Math.max(17, Math.floor((width - LEFT) / weeks)));
  const days = daysOf(rows, since, today, weeks), shown = days.find(d => d.day === at && !d.ahead);
  const cleared = days.filter(isCleared).length, issued = days.filter(d => d.quests.length && (d.day !== today || isCleared(d))).length;
  const month = (w: number) => days[w * 7]?.day.slice(0, 7);
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), w = Math.floor((e.clientX - r.left - LEFT) / step), d = Math.floor((e.clientY - r.top - TOP) / step);
    setAt(w >= 0 && d >= 0 && d < 7 ? days[w * 7 + d]?.day ?? null : null);
  };
  const move = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const to = addDays(at ?? today, at ? by : 0);
    if (days.some(d => d.day === to && !d.ahead)) setAt(to);
  };

  return (
    <div ref={box} className="year">
      <svg width={LEFT + weeks * step} height={TOP + 7 * step} tabIndex={0} role="group" aria-label="The days trained, week by week. The arrow keys go from day to day."
        onPointerMove={point} onPointerLeave={() => setAt(null)} onKeyDown={move} onBlur={() => setAt(null)}>
        {['Mon', 'Wed', 'Fri'].map((d, i) => <text key={d} x={0} y={TOP + (i * 2 + 0.7) * step}>{d}</text>)}
        {Array.from({ length: weeks - 1 }, (_, w) => (w ? month(w) !== month(w - 1) : month(2) === month(0)) && <text key={w} x={LEFT + w * step} y={12}>{shortDay(days[w * 7].day).slice(0, 3)}</text>)}
        {days.map((d, i) => <rect key={d.day} x={LEFT + Math.floor(i / 7) * step} y={TOP + (i % 7) * step} width={step - GAP} height={step - GAP} rx={2} className={kind(d)} data-at={d === shown || undefined} />)}
      </svg>
      <p className="muted" aria-live="polite">
        {shown
          ? `${weekdayName(shown.day)}, ${shortDay(shown.day)}: ${!shown.quests.length ? 'no quests' : isCleared(shown) ? 'day cleared' : `${shown.done} of ${shown.quests.length} quests`}${shown.quests.filter(q => q.confirmed_at).map(q => `. ${nameOf(q.workout)}, ${formatAmount(q.goal, q.unit)}`).join('')}.`
          : `${plural(cleared, 'day')} cleared of ${issued}. The longest streak: ${plural(best, 'day')}.`}
      </p>
      <ul className="key muted" aria-hidden="true">
        <li><i className="none" />No quests</li><li><i className="q0" />None done</li><li><i className="q2" />Some</li><li><i className="q4" />Cleared</li>
      </ul>
    </div>
  );
}
