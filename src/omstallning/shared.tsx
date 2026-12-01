import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { currentProgram, syncProgram } from './data';
import { PROGRAM, type Measure, type Program } from './model';

/** Aktuellt program (live). `null` medan det laddar. */
export function useProgram(): Program | undefined | null {
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    syncProgram().finally(() => setSynced(true));
  }, []);
  const p = useLiveQuery(() => currentProgram(), [], null);
  return synced ? p : null;
}

export function MeasureForm({ value, onChange }: { value: Measure; onChange: (m: Measure) => void }) {
  return (
    <div className="stack">
      {PROGRAM.matning.map((m) => (
        <div key={m.id}>
          <div className="row" style={{ marginBottom: 6 }}>
            <strong className="grow">{m.namn}</strong>
            <span className="muted small">{value[m.id] ?? '–'}</span>
          </div>
          {m.hjalp && <div className="muted small" style={{ marginBottom: 6 }}>{m.hjalp}</div>}
          <div className="scale" role="group" aria-label={m.namn}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button key={n} aria-pressed={value[m.id] === n} onClick={() => onChange({ ...value, [m.id]: n })}>{n}</button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export const measureComplete = (m?: Measure) => !!m && PROGRAM.matning.every((d) => typeof m[d.id] === 'number');

export function WhyBlock({ p }: { p: Program }) {
  if (!p.why) return null;
  return (
    <div className="card clay stack">
      <div>
        <div className="muted small">Varför jag gör det här</div>
        <p className="serif" style={{ fontSize: '1.1rem', whiteSpace: 'pre-wrap', margin: 0 }}>{p.why.varfor}</p>
      </div>
      {p.why.inget && (
        <div>
          <div className="muted small">Mitt liv om ett år om jag inte ändrar något</div>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{p.why.inget}</p>
        </div>
      )}
      {p.why.vill && (
        <div>
          <div className="muted small">Hur jag vill att det ska se ut</div>
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{p.why.vill}</p>
        </div>
      )}
    </div>
  );
}

export const CONTRACT_RULES = [
  'Grundpelarna görs varje dag, även helger. Kraven ökar vecka för vecka, och pelare som läggs till finns kvar.',
  'Varje dag har en uppgift som ska göras och följas upp med en skriven reflektion.',
  'Varje vecka har en stor utmaning som ska göras.',
  'Jag loggar ärligt. Missar jag en pelare gör jag en haverianalys: vad hände, den egentliga orsaken och vad jag ändrar.',
  'En vecka är godkänd om alla pelare är gjorda minst 6 av 7 dagar, alla uppgifter är gjorda och utmaningen är klar. Annars görs veckan om.',
  'Att avsluta kräver att jag läser mitt varför, väntar 24 timmar och sedan bekräftar.',
  'Vid sjukdom, skada, dödsfall i familjen eller annan verklig kris pausar jag utan konsekvens. Hälsa går alltid före programmet.'
];
