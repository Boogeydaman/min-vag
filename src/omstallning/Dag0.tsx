import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { dateKey, longDate } from '../lib/dates';
import { go } from '../lib/router';
import { TopBar, toast } from '../components/ui';
import { createProgram, signContract, updateProgram } from './data';
import { maxStartDate, PROGRAM, type Program } from './model';
import { CONTRACT_RULES, MeasureForm, measureComplete, useProgram } from './shared';

// Skydd mot att två program skapas när effekten körs två gånger (StrictMode).
let creating = false;

const STEPS = ['Varför', 'Hälsokoll', 'Miljön', 'Startmätning', 'Insatsen', 'Ansvarsperson', 'Kontraktet'];

export function Dag0() {
  const p = useProgram();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (p === undefined && !creating) {
      creating = true;
      void createProgram().finally(() => (creating = false));
    }
    else if (p && p.status !== 'forbereder') go('/omstallning', { replace: true });
  }, [p]);
  if (!p || p.status !== 'forbereder') return null;

  const done = [
    !!p.why?.varfor.trim() && !!p.why?.inget.trim() && !!p.why?.vill.trim(),
    !!p.healthAck && !!p.discomfort,
    PROGRAM.miljo.every((m) => p.env[m.id]) && !!p.wakeTime && !!p.bedTime,
    measureComplete(p.measures.start),
    true,
    true,
    false
  ];
  const ready = done.slice(0, 4).every(Boolean);
  const save = (patch: Partial<Program>) => updateProgram(p.id, patch);

  return (
    <div className="page">
      <TopBar title="Dag 0: Förberedelse" fallback="/omstallning" />
      <div className="chips scroll" role="tablist" aria-label="Steg">
        {STEPS.map((s, i) => (
          <button key={s} className="chip" role="tab" aria-selected={i === step} aria-pressed={i === step} onClick={() => setStep(i)}>
            {done[i] && i < 4 && <Check size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />}
            {i + 1}. {s}
          </button>
        ))}
      </div>

      <div className="stack" style={{ marginTop: 20 }}>
        {step === 0 && <Why p={p} save={save} />}
        {step === 1 && <Health p={p} save={save} />}
        {step === 2 && <Environment p={p} save={save} />}
        {step === 3 && (
          <>
            <h1>Startmätning</h1>
            <p className="muted">Skatta ärligt, 1–10. Samma mätning görs efter vecka 4 och 8.</p>
            <MeasureForm value={p.measures.start ?? {}} onChange={(m) => save({ measures: { ...p.measures, start: m } })} />
          </>
        )}
        {step === 4 && (
          <>
            <h1>Insatsen</h1>
            <p>Valfri men rekommenderad. Bestäm själv vad som händer om du bryter kontraktet. Till exempel att skänka en summa till ett ändamål, eller berätta för någon att du gav upp.</p>
            <p className="muted small">Appen påminner bara om insatsen. Den genomför ingenting.</p>
            <textarea className="textarea short" defaultValue={p.stake ?? ''} onBlur={(e) => save({ stake: e.target.value })} placeholder="Om jag bryter kontraktet ska jag …" aria-label="Insatsen" />
          </>
        )}
        {step === 5 && (
          <>
            <h1>Ansvarsperson</h1>
            <p>Rekommenderad. En människa som får din veckorapport varje vecka. Appen skriver en färdig text som du skickar själv.</p>
            <input className="input" defaultValue={p.accountable ?? ''} onBlur={(e) => save({ accountable: e.target.value })} placeholder="Namn" aria-label="Ansvarsperson" />
          </>
        )}
        {step === 6 && <Contract p={p} ready={ready} missing={STEPS.filter((_, i) => i < 4 && !done[i])} />}

        <div className="row" style={{ marginTop: 10 }}>
          {step > 0 && <button className="btn secondary" onClick={() => { setStep(step - 1); window.scrollTo(0, 0); }}>Tillbaka</button>}
          {step < 6 && <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => { setStep(step + 1); window.scrollTo(0, 0); }}>Nästa</button>}
        </div>
      </div>
    </div>
  );
}

type StepProps = { p: Program; save: (patch: Partial<Program>) => Promise<void> };

function Why({ p, save }: StepProps) {
  const [why, setWhy] = useState(p.why ?? { varfor: '', inget: '', vill: '' });
  const latest = useRef(why);
  const set = (k: keyof typeof why, v: string) => {
    latest.current = { ...latest.current, [k]: v };
    setWhy(latest.current);
    void save({ why: latest.current });
  };
  return (
    <>
      <h1>Varför</h1>
      <p className="muted">Svaren visas igen varje gång du vill hoppa av eller missar en dag. Skriv så att du själv blir övertygad.</p>
      <label className="field"><span>Varför gör jag det här?</span>
        <textarea className="textarea" value={why.varfor} onChange={(e) => set('varfor', e.target.value)} />
      </label>
      <label className="field"><span>Hur ser mitt liv ut om ett år om jag inte ändrar något?</span>
        <textarea className="textarea" value={why.inget} onChange={(e) => set('inget', e.target.value)} />
      </label>
      <label className="field"><span>Hur vill jag att det ska se ut?</span>
        <textarea className="textarea" value={why.vill} onChange={(e) => set('vill', e.target.value)} />
      </label>
    </>
  );
}

function Health({ p, save }: StepProps) {
  const [own, setOwn] = useState(p.discomfort && !PROGRAM.obehagAlternativ.includes(p.discomfort) ? p.discomfort : '');
  return (
    <>
      <h1>Hälsokoll</h1>
      <div className="card clay">
        <p style={{ margin: 0 }}>
          Har du hjärt- eller kärlsjukdom, högt blodtryck, är gravid, har en ätstörning eller annan sjukdom, eller tar mediciner: prata med vården innan du börjar med kalla duschar eller kraftigt ökad träning.
        </p>
      </div>
      <label className="switch">
        <span>Jag har läst och tar ansvar för min hälsa.</span>
        <input type="checkbox" checked={!!p.healthAck} onChange={(e) => save({ healthAck: e.target.checked })} />
      </label>
      <div className="section-title">Frivilligt obehag från vecka 2</div>
      <p className="muted small">Kall dusch, eller om hälsan inte tillåter: något annat du helst slipper.</p>
      <div className="option-list">
        {PROGRAM.obehagAlternativ.map((o) => (
          <button key={o} className="option" aria-pressed={p.discomfort === o} onClick={() => { setOwn(''); save({ discomfort: o }); }}>{o}</button>
        ))}
        <input className="input" placeholder="Eller eget obehag …" value={own} onChange={(e) => setOwn(e.target.value)} onBlur={() => own.trim() && save({ discomfort: own.trim() })} />
      </div>
    </>
  );
}

function Environment({ p, save }: StepProps) {
  return (
    <>
      <h1>Miljön</h1>
      <p className="muted">Miljön slår viljan. Allt ska vara gjort före start.</p>
      <div className="card" style={{ padding: '6px 16px' }}>
        {PROGRAM.miljo.map((m) => (
          <label key={m.id} className="switch" style={{ borderBottom: '1px solid var(--line)', padding: '8px 0' }}>
            <span>{m.text}</span>
            <input type="checkbox" checked={!!p.env[m.id]} onChange={(e) => save({ env: { ...p.env, [m.id]: e.target.checked } })} />
          </label>
        ))}
      </div>
      <div className="row">
        <label className="field grow"><span>Väckning</span>
          <input className="input" type="time" value={p.wakeTime ?? ''} onChange={(e) => save({ wakeTime: e.target.value })} />
        </label>
        <label className="field grow"><span>Sängtid</span>
          <input className="input" type="time" value={p.bedTime ?? ''} onChange={(e) => save({ bedTime: e.target.value })} />
        </label>
      </div>
      <label className="field"><span>Var och när mediterar och rör du dig?</span>
        <input className="input" defaultValue={p.place ?? ''} onBlur={(e) => save({ place: e.target.value })} placeholder="t.ex. Meditation 06:45 i vardagsrummet, löpning 17:30" />
      </label>
    </>
  );
}

function Contract({ p, ready, missing }: { p: Program; ready: boolean; missing: string[] }) {
  const today = dateKey();
  const [name, setName] = useState('');
  const [start, setStart] = useState(today);
  const valid = ready && name.trim().length > 1 && start >= today && start <= maxStartDate(today);
  return (
    <>
      <h1>Kontraktet</h1>
      <div className="card">
        <ol style={{ margin: 0, paddingLeft: 20 }}>
          {CONTRACT_RULES.map((r) => <li key={r} style={{ marginBottom: 8 }}>{r}</li>)}
        </ol>
        {p.stake && <p style={{ marginTop: 12 }}><span className="muted small">Insats: </span>{p.stake}</p>}
        {p.accountable && <p style={{ margin: 0 }}><span className="muted small">Ansvarsperson: </span>{p.accountable}</p>}
      </div>
      {!ready && <p className="muted">Innan du kan skriva under: {missing.join(', ').toLowerCase()}.</p>}
      <label className="field"><span>Ditt namn</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} disabled={!ready} />
      </label>
      <label className="field"><span>Startdatum (högst 7 dagar fram)</span>
        <input className="input" type="date" value={start} min={today} max={maxStartDate(today)} onChange={(e) => setStart(e.target.value)} disabled={!ready} />
      </label>
      <p className="muted small">Kontraktet kan läsas när som helst men inte ändras under pågående omställning.</p>
      <button
        className="btn block"
        disabled={!valid}
        onClick={async () => {
          await signContract(p, name, start);
          toast(start === today ? 'Dag 1. Det börjar nu.' : `Det börjar ${longDate(start).toLowerCase()}.`);
          go('/idag', { replace: true });
        }}
      >
        Skriv under
      </button>
    </>
  );
}
