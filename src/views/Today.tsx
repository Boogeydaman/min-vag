import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Moon, PenLine, RefreshCw, Sunrise } from 'lucide-react';
import { db } from '../lib/db';
import { dateKey, greeting, longDate } from '../lib/dates';
import { anotherLesson, lessonById, todaysLesson } from '../lib/data';
import { pick, TEXTS } from '../lib/content';
import { containsAny } from '../lib/logic';
import { go, back } from '../lib/router';
import { setUI } from '../lib/store';
import { FlowRunner, type Answers } from '../tools/FlowRunner';
import { FavButton, LessonCore } from '../components/LessonCard';
import { Breath } from '../components/Breath';
import type { Entry, Lesson, Step } from '../lib/types';
import { useProgram } from '../omstallning/shared';
import { PillarChecklist, ProgramTop, useDayLog } from '../omstallning/Daily';
import { BaselineChecklist, LetterCard } from '../omstallning/Progress';
import { setPillar } from '../omstallning/data';
import { analysisDone, pillarsForWeek, position, type Program } from '../omstallning/model';

const QUICK: { text: string; tool: string }[] = [
  { text: 'Jag oroar mig', tool: 'oro' },
  { text: 'Jag är arg', tool: 'ilska' },
  { text: 'Jag pressar mig för hårt', tool: 'granser' },
  { text: 'Jag bryr mig för mycket om vad andra tycker', tool: 'vemarjag' },
  { text: 'Jag vet inte vad jag vill', tool: 'riktning' },
  { text: 'Jag behöver perspektiv', tool: 'fagel' }
];

function useHour() {
  const [h, setH] = useState(new Date().getHours());
  useEffect(() => {
    const t = setInterval(() => setH(new Date().getHours()), 60_000);
    return () => clearInterval(t);
  }, []);
  return h;
}

function answer(e: Entry | undefined, key: string) {
  return e?.answers.find((a) => a.key === key)?.value;
}

export function Today() {
  const hour = useHour();
  const today = dateKey();
  const entries = useLiveQuery(() => db.entries.where('date').equals(today).toArray(), [today]);
  const day = useLiveQuery(() => db.days.get(today), [today]);
  const morning = entries?.find((e) => e.type === 'morgon');
  const evening = entries?.find((e) => e.type === 'kvall');
  const welcome = useMemo(() => (Math.random() < 0.5 ? 'Välkommen tillbaka.' : pick(TEXTS.mikro.slice(0, 8))), []);

  const showMorningFull = !morning && hour < 12;
  const showMorningLate = !morning && hour >= 12 && hour < 18;
  const isEvening = hour >= 18 || hour < 4;

  return (
    <div className="page">
      <header className="page-head">
        <div className="eyebrow">{longDate()}</div>
        <h1>{greeting(hour)}.</h1>
        <p className="muted serif" style={{ fontStyle: 'italic' }}>{welcome}</p>
      </header>

      <div className="stack">
        <ProgramArea />
        {showMorningFull && (
          <section className="card" aria-labelledby="morgon-h">
            <div className="row muted small" style={{ marginBottom: 8 }}><Sunrise size={18} /> Morgon</div>
            <h2 id="morgon-h">Vad väljer du idag: kärlek eller rädsla?</h2>
            <div className="big-choice" style={{ marginTop: 14 }}>
              <button className="love" onClick={() => go('/idag/morgon?val=Kärlek')}>Kärlek</button>
              <button className="fear" onClick={() => go('/idag/morgon?val=Rädsla')}>Rädsla</button>
            </div>
          </section>
        )}

        {morning && <MorningSummary e={morning} />}

        {isEvening && !evening && (
          <section className="card accent">
            <div className="row muted small" style={{ marginBottom: 8 }}><Moon size={18} /> Kväll</div>
            <h2>Dagen är snart över.</h2>
            <p>Sex frågor för att titta tillbaka, i Marcus Aurelius anda. Svara på de du vill.</p>
            <button className="btn" onClick={() => go('/idag/kvall')}>Börja kvällsgenomgången</button>
          </section>
        )}
        {evening && (
          <section className="card soft">
            <div className="row muted small" style={{ marginBottom: 6 }}><Moon size={18} /> Kvällen är gjord</div>
            <p className="serif" style={{ fontSize: '1.15rem', margin: 0 }}>Dagen är över. Du behöver inte bära den in i sömnen.</p>
          </section>
        )}

        <Wisdom />

        {day?.virtue ? (
          <button className="card card-link soft" onClick={() => go('/verktyg/dygder')}>
            <div className="muted small">Dagens kompass</div>
            <div className="serif" style={{ fontSize: '1.2rem' }}>{day.virtue}</div>
          </button>
        ) : (
          <button className="card card-link soft row" onClick={() => go('/verktyg/dygder')}>
            <span className="grow">
              <span className="muted small" style={{ display: 'block' }}>Dagens kompass</span>
              Välj en dygd att ha med dig idag
            </span>
            <ChevronRight size={18} className="muted" />
          </button>
        )}

        {showMorningLate && (
          <button className="btn ghost" onClick={() => go('/idag/morgon')}>
            <Sunrise size={18} /> Morgonfrågorna, fast det är eftermiddag
          </button>
        )}

        <div>
          <div className="section-title">Just nu</div>
          <div className="option-list">
            {QUICK.map((q) => (
              <button key={q.tool} className="option row" onClick={() => go(`/verktyg/${q.tool}`)}>
                <span className="grow">{q.text}</span>
                <ChevronRight size={18} className="muted" />
              </button>
            ))}
          </div>
        </div>

        {!isEvening && hour >= 15 && !evening && (
          <button className="btn ghost" onClick={() => go('/idag/kvall')}>
            <Moon size={18} /> Gör kvällsgenomgången redan nu
          </button>
        )}
      </div>
    </div>
  );
}

function ProgramArea() {
  const p = useProgram();
  if (!p) return null;
  return (
    <>
      <LetterCard p={p} />
      {p.status === 'klar' && p.finalSeen ? <BaselineChecklist p={p} /> : <ProgramTop p={p} />}
    </>
  );
}

function MorningSummary({ e }: { e: Entry }) {
  const rows = [
    ['Kan påverka', answer(e, 'paverka')],
    ['Släpper', answer(e, 'slappa')],
    ['Intention', answer(e, 'intention')]
  ].filter(([, v]) => v);
  return (
    <section className="card soft">
      <div className="row muted small" style={{ marginBottom: 6 }}>
        <Sunrise size={18} /> I morse valde du
        <span className={`tag ${e.choice === 'radsla' ? 'clay' : 'accent'}`}>{e.choice === 'radsla' ? 'rädsla' : 'kärlek'}</span>
      </div>
      {e.choice === 'radsla' && rows.length === 0 && <p style={{ margin: 0 }}>Det är okej. Du kan välja igen när som helst.</p>}
      {rows.map(([k, v]) => (
        <p key={k} style={{ margin: '4px 0' }}>
          <span className="muted small">{k}: </span>
          {v}
        </p>
      ))}
    </section>
  );
}

function Wisdom() {
  const [lesson, setLesson] = useState<Lesson | undefined>();
  useEffect(() => {
    todaysLesson().then(setLesson);
  }, []);
  if (!lesson) return null;
  return (
    <section className="card" aria-label="Dagens visdom">
      <div className="row" style={{ marginBottom: 4 }}>
        <span className="muted small grow">Dagens visdom</span>
        <FavButton id={lesson.id} />
      </div>
      <LessonCore lesson={lesson} />
      <div className="row wrap" style={{ marginTop: 16 }}>
        <button className="btn secondary small" onClick={() => go(`/dagbok/ny?lektion=${lesson.id}`)}>
          <PenLine size={16} /> Skriv om det
        </button>
        <button className="btn ghost small" onClick={() => go(`/bibliotek/${lesson.id}`)}>Läs mer</button>
        <span className="spacer" />
        <button className="btn ghost small" onClick={() => anotherLesson().then(setLesson)} aria-label="Visa ett annat kort">
          <RefreshCw size={16} /> Visa ett annat
        </button>
      </div>
    </section>
  );
}

// ---------- Morgon ----------

const MORNING_STEPS: Step[] = [
  { type: 'choice', key: 'val', fraga: 'Vad väljer du idag: kärlek eller rädsla?', alternativ: ['Kärlek', 'Rädsla'], stora: true },
  { type: 'text', key: 'radd', visaOm: { key: 'val', ar: 'Rädsla' }, fraga: 'Okej. Vad är du rädd för?', hjalp: 'Ingen skuld. Rädslan säger något, det är värt att lyssna.' },
  { type: 'text', key: 'paverka', fraga: 'Vad är en sak idag som du kan påverka?', kort: true },
  { type: 'text', key: 'slappa', fraga: 'Vad tänker du släppa idag?', kort: true },
  { type: 'text', key: 'intention', fraga: 'En intention för dagen, i en mening?', hjalp: 'Valfritt.', kort: true, valfri: true }
];

export function MorningFlow({ val }: { val?: string }) {
  return (
    <FlowRunner
      name="Morgon"
      steps={MORNING_STEPS}
      initial={val ? { val } : undefined}
      entryType="morgon"
      derive={(a) => ({
        choice: a.val === 'Rädsla' ? 'radsla' : a.val === 'Kärlek' ? 'karlek' : undefined,
        title: 'Morgon'
      })}
      onExit={() => back('/idag')}
      renderEnd={(a) => (
        <div className="stack">
          <p className="flow-q">{a.val === 'Rädsla' ? 'Tack för att du var ärlig.' : 'Bra. Ha den med dig.'}</p>
          <p className="muted">Vad kan du påverka? Börja där.</p>
          {a.val === 'Rädsla' && (
            <div className="card clay">
              <p>Vill du titta närmare på rädslan? Den kan bli bränsle i stället för broms.</p>
              <button
                className="btn secondary"
                onClick={() => {
                  setUI({ prefill: typeof a.radd === 'string' && a.radd ? { radd: a.radd } : null });
                  go('/verktyg/radsla', { replace: true });
                }}
              >
                Öppna Rädslan som bränsle
              </button>
            </div>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => back('/idag')}>Klar</button>
          </div>
        </div>
      )}
    />
  );
}

// ---------- Kväll ----------

export function EveningFlow() {
  const day = useLiveQuery(() => db.days.get(dateKey()), [], null);
  const program = useProgram();
  if (day === null || program === null) return null; // laddar
  const pos = program && program.status === 'aktiv' ? position(program, dateKey()) : undefined;
  const steps: Step[] = [
    ...(program && pos ? [{ type: 'custom' as const, id: 'pelare' }] : []),
    { type: 'text', key: 'bra', fraga: 'Vad gick bra idag?' },
    { type: 'text', key: 'val', fraga: 'När valde du rädsla idag, och när valde du kärlek?' },
    { type: 'text', key: 'tvinga', fraga: 'Var tvingade du något som inte behövde tvingas?' },
    { type: 'text', key: 'paverka', fraga: 'Vad kunde du inte påverka, och hur förhöll du dig till det?' },
    { type: 'text', key: 'tack', fraga: 'En sak du är tacksam för, utan att klamra dig fast vid den.', kort: true },
    { type: 'text', key: 'imorgon', fraga: 'Vad tar du med dig till imorgon?', kort: true }
  ];
  if (day?.virtue) {
    steps.push({
      type: 'choice',
      key: 'dygd',
      fraga: `I morse valde du ${day.virtue.toLowerCase()} som kompass. Hur gick det?`,
      hjalp: 'Ingen poäng. Bara en titt.',
      alternativ: ['Den bar mig en bit', 'Ibland', 'Jag glömde den', 'Svårt idag'],
      fritt: true
    });
  }
  steps.push({ type: 'mood', key: 'humor', fraga: 'Hur känns det nu?' });

  return (
    <FlowRunner
      name="Kväll"
      steps={steps}
      entryType="kvall"
      derive={(a) => ({ mood: typeof a.humor === 'number' ? (a.humor as Entry['mood']) : undefined, title: 'Kväll' })}
      onExit={() => back('/idag')}
      renderCustom={(id, ctx) => (id === 'pelare' && program && pos ? <EveningPillars p={program} next={ctx.next} prev={ctx.prev} /> : null)}
      onFinish={async () => {
        if (!program || !pos) return;
        // Dagboks-pelaren: gjord om både morgon och kväll finns idag.
        const morning = await db.entries.where('date').equals(dateKey()).filter((e) => e.type === 'morgon').count();
        await setPillar(program, pos, 'dagbok', morning > 0 ? 'ja' : 'nej');
      }}
      renderEnd={(a) => <EveningEnd a={a} programMissedJournal={!!program && !!pos} />}
    />
  );
}

/** Pelarloggen som första steg i kvällsgenomgången. */
function EveningPillars({ p, next, prev }: { p: Program; next: () => void; prev: () => void }) {
  const pos = position(p, dateKey())!;
  const log = useDayLog(p, pos);
  const pillars = pillarsForWeek(pos.week, p).filter((x) => x.id !== 'dagbok');
  const missing = pillars.filter((x) => !log?.pillars[x.id]?.s || (log.pillars[x.id].s === 'nej' && !analysisDone(log.analyses[x.id])));
  return (
    <>
      <div className="flow-body" style={{ justifyContent: 'flex-start' }}>
        <h2 className="flow-q" tabIndex={-1}>Ärligt nu.</h2>
        <p className="flow-help">Logga dagens grundpelare. Dagboken räknas när kvällen är klar.</p>
        <PillarChecklist p={p} pos={pos} log={log} onlyEvening />
      </div>
      <div className="flow-actions">
        <button className="btn secondary" onClick={prev}>Avbryt</button>
        <button className="btn" disabled={missing.length > 0} onClick={next}>
          {missing.length ? `${missing.length} kvar` : 'Vidare till kvällen'}
        </button>
      </div>
    </>
  );
}

function EveningEnd({ a, programMissedJournal }: { a: Answers; programMissedJournal?: boolean }) {
  const today = dateKey();
  const morningDone = useLiveQuery(() => db.entries.where('date').equals(today).filter((e) => e.type === 'morgon').count(), [today]);
  const [line] = useState(() => pick(TEXTS.kvallsslut));
  const [relax, setRelax] = useState(false);
  const [sleepLesson, setSleepLesson] = useState<Lesson | undefined>();
  const text = Object.values(a).filter((v) => typeof v === 'string').join(' ');
  const sleepy = containsAny(text, TEXTS.somnord);
  useEffect(() => {
    if (sleepy) lessonById('T6').then(setSleepLesson);
  }, [sleepy]);

  return (
    <div className="stack">
      <p className="flow-q">{line}</p>
      {programMissedJournal && morningDone === 0 && (
        <div className="card clay">
          <p style={{ margin: 0 }}>Morgondagboken saknades idag, så dagboks-pelaren är missad. Gör haverianalysen på Idag.</p>
        </div>
      )}
      {sleepy && sleepLesson && (
        <div className="card soft">
          <div className="muted small">Om sömnen</div>
          <h3>{sleepLesson.titel}</h3>
          <p>{sleepLesson.karna}</p>
          <p className="muted">{sleepLesson.praktik}</p>
          {!relax ? (
            <button className="btn secondary" onClick={() => setRelax(true)}>En minut avslappning</button>
          ) : (
            <>
              <p className="small muted">Andas in genom näsan. Andas ut lite längre. Låt axlarna sjunka på utandningen.</p>
              <Breath count={6} onDone={() => setRelax(false)} />
            </>
          )}
        </div>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => back('/idag')}>God natt</button>
      </div>
    </div>
  );
}
