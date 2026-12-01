import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Trash2 } from 'lucide-react';
import { db, getSettings, updateSettings } from '../lib/db';
import { addMonths, dateKey, longDate, parseKey } from '../lib/dates';
import { go } from '../lib/router';
import { Empty, TopBar, toast } from '../components/ui';
import { DEFAULT_SETTINGS } from '../lib/types';
import { addRemoved, allLogs, deleteRemoved, restartProgram, saveLetter, updateProgram } from './data';
import { PROGRAM, pillarsForWeek, streaks, type Program } from './model';
import { useProgram, WhyBlock } from './shared';
import { PermanentPicker } from './Task';

export function MeasureCompare({ p }: { p: Program }) {
  const cols: [keyof Program['measures'], string][] = [['start', 'Dag 0'], ['v4', 'Vecka 4'], ['v8', 'Vecka 8']];
  const shown = cols.filter(([k]) => p.measures[k]);
  if (!shown.length) return <p className="muted">Ingen mätning än.</p>;
  return (
    <div className="card" style={{ padding: 14, overflowX: 'auto' }}>
      <table className="report-table">
        <thead><tr><th scope="col" />{shown.map(([k, l]) => <th key={k} scope="col">{l}</th>)}</tr></thead>
        <tbody>
          {PROGRAM.matning.map((m) => (
            <tr key={m.id}>
              <th scope="row">{m.namn}{m.omvand ? ' ↓' : ''}</th>
              {shown.map(([k]) => <td key={k}>{p.measures[k]?.[m.id] ?? '–'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {PROGRAM.matning.some((m) => m.omvand) && <p className="muted small" style={{ margin: '8px 0 0' }}>↓ Lägre är bättre.</p>}
    </div>
  );
}

export function ProgressPage() {
  const p = useProgram();
  const logs = useLiveQuery(async () => (p ? allLogs(p.id) : []), [p?.id]);
  const [item, setItem] = useState('');
  if (p === null || !logs) return null;
  if (!p) return <div className="page"><TopBar fallback="/omstallning" /><Empty text="Ingen omställning än." /></div>;

  const st = streaks(logs, p);
  const totals = { meditation: 0, rorelse: 0, tystnad: 0 };
  for (const l of logs) for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += l.pillars[k]?.min ?? (l.pillars[k]?.s === 'ja' ? pillarsForWeek(l.week, p).find((x) => x.id === k)?.min ?? 0 : 0);
  const sorted = [...logs].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-56);

  return (
    <div className="page">
      <TopBar title="Framsteg" fallback="/omstallning" />
      <h1>Framsteg</h1>

      <div className="section-title">Raden</div>
      <div className="card">
        <div className="serif" style={{ fontSize: '2rem', lineHeight: 1.1 }}>{st.current} {st.current === 1 ? 'dag' : 'dagar'}</div>
        <div className="muted small">i rad med alla pelare. Bästa: {st.best}.</div>
        {st.current <= 1 && st.lastBroken > 0 && <p style={{ margin: '10px 0 0', fontWeight: 600 }}>Raden bröts på {st.lastBroken} dagar. Den nya börjar idag.</p>}
        <div className="day-dots" aria-hidden>
          {sorted.map((l) => {
            const ok = pillarsForWeek(l.week, p).every((x) => l.pillars[x.id]?.s === 'ja');
            return <span key={l.id} className={ok ? 'ok' : 'miss'} title={l.date} />;
          })}
        </div>
      </div>

      <div className="section-title">Mätningen</div>
      <MeasureCompare p={p} />

      <div className="section-title">Totalt</div>
      <div className="stat-grid">
        <div className="stat"><div className="n">{totals.meditation}</div><div className="l">min meditation</div></div>
        <div className="stat"><div className="n">{totals.rorelse}</div><div className="l">min rörelse</div></div>
        <div className="stat"><div className="n">{totals.tystnad}</div><div className="l">min tystnad</div></div>
        <div className="stat"><div className="n">{p.attempts.filter((a) => a.passed).length}</div><div className="l">godkända veckor</div></div>
      </div>

      <div className="section-title">Det du har tagit bort ur ditt liv</div>
      <div className="card">
        {p.removed.length === 0 ? <p className="muted">Inget än.</p> : p.removed.map((r) => (
          <div key={r} className="row" style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
            <span className="grow">{r}</span>
            <button className="icon-btn" aria-label={`Ta bort ${r} från listan`} onClick={() => deleteRemoved(p, r)}><Trash2 size={16} /></button>
          </div>
        ))}
        <div className="row" style={{ marginTop: 10 }}>
          <input className="input" value={item} onChange={(e) => setItem(e.target.value)} placeholder="Något mer du har tagit bort" onKeyDown={(e) => { if (e.key === 'Enter') { void addRemoved(p, item); setItem(''); } }} />
          <button className="btn secondary small" onClick={() => { void addRemoved(p, item); setItem(''); }}>Lägg till</button>
        </div>
      </div>

      {p.attempts.some((a) => a.summary) && (
        <>
          <div className="section-title">Veckorna</div>
          <div className="stack">
            {p.attempts.filter((a) => a.summary).map((a) => (
              <div key={a.id} className={`card ${a.passed ? 'accent' : 'soft'}`}><p style={{ margin: 0 }}>{a.summary}</p></div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- Efter vecka 8 ----------

export function BaselinePage() {
  const p = useProgram();
  const [letter, setLetter] = useState('');
  if (p === null) return null;
  if (!p || p.status !== 'klar') return <div className="page"><TopBar fallback="/omstallning" /><Empty text="Den nya grundnivån öppnas när vecka 8 är godkänd." /></div>;
  return (
    <div className="page">
      <TopBar title="Den nya grundnivån" fallback="/omstallning" />
      <h1 className="serif">{PROGRAM.avslutning}</h1>

      <div className="section-title">Före och efter</div>
      <MeasureCompare p={p} />

      <div className="section-title">Det du skrev på Dag 0</div>
      <WhyBlock p={p} />

      <PermanentPicker p={p} />

      <div className="section-title">Brev till dig själv</div>
      {p.letter ? (
        <p className="muted">Ditt brev öppnas {longDate(p.letter.openAt).toLowerCase()}.</p>
      ) : (
        <>
          <p className="muted small">Öppnas om sex månader.</p>
          <textarea className="textarea" value={letter} onChange={(e) => setLetter(e.target.value)} placeholder="Kära jag om sex månader …" />
          <button className="btn secondary" style={{ marginTop: 8 }} disabled={!letter.trim()} onClick={async () => { await saveLetter(p, letter.trim()); toast(`Brevet öppnas ${longDate(addMonths(dateKey(), 6)).toLowerCase()}.`); }}>Försegla brevet</button>
        </>
      )}

      <button className="btn block" style={{ marginTop: 22 }} disabled={(p.permanent?.length ?? 0) === 0 || p.finalSeen} onClick={async () => { await updateProgram(p.id, { finalSeen: true }); toast('Din nya grundnivå finns nu på Idag.'); go('/idag'); }}>
        {p.finalSeen ? 'Grundnivån är vald' : 'Det här är min nya grundnivå'}
      </button>

      <div className="section-title">Igen?</div>
      <p>Du kan gå Omställningen igen, med högre krav: längre meditation, mer rörelse, mer tystnad.</p>
      <button className="btn secondary block" onClick={async () => { await restartProgram(p, true); go('/omstallning/dag0'); }}>Gå igen, med högre krav</button>
    </div>
  );
}

/** Den enkla dagliga checklistan efter programmet. */
export function BaselineChecklist({ p }: { p: Program }) {
  const today = dateKey();
  const row = useLiveQuery(() => db.baseline.get(today), [today]);
  const pillars = pillarsForWeek(8, p).filter((x) => p.permanent?.includes(x.id));
  if (!pillars.length) return null;
  const done = row?.done ?? {};
  return (
    <section className="card">
      <div className="muted small">Min grundnivå</div>
      {pillars.map((pl) => (
        <div key={pl.id} className="pillar-row">
          <div className="grow"><div style={{ fontWeight: 600 }}>{pl.namn}</div><div className="muted small">{pl.text}</div></div>
          <button className={`check-btn ${done[pl.id] ? 'on' : ''}`} aria-pressed={!!done[pl.id]} aria-label={`${pl.namn}: gjort`}
            onClick={() => db.baseline.put({ date: today, done: { ...done, [pl.id]: !done[pl.id] } })}>
            <Check size={18} />
          </button>
        </div>
      ))}
    </section>
  );
}

/** Brevet till framtiden, när det är dags. */
export function LetterCard({ p }: { p: Program }) {
  const [open, setOpen] = useState(false);
  if (!p.letter || p.letter.openAt > dateKey()) return null;
  return (
    <section className="card accent">
      <div className="muted small">Ett brev från dig själv</div>
      {open ? (
        <>
          <p className="serif" style={{ whiteSpace: 'pre-wrap', fontSize: '1.1rem' }}>{p.letter.text}</p>
          {!p.letter.opened && <button className="btn small" onClick={() => updateProgram(p.id, { letter: { ...p.letter!, opened: true } })}>Läst</button>}
        </>
      ) : (
        <>
          <p>Skrivet för sex månader sedan.</p>
          <button className="btn small" onClick={() => setOpen(true)}>Öppna brevet</button>
        </>
      )}
    </section>
  );
}

// ---------- Livets veckor ----------

export function LifeWeeksPage() {
  const s = useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
  const [birth, setBirth] = useState('');
  const YEARS = 90;
  const b = s.birthDate;
  const lived = b ? Math.max(0, Math.floor((Date.now() - parseKey(b).getTime()) / (7 * 86_400_000))) : 0;
  const total = YEARS * 52;
  const cell = 6, gap = 1.5;
  const W = 52 * (cell + gap), H = YEARS * (cell + gap);
  return (
    <div className="page">
      <TopBar title="Livets veckor" fallback="/omstallning" />
      <h1>Livets veckor</h1>
      {!b ? (
        <>
          <p>Varje ruta är en vecka. En rad är ett år. Ange ditt födelsedatum för att se var du är.</p>
          <input className="input" type="date" value={birth} max={dateKey()} onChange={(e) => setBirth(e.target.value)} aria-label="Födelsedatum" />
          <p className="muted small">Sparas bara på din enhet.</p>
          <button className="btn" disabled={!birth} onClick={() => updateSettings({ birthDate: birth })}>Visa</button>
        </>
      ) : (
        <>
          <p>Du har levt <strong>{lived.toLocaleString('sv-SE')}</strong> veckor. Om du blir {YEARS} är ungefär <strong>{Math.max(0, total - lived).toLocaleString('sv-SE')}</strong> kvar.</p>
          <p className="muted">Inte för att skrämma. För att välja.</p>
          <div className="card" style={{ padding: 12 }}>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${lived} levda veckor av ${total}`}>
              {Array.from({ length: total }, (_, i) => {
                const x = (i % 52) * (cell + gap), y = Math.floor(i / 52) * (cell + gap);
                return <rect key={i} x={x} y={y} width={cell} height={cell} rx={1.2} fill={i < lived ? 'var(--accent)' : i === lived ? 'var(--clay)' : 'var(--surface-2)'} />;
              })}
            </svg>
          </div>
          <button className="btn ghost small" onClick={() => updateSettings({ birthDate: undefined })}>Ändra födelsedatum</button>
        </>
      )}
    </div>
  );
}
