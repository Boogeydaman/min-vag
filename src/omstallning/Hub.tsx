import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { dateKey, longDate, shortDate } from '../lib/dates';
import { back, go } from '../lib/router';
import { Empty, TopBar, toast } from '../components/ui';
import { cancelQuit, confirmQuit, pauseProgram, requestQuit, resumeProgram } from './data';
import { position, TOTAL_DAYS, weekDef } from './model';
import { CONTRACT_RULES, useProgram, WhyBlock } from './shared';

const DAY = 86_400_000;

export function Hub() {
  const p = useProgram();
  if (p === null) return null;
  if (!p) return <Intro />;
  if (p.status === 'forbereder') {
    return (
      <div className="page">
        <TopBar title="Omställningen" fallback="/idag" />
        <h1>Dag 0 är inte klar.</h1>
        <p>Omställningen kan inte startas förrän förberedelsen är gjord.</p>
        <button className="btn block" onClick={() => go('/omstallning/dag0')}>Fortsätt med Dag 0</button>
      </div>
    );
  }
  const pos = position(p, dateKey());
  const links: [string, string, string][] = [
    ['/omstallning/framsteg', 'Framsteg', 'Raden, mätningarna, minuterna, det du tagit bort'],
    ['/omstallning/varfor', 'Mitt varför', 'Det du skrev på Dag 0'],
    ['/omstallning/kontrakt', 'Kontraktet', 'Reglerna du skrev under'],
    ['/omstallning/rapport', 'Veckorapporten', 'Veckan hittills och texten till ansvarspersonen'],
    ['/omstallning/timer?min=10', 'Meditationstimer', 'Minuterna räknas automatiskt'],
    ['/omstallning/livsveckor', 'Livets veckor', 'Rutnätet med alla veckor'],
    ['/omstallning/paus', 'Nödbromsen', 'Pausa vid sjukdom, skada eller verklig kris'],
    ['/omstallning/avsluta', 'Avsluta Omställningen', 'Tre steg: varför, 24 timmar, bekräfta']
  ];
  if (p.status === 'klar') links.unshift(['/omstallning/grundniva', 'Den nya grundnivån', 'Jämför, välj permanenta pelare, brev']);
  return (
    <div className="page">
      <TopBar title="Omställningen" fallback="/idag" />
      {p.status === 'aktiv' && pos && (
        <>
          <div className="muted">Dag {pos.dayNumber} av {TOTAL_DAYS}</div>
          <h1>Vecka {pos.week}: {weekDef(pos.week).namn}</h1>
          <p>{weekDef(pos.week).tema}</p>
          <div className="bar" aria-hidden style={{ margin: '10px 0 20px' }}><div style={{ width: `${(pos.dayNumber / TOTAL_DAYS) * 100}%` }} /></div>
        </>
      )}
      {p.status === 'aktiv' && !pos && <><h1>Börjar {longDate(p.weekStart!).toLowerCase()}.</h1><p>Förbered det sista. Inga undantag sedan.</p></>}
      {p.status === 'pausad' && <><h1>Pausad.</h1><p>Du fortsätter där du var när du är redo.</p></>}
      {p.status === 'klar' && <><h1>56 dagar.</h1><p>Du gick hela vägen.</p></>}
      <div className="card list" style={{ padding: '4px 16px' }}>
        {links.map(([to, label, sub]) => (
          <a key={to} href={'#' + to} className="list-item" onClick={(e) => { e.preventDefault(); go(to); }}>
            <span className="grow">{label}<small>{sub}</small></span>
            <ChevronRight size={18} className="muted" aria-hidden />
          </a>
        ))}
      </div>
    </div>
  );
}

function Intro() {
  return (
    <div className="page">
      <TopBar title="Omställningen" fallback="/idag" />
      <h1>Omställningen</h1>
      <p style={{ fontSize: '1.1rem' }}>Åtta veckor. Fasta dagliga krav, en uppgift varje dag och en stor utmaning varje vecka. Kraven ökar vecka för vecka.</p>
      <p>Inga små, mjuka steg. Tydliga regler, ärlig uppföljning och konsekvenser när du inte håller det du lovat. Tonen här är rak. Strikt mot beteenden, aldrig mot dig.</p>
      <div className="card soft">
        <p style={{ margin: 0 }}>Ingen app kan garantera förändring. Den här gör vad den kan för att öka chansen. Resten är ditt.</p>
      </div>
      <div className="section-title">Veckorna</div>
      <ol style={{ paddingLeft: 20 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <li key={n} style={{ marginBottom: 4 }}><strong>{weekDef(n).namn}</strong> <span className="muted">– {weekDef(n).tema}</span></li>)}
      </ol>
      <p className="muted">Innan start: Dag 0. Varför, hälsokoll, miljön, startmätning, insats, ansvarsperson och kontrakt.</p>
      <button className="btn block" onClick={() => go('/omstallning/dag0')}>Börja med Dag 0</button>
    </div>
  );
}

export function ContractPage() {
  const p = useProgram();
  if (p === null) return null;
  return (
    <div className="page">
      <TopBar title="Kontraktet" fallback="/omstallning" />
      <h1>Kontraktet</h1>
      <div className="card">
        <ol style={{ margin: 0, paddingLeft: 20 }}>{CONTRACT_RULES.map((r) => <li key={r} style={{ marginBottom: 8 }}>{r}</li>)}</ol>
      </div>
      {p?.contract ? (
        <div className="stack" style={{ marginTop: 14 }}>
          <p style={{ margin: 0 }}><span className="muted small">Underskrivet av </span><strong className="serif" style={{ fontSize: '1.2rem' }}>{p.contract.name}</strong></p>
          <p className="muted small" style={{ margin: 0 }}>Skrevs under {shortDate(p.contract.signedAt)}. Start {shortDate(p.contract.startDate)}.</p>
          {p.stake && <p style={{ margin: 0 }}><span className="muted small">Insats: </span>{p.stake}</p>}
          {p.accountable && <p style={{ margin: 0 }}><span className="muted small">Ansvarsperson: </span>{p.accountable}</p>}
          {p.discomfort && <p style={{ margin: 0 }}><span className="muted small">Frivilligt obehag: </span>{p.discomfort}</p>}
          {p.wakeTime && <p style={{ margin: 0 }}><span className="muted small">Väckning och sängtid: </span>{p.wakeTime} och {p.bedTime}</p>}
          <p className="muted small">Kontraktet kan inte ändras under pågående omställning.</p>
        </div>
      ) : <Empty text="Inget kontrakt är underskrivet än." />}
    </div>
  );
}

export function WhyPage() {
  const p = useProgram();
  if (p === null) return null;
  return (
    <div className="page">
      <TopBar title="Mitt varför" fallback="/omstallning" />
      <h1>Mitt varför</h1>
      {p?.why ? <WhyBlock p={p} /> : <Empty text="Du har inte skrivit ditt varför än." />}
    </div>
  );
}

const REASONS = ['Sjukdom', 'Skada', 'Dödsfall i familjen', 'Annan verklig kris'];

export function PausePage() {
  const p = useProgram();
  const [reason, setReason] = useState('');
  const [what, setWhat] = useState('');
  if (p === null) return null;
  if (!p || (p.status !== 'aktiv' && p.status !== 'pausad')) return <div className="page"><TopBar fallback="/omstallning" /><Empty text="Ingen pågående omställning." /></div>;

  if (p.status === 'pausad') {
    return (
      <div className="page">
        <TopBar title="Nödbromsen" fallback="/omstallning" />
        <h1>Pausad.</h1>
        {p.pause?.wellbeing ? (
          <>
            <p>Kraven pausades för att något du skrev lät som att du mår riktigt dåligt. Hälsa går alltid före programmet. Det finns inga konsekvenser.</p>
            <button className="btn secondary block" onClick={() => go('/jag/stod')}>Vart jag kan vända mig</button>
          </>
        ) : (
          <p>{p.pause?.reason}</p>
        )}
        <p className="muted">Pausad sedan {shortDate(p.pause?.since ?? dateKey())}. Du fortsätter på dag {p.pause?.dayInWeek ?? 1} i vecka {p.weekNo}.</p>
        <button className="btn block" style={{ marginTop: 14 }} onClick={async () => { await resumeProgram(p); toast('Du är tillbaka. Inga undantag idag.'); go('/idag', { replace: true }); }}>
          Fortsätt Omställningen
        </button>
      </div>
    );
  }

  return (
    <div className="page">
      <TopBar title="Nödbromsen" fallback="/omstallning" />
      <h1>Nödbromsen</h1>
      <p>För sjukdom, skada, dödsfall i familjen eller annan verklig kris. Inte för en tung dag. Du pausar utan konsekvens och fortsätter där du var när du själv väljer.</p>
      <div className="chips" style={{ margin: '12px 0' }}>
        {REASONS.map((r) => <button key={r} className="chip" aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>)}
      </div>
      <label className="field"><span>Vad har hänt?</span>
        <textarea className="textarea short" value={what} onChange={(e) => setWhat(e.target.value)} />
      </label>
      <button className="btn block" style={{ marginTop: 14 }} disabled={!reason || !what.trim()} onClick={async () => { await pauseProgram(p, `${reason}: ${what.trim()}`); toast('Pausad. Ta hand om det som är viktigt.'); go('/idag', { replace: true }); }}>
        Pausa
      </button>
    </div>
  );
}

export function QuitPage() {
  const p = useProgram();
  const [readWhy, setReadWhy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (p === null) return null;
  if (!p || p.status === 'bruten') return <div className="page"><TopBar fallback="/omstallning" /><Empty text="Ingen pågående omställning." /></div>;

  const req = p.quitRequestedAt;
  const leftMs = req ? req + DAY - now : DAY;
  const hours = Math.max(0, Math.ceil(leftMs / 3_600_000));

  return (
    <div className="page">
      <TopBar title="Avsluta" fallback="/omstallning" />
      <h1>Du vill avsluta.</h1>
      <p>Tre steg. Läs ditt varför. Vänta 24 timmar. Bekräfta.</p>

      <div className="section-title">1. Ditt varför</div>
      <WhyBlock p={p} />
      {!req && !readWhy && <button className="btn secondary block" style={{ marginTop: 12 }} onClick={() => setReadWhy(true)}>Jag har läst det</button>}

      {(readWhy || req) && (
        <>
          <div className="section-title">2. Vänta 24 timmar</div>
          {(p.stake || p.accountable) && (
            <div className="card clay stack">
              {p.stake && <p style={{ margin: 0 }}><strong>Din insats:</strong> {p.stake}</p>}
              {p.accountable && <p style={{ margin: 0 }}><strong>{p.accountable}</strong> får veta.</p>}
            </div>
          )}
          {!req ? (
            <button className="btn secondary block" style={{ marginTop: 12 }} onClick={() => requestQuit(p)}>Starta 24 timmar</button>
          ) : leftMs > 0 ? (
            <p style={{ marginTop: 12 }}>Du kan bekräfta om {hours} {hours === 1 ? 'timme' : 'timmar'}. Fortsätt med pelarna under tiden.</p>
          ) : null}
        </>
      )}

      {req && (
        <>
          <div className="section-title">3. Bekräfta</div>
          <button className="btn danger block" disabled={leftMs > 0} onClick={async () => { await confirmQuit(p); toast('Omställningen är avslutad. Du kan börja om från Dag 0 när du vill.'); go('/idag', { replace: true }); }}>
            Jag bryter kontraktet
          </button>
          <button className="btn block" style={{ marginTop: 10 }} onClick={async () => { await cancelQuit(p); toast('Bra. Fortsätt.'); back('/omstallning'); }}>
            Jag fortsätter
          </button>
        </>
      )}
    </div>
  );
}
