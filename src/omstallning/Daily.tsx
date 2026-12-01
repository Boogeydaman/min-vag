import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronRight, Timer, X } from 'lucide-react';
import { db } from '../lib/db';
import { dateKey, longDate } from '../lib/dates';
import { go } from '../lib/router';
import { Sheet, toast } from '../components/ui';
import { acknowledgeAttempt, logMinutes, saveAnalysis, setPillar } from './data';
import { analysisDone, dayDef, dayLine, daysBetween, pillarsForWeek, position, TOTAL_DAYS, weekDef, type ActivePillar, type Analysis, type DayLog, type Position, type Program } from './model';
import { WhyBlock } from './shared';

const TIMED = new Set(['meditation', 'rorelse', 'ute', 'tystnad', 'riktning']);

export function useDayLog(_p: Program | undefined, pos: Position | undefined): DayLog | undefined {
  return useLiveQuery(async () => (pos ? db.programDays.get(`${pos.attemptId}:${pos.day}`) : undefined), [pos?.attemptId, pos?.day]);
}

/** Toppen av Idag när Omställningen är igång. */
export function ProgramTop({ p }: { p: Program }) {
  const today = dateKey();
  const pos = position(p, today);
  const log = useDayLog(p, pos);
  const unack = p.attempts.find((a) => a.summary && !a.acknowledged);

  if (p.status === 'forbereder') {
    return (
      <button className="card card-link" onClick={() => go('/omstallning/dag0')}>
        <div className="muted small">Omställningen</div>
        <h3>Dag 0 är inte klar.</h3>
        <p style={{ margin: 0 }}>Förberedelsen måste vara gjord innan du kan starta.</p>
      </button>
    );
  }

  if (p.status === 'pausad') {
    return (
      <section className="card soft">
        <div className="muted small">Omställningen är pausad</div>
        {p.pause?.wellbeing ? (
          <p>Kraven är pausade. Hälsa går före programmet. Ta hand om dig, och fortsätt när du själv vill.</p>
        ) : (
          <p>{p.pause?.reason ? `”${p.pause.reason}”` : 'Pausad.'} Du fortsätter där du var när du är redo.</p>
        )}
        <button className="btn secondary small" onClick={() => go('/omstallning/paus')}>Fortsätt eller läs mer</button>
      </section>
    );
  }

  if (p.status === 'klar') {
    if (p.permanent) return null;
    return (
      <button className="card card-link accent" onClick={() => go('/omstallning/grundniva')}>
        <div className="muted small">Omställningen</div>
        <h3>56 dagar. Du gick hela vägen.</h3>
        <p style={{ margin: 0 }}>Välj din nya grundnivå.</p>
      </button>
    );
  }

  if (p.status !== 'aktiv') return null;

  if (!pos) {
    const n = daysBetween(today, p.weekStart!);
    return (
      <button className="card card-link" onClick={() => go('/omstallning')}>
        <div className="muted small">Omställningen</div>
        <h3>Börjar {longDate(p.weekStart!).toLowerCase()}.</h3>
        <p style={{ margin: 0 }}>{n === 1 ? 'En dag kvar.' : `${n} dagar kvar.`} Gör klart miljön. Läs kontraktet.</p>
      </button>
    );
  }

  const w = weekDef(pos.week);
  const d = dayDef(pos.week, pos.day);
  const pillars = pillarsForWeek(pos.week, p);
  const doneCount = pillars.filter((x) => log?.pillars[x.id]?.s === 'ja').length;

  return (
    <div className="stack">
      {unack && <WeekResult p={p} attemptId={unack.id} text={unack.summary!} passed={!!unack.passed} />}

      <section className="card" aria-label="Omställningen idag">
        <button className="row" style={{ all: 'unset', cursor: 'pointer', display: 'flex', width: '100%' }} onClick={() => go('/omstallning')}>
          <span className="grow">
            <span className="muted small" style={{ display: 'block' }}>Omställningen</span>
            <span className="serif" style={{ fontSize: '1.25rem' }}>Dag {pos.dayNumber} av {TOTAL_DAYS} · Vecka {pos.week}: {w.namn}</span>
          </span>
          <ChevronRight size={18} className="muted" />
        </button>
        <p style={{ margin: '6px 0 14px', fontWeight: 600 }}>{dayLine(pos.dayNumber)}</p>
        <div className="row small muted" style={{ marginBottom: 6 }}>
          <span className="grow">Grundpelare</span>
          <span>{doneCount} av {pillars.length}</span>
        </div>
        <PillarChecklist p={p} pos={pos} log={log} />
      </section>

      <button className="card card-link" onClick={() => go('/omstallning/uppgift')} style={log?.task?.done ? { opacity: 0.75 } : undefined}>
        <div className="row muted small">
          <span className="grow">Dagens uppgift</span>
          {log?.task?.done && <span className="tag accent"><Check size={12} /> klar</span>}
        </div>
        <h3 style={{ marginTop: 4 }}>{d.titel}</h3>
        <p style={{ margin: 0 }}>{d.uppgift}</p>
      </button>

      {!p.challengeDone && (
        <button className="card card-link clay" onClick={() => go('/omstallning/utmaning')}>
          <div className="muted small">Veckans stora utmaning</div>
          <p style={{ margin: '4px 0 0', fontWeight: 600 }}>{w.utmaning}</p>
        </button>
      )}
    </div>
  );
}

function WeekResult({ p, attemptId, text, passed }: { p: Program; attemptId: string; text: string; passed: boolean }) {
  const [showWhy, setShowWhy] = useState(false);
  return (
    <section className={`card ${passed ? 'accent' : 'clay'}`} role="status">
      <p style={{ fontWeight: 600 }}>{text}</p>
      {!passed && showWhy && <WhyBlock p={p} />}
      <div className="row" style={{ marginTop: 10 }}>
        {!passed && !showWhy && <button className="btn secondary small" onClick={() => setShowWhy(true)}>Läs ditt varför</button>}
        <button className="btn small" style={{ marginLeft: 'auto' }} onClick={() => acknowledgeAttempt(p, attemptId)}>Uppfattat</button>
      </div>
    </section>
  );
}

/** Dagens grundpelare. Missar du en måste du göra en haverianalys. */
export function PillarChecklist({ p, pos, log, onlyEvening }: { p: Program; pos: Position; log?: DayLog; onlyEvening?: boolean }) {
  const pillars = pillarsForWeek(pos.week, p);
  const [analysisFor, setAnalysisFor] = useState<{ pillar: ActivePillar; header?: string } | null>(null);
  const [minutesFor, setMinutesFor] = useState<ActivePillar | null>(null);

  const miss = async (pl: ActivePillar, header?: string) => {
    await setPillar(p, pos, pl.id, 'nej');
    setAnalysisFor({ pillar: pl, header });
  };

  return (
    <div>
      {pillars.map((pl) => {
        const st = log?.pillars[pl.id];
        const needsAnalysis = st?.s === 'nej' && !analysisDone(log?.analyses[pl.id]);
        return (
          <div key={pl.id} className="pillar-row">
            <div className="grow" style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{pl.namn}</div>
              <div className="muted small">{pl.text}{st?.min !== undefined && TIMED.has(pl.id) ? ` · ${st.min} min loggat` : ''}</div>
              {needsAnalysis && (
                <button className="btn ghost small" style={{ paddingLeft: 0, color: 'var(--clay)' }} onClick={() => setAnalysisFor({ pillar: pl })}>
                  Haverianalysen saknas
                </button>
              )}
            </div>
            <div className="pillar-actions">
              {pl.id === 'meditation' && st?.s !== 'ja' && !onlyEvening && (
                <button className="icon-btn" aria-label="Starta meditationstimern" onClick={() => go(`/omstallning/timer?min=${pl.min}`)}>
                  <Timer size={20} />
                </button>
              )}
              {TIMED.has(pl.id) && st?.s !== 'ja' && (
                <button className="btn secondary small" onClick={() => setMinutesFor(pl)} aria-label={`Logga minuter för ${pl.namn}`}>min</button>
              )}
              <button
                className={`check-btn ${st?.s === 'ja' ? 'on' : ''}`}
                aria-pressed={st?.s === 'ja'}
                aria-label={`${pl.namn}: gjort`}
                onClick={() => (st?.s === 'ja' ? setPillar(p, pos, pl.id, undefined) : TIMED.has(pl.id) && pl.min ? logMinutes(p, pos, pl.id, pl.min) : setPillar(p, pos, pl.id, 'ja'))}
              >
                <Check size={18} />
              </button>
              <button
                className={`check-btn miss ${st?.s === 'nej' ? 'on' : ''}`}
                aria-pressed={st?.s === 'nej'}
                aria-label={`${pl.namn}: missat`}
                onClick={() => (st?.s === 'nej' ? setAnalysisFor({ pillar: pl }) : miss(pl))}
              >
                <X size={18} />
              </button>
            </div>
          </div>
        );
      })}

      <MinutesSheet
        pillar={minutesFor}
        onClose={() => setMinutesFor(null)}
        onSave={async (pl, min) => {
          setMinutesFor(null);
          const r = await logMinutes(p, pos, pl.id, min);
          if (r.s === 'nej') setAnalysisFor({ pillar: pl, header: `Du lovade ${r.req} minuter ${pl.namn.toLowerCase()}. Du gjorde ${r.total}. Vad hände?` });
          else toast(`${pl.namn}: ${r.total} min. Gjort.`);
        }}
      />
      {analysisFor && (
        <AnalysisSheet
          key={analysisFor.pillar.id}
          p={p}
          pillar={analysisFor.pillar}
          header={analysisFor.header}
          initial={log?.analyses[analysisFor.pillar.id]}
          onDone={async (a) => {
            await saveAnalysis(p, pos, analysisFor.pillar.id, a);
            setAnalysisFor(null);
            toast('Analysen är sparad. Gör ändringen.');
          }}
          onUndo={async () => {
            await setPillar(p, pos, analysisFor.pillar.id, undefined);
            setAnalysisFor(null);
          }}
        />
      )}
    </div>
  );
}

function MinutesSheet({ pillar, onClose, onSave }: { pillar: ActivePillar | null; onClose: () => void; onSave: (p: ActivePillar, min: number) => void }) {
  const [val, setVal] = useState('');
  return (
    <Sheet open={!!pillar} onClose={onClose} label="Logga minuter">
      {pillar && (
        <div className="stack">
          <h2>{pillar.namn}</h2>
          <p className="muted">Kravet idag: {pillar.min} minuter.</p>
          <label className="field"><span>Hur många minuter blev det?</span>
            <input className="input" type="number" inputMode="numeric" min={0} value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
          </label>
          <button className="btn block" disabled={val === ''} onClick={() => { onSave(pillar, Number(val)); setVal(''); }}>Logga</button>
        </div>
      )}
    </Sheet>
  );
}

/** Haverianalysen. Går inte att stänga utan att fylla i, bara att ångra missen. */
function AnalysisSheet({ p, pillar, header, initial, onDone, onUndo }: {
  p: Program; pillar: ActivePillar; header?: string; initial?: Analysis; onDone: (a: Analysis) => void; onUndo: () => void;
}) {
  const [a, setA] = useState<Analysis>(initial ?? { vad: '', orsak: '', andring: '' });
  const [showWhy, setShowWhy] = useState(false);
  return (
    <>
      <div className="sheet-backdrop" />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Haverianalys">
        <div className="handle" />
        <div className="stack">
          <div className="muted small">Haverianalys · {pillar.namn}</div>
          <h2>{header ?? `${pillar.namn} blev inte gjord. Vad hände?`}</h2>
          <p className="muted small">Ingen skam. Bara orsaken, inte ursäkten.</p>
          <label className="field"><span>Vad hände?</span>
            <textarea className="textarea short" value={a.vad} onChange={(e) => setA({ ...a, vad: e.target.value })} />
          </label>
          <label className="field"><span>Vad var den egentliga orsaken? (inte ursäkten)</span>
            <textarea className="textarea short" value={a.orsak} onChange={(e) => setA({ ...a, orsak: e.target.value })} />
          </label>
          <label className="field"><span>Vad ändrar du konkret så att det inte händer igen?</span>
            <textarea className="textarea short" value={a.andring} onChange={(e) => setA({ ...a, andring: e.target.value })} />
          </label>
          {showWhy ? <WhyBlock p={p} /> : <button className="btn ghost small" onClick={() => setShowWhy(true)}>Läs ditt varför</button>}
          <button className="btn block" disabled={!analysisDone(a)} onClick={() => onDone(a)}>Spara analysen</button>
          <button className="btn ghost small" onClick={onUndo}>Fel tryck, jag har inte loggat den än</button>
        </div>
      </div>
    </>
  );
}
