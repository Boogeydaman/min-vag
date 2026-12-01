import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Copy, Minus, Share2, X } from 'lucide-react';
import { db } from '../lib/db';
import { dateKey } from '../lib/dates';
import { back } from '../lib/router';
import { isNative } from '../lib/native';
import { Empty, TopBar, toast } from '../components/ui';
import { saveReport } from './data';
import { evaluateWeek, pillarsForWeek, position, reportText, weekDef, type Program, type WeekReport } from './model';
import { useProgram } from './shared';

export function ReportPage() {
  const p = useProgram();
  if (p === null) return null;
  const pos = p ? position(p, dateKey()) : undefined;
  if (!p || !pos) return <div className="page"><TopBar fallback="/idag" /><Empty text="Ingen pågående vecka." /></div>;
  return <ReportInner p={p} />;
}

async function share(text: string) {
  try {
    if (isNative()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ text, dialogTitle: 'Skicka veckorapporten' });
      return;
    }
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
  } catch {
    return;
  }
  await copy(text);
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Kopierat.');
  } catch {
    toast('Kunde inte kopiera. Markera texten och kopiera själv.');
  }
}

function ReportInner({ p }: { p: Program }) {
  const pos = position(p, dateKey())!;
  const w = weekDef(pos.week);
  const logs = useLiveQuery(() => db.programDays.where('attemptId').equals(pos.attemptId).toArray(), [pos.attemptId]);
  const saved = useLiveQuery(() => db.programReports.get(pos.attemptId), [pos.attemptId], null);
  const [answers, setAnswers] = useState<WeekReport['answers']>({ forandrats: '', svarast: '', annorlunda: '' });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (saved === null || loaded) return;
    if (saved) setAnswers(saved.answers);
    setLoaded(true);
  }, [saved, loaded]);

  if (!logs) return null;
  const pillars = pillarsForWeek(pos.week, p);
  const r = evaluateWeek(pos.week, logs, !!p.challengeDone, p);
  const byDay = new Map(logs.map((l) => [l.day, l]));
  const analyses = logs.flatMap((l) => Object.entries(l.analyses).map(([id, a]) => ({ day: l.day, namn: pillars.find((x) => x.id === id)?.namn ?? id, ...a })));
  const notes = logs.filter((l) => l.task?.reflection && l.day < 7).sort((a, b) => a.day - b.day);
  const text = reportText(pos.week, r, answers, w.utmaning);
  const canSave = answers.forandrats.trim() && answers.svarast.trim() && answers.annorlunda.trim();

  return (
    <div className="page">
      <TopBar title="Veckorapport" fallback="/idag" />
      <h1>Vecka {pos.week}: {w.namn}</h1>
      <p className="muted">Dag {pos.day} av 7 i veckan. Ärligt nu.</p>

      <div className="section-title">Pelare dag för dag</div>
      <div className="card" style={{ overflowX: 'auto', padding: 14 }}>
        <table className="report-table">
          <thead>
            <tr><th scope="col">Pelare</th>{[1, 2, 3, 4, 5, 6, 7].map((d) => <th key={d} scope="col">{d}</th>)}<th scope="col">Σ</th></tr>
          </thead>
          <tbody>
            {pillars.map((pl) => {
              const c = r.pillarCounts.find((x) => x.id === pl.id)!;
              return (
                <tr key={pl.id}>
                  <th scope="row">{pl.namn}</th>
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                    const s = byDay.get(d)?.pillars[pl.id]?.s;
                    return (
                      <td key={d} aria-label={s === 'ja' ? 'gjort' : s === 'nej' ? 'missat' : 'ej loggat'}>
                        {s === 'ja' ? <Check size={14} color="var(--accent)" /> : s === 'nej' ? <X size={14} color="var(--clay)" /> : <Minus size={14} color="var(--line)" />}
                      </td>
                    );
                  })}
                  <td style={{ fontWeight: 600, color: c.done >= 6 ? 'var(--accent-strong)' : 'var(--clay)' }}>{c.done}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="stat-grid" style={{ marginTop: 12 }}>
        <div className="stat"><div className="n">{r.tasksDone}/7</div><div className="l">uppgifter</div></div>
        <div className="stat"><div className="n">{p.challengeDone ? 'Klar' : 'Inte än'}</div><div className="l">utmaningen</div></div>
      </div>

      {analyses.length > 0 && (
        <>
          <div className="section-title">Haverianalyser</div>
          <div className="stack">
            {analyses.map((a, i) => (
              <div key={i} className="card soft">
                <div className="muted small">Dag {a.day} · {a.namn}</div>
                <p style={{ margin: '4px 0' }}><strong>Orsak:</strong> {a.orsak}</p>
                <p style={{ margin: 0 }}><strong>Ändring:</strong> {a.andring}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {notes.length > 0 && (
        <>
          <div className="section-title">Dina anteckningar</div>
          <div className="stack">
            {notes.map((l) => (
              <div key={l.day} className="card soft">
                <div className="muted small">Dag {(pos.week - 1) * 7 + l.day}: {weekDef(pos.week).dagar[l.day - 1].titel}</div>
                <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{l.task!.reflection}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title">Tre frågor</div>
      <div className="stack">
        <label className="field"><span>Vad har förändrats?</span>
          <textarea className="textarea short" value={answers.forandrats} onChange={(e) => setAnswers({ ...answers, forandrats: e.target.value })} />
        </label>
        <label className="field"><span>Vad var svårast?</span>
          <textarea className="textarea short" value={answers.svarast} onChange={(e) => setAnswers({ ...answers, svarast: e.target.value })} />
        </label>
        <label className="field"><span>Vad gör du annorlunda nästa vecka?</span>
          <textarea className="textarea short" value={answers.annorlunda} onChange={(e) => setAnswers({ ...answers, annorlunda: e.target.value })} />
        </label>
      </div>

      <div className="section-title">{p.accountable ? `Till ${p.accountable}` : 'Till din ansvarsperson'}</div>
      <div className="card"><p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{text}</p></div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn secondary small" onClick={() => copy(text)}><Copy size={16} /> Kopiera</button>
        <button className="btn secondary small" onClick={() => share(text)}><Share2 size={16} /> Dela</button>
      </div>
      <p className="muted small">Appen skickar ingenting själv. Du skickar.</p>

      <button
        className="btn block"
        style={{ marginTop: 18 }}
        disabled={!canSave}
        onClick={async () => {
          await saveReport(p, pos, answers, text);
          toast('Veckorapporten är sparad.');
          back('/idag');
        }}
      >
        {saved ? 'Spara ändringarna' : 'Spara veckorapporten'}
      </button>
      {pos.day < 7 && <p className="muted small center">Veckan är inte slut än. Rapporten räknas som dag 7:s uppgift.</p>}
    </div>
  );
}
