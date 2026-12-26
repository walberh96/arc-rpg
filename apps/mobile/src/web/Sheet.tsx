// The character on a wide screen: the sheet, today, the year, everything done and the System log. Nothing here changes it.
import { QUEST_STATS, formatAmount, nextUnlocks, xpToClear } from '@rankborn/rules';
import { type CSSProperties, useEffect, useState } from 'react';
import { LINE } from '../components/brand';
import { Scan } from '../components/Scan';
import { Brand } from '../components/ui';
import { WeightCard } from '../components/Weight';
import { localDay } from '../lib/day';
import { type Lifetime, type LogEvent, readEvents, sayError, supabase, type Today } from '../lib/supabase';
import { RANK_NAME, STATS, STAT_NAME } from '../lib/theme';
import { aboutQuest, clock, eventText, fmt, meaning, nameOf, plural, shortDay, unlockText, weekdayName } from '../lib/words';
import { type SheetData, useSheet } from './useSheet';
import { Year } from './Year';

const signOut = () => { supabase.auth.signOut({ scope: 'local' }); };
const Bar = ({ share, kind = '' }: { share: number; kind?: '' | 'xp' | 'stat slim' }) => (
  <span className={`bar ${kind}`} style={{ '--w': `${Math.round(Math.min(1, share) * 100)}%` } as CSSProperties}><i /></span>
);

export function Sheet({ userId, email }: { userId: string; email: string }) {
  const { sheet, state, note, load } = useSheet(userId);
  return (
    <div className="web">
      <header>
        <div className="name"><Brand art={LINE} height={56} /></div>
        <span className="muted who-is">{email}</span>
        <button className="btn quiet" onClick={signOut}>Sign out</button>
      </header>
      {sheet && state === 'failed' && <p className="alert" role="status">This may be out of date. {note} <button className="btn quiet" onClick={load}>Try again</button></p>}
      {sheet ? <Page {...sheet} /> : (
        <main className="empty">
          {state === 'loading' ? <p className="lead" role="status">Opening your character…</p>
            : state === 'none' ? <><h1>No character yet</h1><p className="lead">This email has none. Make it on your phone, and it shows here.</p></>
              : <><h1>The System can&apos;t be reached</h1><p className="lead">{note}</p><button className="btn primary" onClick={load}>Try again</button></>}
        </main>
      )}
      <footer className="muted">You count and confirm on your phone; this page only shows. The workouts are general, not medical advice.</footer>
    </div>
  );
}

function Page({ today, issued, year, lifetime }: SheetData) {
  const c = today.character, need = xpToClear(c.level);
  return (
    <main>
      <section className="top">
        <div className="who">
          <p className="level"><span className="label">Level</span> <b className="num">{c.level}</b></p>
          <h1>{today.name}</h1>
          <p><span className="chip">Rank {c.rank}</span> {RANK_NAME[c.rank]}</p>
          <div className="xp"><Bar share={c.xp / need} kind="xp" /><p className="ends muted num"><span>{fmt(c.xp)} / {fmt(need)} XP</span><span>{fmt(need - c.xp)} to level {c.level + 1}</span></p></div>
          <dl className="tiles num">
            <div><dt>day streak</dt><dd>{c.streak}</dd></div>
            <div><dt>longest</dt><dd>{c.best}</dd></div>
            <div><dt>quests done</dt><dd>{fmt(lifetime.reduce((a, x) => a + x.times, 0))}</dd></div>
          </dl>
          {c.points > 0 && <p className="note">{plural(c.points, 'stat point')} to place, on your phone.</p>}
        </div>
        <div className="body"><Scan c={c} most={1.3} /></div>
        <Day today={today} issued={issued} />
      </section>

      <section className="stats" aria-label="Stats">
        {STATS.map(id => (
          <div key={id} className="stat">
            <span><h2 className="s-name">{STAT_NAME[id]}</h2><span className="s-means">{meaning(c, id)}</span></span>
            <span className="s-val num">{c.stats[id]}{c.placed[id] ? <small>+{c.placed[id]}</small> : null}</span>
            <span className="s-next num"><Bar share={c.progress[id]} kind="stat slim" />{Math.min(99, Math.round(c.progress[id] * 100))}% to {c.stats[id] + 1}</span>
          </div>
        ))}
      </section>

      <section><h2>The days you trained</h2><Year rows={year} since={c.since} today={today.day} best={c.best} /></section>

      <div className="three">
        <section>
          <h2>What&apos;s next</h2>
          <ul className="lines">{nextUnlocks(c).map(unlockText).map(u => <li key={u.title}><b>{u.title}</b><span className="muted">{u.detail}</span></li>)}</ul>
          <WeightCard today={today} />
        </section>
        <Done lifetime={lifetime} />
        <Log today={today} />
      </div>
    </main>
  );
}

function Day({ today, issued }: { today: Today; issued: boolean }) {
  const { quests, character: c } = today, done = quests.filter(q => q.confirmed).length;
  return (
    <section className="day" aria-label="Today">
      <p className="ends"><span className="h2">Today&apos;s quest</span><span className="muted">{weekdayName(today.day)}, {shortDay(today.day)}</span></p>
      {!quests.length ? <p className="lead">{c.resting ? `Full rest since ${shortDay(c.resting)}. No quests, and the streak holds.` : 'Rest day. No quest today, and the streak holds.'}</p> : quests.map(q => {
        const share = q.confirmed ? 1 : q.progress / q.goal;
        return (
          <div key={q.id} className={`quest ${q.confirmed ? 'is-done' : ''}`}>
            <span><span className="q-name">{nameOf(q.workout)}</span><span className="q-sub">{aboutQuest(q)}</span></span>
            <span className="q-state num">{q.confirmed ? 'Done' : `${q.unit === 'reps' ? fmt(q.progress) : clock(q.progress)} / ${q.unit === 'reps' ? fmt(q.goal) : formatAmount(q.goal, q.unit)}`}</span>
            <Bar share={share} />
          </div>
        );
      })}
      {quests.length > 0 && <p className="muted" role="status">{!issued ? 'They are issued when you open the app on your phone.' : done === quests.length ? 'All four confirmed. Day cleared.' : `${done} of ${quests.length} confirmed.`}</p>}
    </section>
  );
}

const Done = ({ lifetime }: { lifetime: Lifetime[] }) => (
  <section>
    <h2>Everything you have done</h2>
    {!lifetime.length ? <p className="lead">Nothing yet. The first confirmed quest starts this list.</p> : (
      <table>
        <thead><tr><th scope="col">Workout</th><th scope="col">Times</th><th scope="col">In all</th></tr></thead>
        {QUEST_STATS.filter(stat => lifetime.some(x => x.stat === stat)).map(stat => (
          <tbody key={stat}>
            <tr><th scope="rowgroup" colSpan={3} className="label">{STAT_NAME[stat]}</th></tr>
            {lifetime.filter(x => x.stat === stat).map(x => (
              <tr key={x.workout}>
                <th scope="row">{nameOf(x.workout)}</th><td className="num">{x.times}</td>
                <td className="num">{x.unit === 'reps' ? `${fmt(x.total)} reps` : x.total >= 120 ? `${(x.total / 60).toFixed(1)} hours` : formatAmount(x.total, 'minutes')}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    )}
  </section>
);

const PAGE = 24;
function Log({ today }: { today: Today }) {
  const [events, setEvents] = useState<LogEvent[]>([]);
  const [more, setMore] = useState(false);
  const [note, setNote] = useState('');
  const fetchFrom = (have: LogEvent[]) => {
    setNote('');
    readEvents({ before: have.at(-1)?.id, limit: PAGE }).then(next => { setEvents([...have, ...next]); setMore(next.length === PAGE); }, e => { setNote(sayError(e)); setMore(true); });
  };
  useEffect(() => { fetchFrom([]); }, [today]); // what changed the character is a line of it
  const lines = events.flatMap(e => { const text = eventText(e, today.units); return text ? [{ ...text, id: e.id, at: new Date(e.at) }] : []; });
  return (
    <section>
      <h2>System log</h2>
      <ol className="lines">
        {lines.map(x => (
          <li key={x.id}>
            <b>{x.title}</b>{x.detail && <span className="muted">{x.detail}</span>}
            <time className="muted num" dateTime={x.at.toISOString()}>{shortDay(localDay(x.at))}, {x.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</time>
          </li>
        ))}
      </ol>
      {note && <p className="alert" role="status">{note}</p>}
      {more && <button className="btn" onClick={() => fetchFrom(events)}>Older</button>}
    </section>
  );
}
