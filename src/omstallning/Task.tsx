import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { db } from '../lib/db';
import { dateKey } from '../lib/dates';
import { back, go, useRoute } from '../lib/router';
import { setUI } from '../lib/store';
import { isNative } from '../lib/native';
import { toolById } from '../lib/content';
import { Empty, Icon, TopBar, toast } from '../components/ui';
import { addRemoved, completeChallenge, logMinutes, saveLetter, saveTask, updateProgram } from './data';
import { dayDef, pillarsForWeek, position, PROGRAM, weekDef, type Measure, type Program } from './model';
import { MeasureForm, measureComplete, useProgram, WhyBlock } from './shared';
import { useDayLog } from './Daily';

export function TaskPage() {
  const p = useProgram();
  if (p === null) return null;
  const pos = p ? position(p, dateKey()) : undefined;
  if (!p || p.status !== 'aktiv' || !pos) {
    return (
      <div className="page">
        <TopBar fallback="/idag" />
        <Empty text="Ingen uppgift idag." />
      </div>
    );
  }
  return <TaskInner p={p} />;
}

function TaskInner({ p }: { p: Program }) {
  const pos = position(p, dateKey())!;
  const d = dayDef(pos.week, pos.day);
  const log = useDayLog(p, pos);
  const [text, setText] = useState<string | null>(null);
  const [measure, setMeasure] = useState<Measure>(() => (d.matning ? p.measures[d.matning] ?? {} : {}));
  const [letter, setLetter] = useState(p.letter?.text ?? '');
  const [removed, setRemoved] = useState('');
  const resetsToday = useLiveQuery(() => db.resets.where('date').equals(dateKey()).count(), []);
  const tool = toolById(d.verktyg);

  useEffect(() => {
    if (text === null && log !== undefined) setText(log?.task?.reflection ?? '');
  }, [log, text]);

  if (d.extra === 'rapport') {
    return (
      <div className="page">
        <TopBar title={`Dag ${pos.dayNumber}`} fallback="/idag" />
        <h1>{d.titel}</h1>
        <p>{d.uppgift}</p>
        {d.matning && !measureComplete(p.measures[d.matning]) && (
          <>
            <div className="section-title">Mätningen</div>
            <MeasureForm value={measure} onChange={(m) => { setMeasure(m); void updateProgram(p.id, { measures: { ...p.measures, [d.matning!]: m } }); }} />
          </>
        )}
        <div className="section-title">Ditt varför</div>
        <WhyBlock p={p} />
        <button className="btn block" style={{ marginTop: 20 }} disabled={!!d.matning && !measureComplete({ ...p.measures[d.matning], ...measure })} onClick={() => go('/omstallning/rapport')}>
          {log?.task?.done ? 'Visa veckorapporten' : 'Gör veckorapporten'}
        </button>
      </div>
    );
  }

  const canSave = (text ?? '').trim().length > 0 && (d.extra !== 'permanenta' || (p.permanent?.length ?? 0) > 0) && (d.extra !== 'brev' || letter.trim().length > 0);

  return (
    <div className="page">
      <TopBar title={`Dag ${pos.dayNumber} · Vecka ${pos.week}: ${weekDef(pos.week).namn}`} fallback="/idag" />
      <h1>{d.titel}</h1>
      <p style={{ fontSize: '1.08rem' }}>{d.uppgift}</p>

      {tool && (
        <button className="btn secondary block" onClick={() => go(`/verktyg/${tool.id}`)}>
          <Icon name={tool.ikon} size={18} /> Öppna {tool.namn}
        </button>
      )}
      {d.extra === 'timer' && (
        <button className="btn secondary block" onClick={() => go('/omstallning/timer?min=30&fri=1')}>Starta en timer för kroppsskanningen</button>
      )}
      {d.extra === 'livsveckor' && (
        <button className="btn secondary block" onClick={() => go('/omstallning/livsveckor')}>Visa livets veckor</button>
      )}
      {d.extra === 'varderingar' && (
        <button className="btn secondary block" onClick={() => go('/jag/varderingar')}>Öppna Mina värderingar</button>
      )}
      {d.extra === 'reset' && (
        <div className="card soft row">
          <span className="grow">Reset idag: <strong>{resetsToday ?? 0}</strong></span>
          <button className="btn secondary small" onClick={() => setUI({ resetOpen: true })}><RotateCcw size={16} /> Reset</button>
        </div>
      )}
      {d.extra === 'varfor' && (
        <>
          <div className="section-title">Den du var på Dag 0</div>
          <WhyBlock p={p} />
        </>
      )}
      {d.extra === 'borttaget' && (
        <div className="card">
          <div className="muted small" style={{ marginBottom: 6 }}>Det du har tagit bort ur ditt liv</div>
          {p.removed.length === 0 ? <p className="muted">Inget än.</p> : (
            <ul style={{ margin: '0 0 10px', paddingLeft: 20 }}>{p.removed.map((r) => <li key={r}>{r}</li>)}</ul>
          )}
          <div className="row">
            <input className="input" value={removed} onChange={(e) => setRemoved(e.target.value)} placeholder="Lägg till något du tog bort idag" onKeyDown={(e) => { if (e.key === 'Enter') { void addRemoved(p, removed); setRemoved(''); } }} />
            <button className="btn secondary small" onClick={() => { void addRemoved(p, removed); setRemoved(''); }}>Lägg till</button>
          </div>
        </div>
      )}
      {d.extra === 'permanenta' && <PermanentPicker p={p} />}
      {d.extra === 'brev' && (
        <label className="field" style={{ marginTop: 14 }}><span>Brevet (öppnas om sex månader)</span>
          <textarea className="textarea tall" value={letter} onChange={(e) => setLetter(e.target.value)} />
        </label>
      )}

      <label className="field" style={{ marginTop: 18 }}><span className="serif" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>{d.fraga}</span>
        <textarea className="textarea" value={text ?? ''} onChange={(e) => setText(e.target.value)} placeholder="Skriv din reflektion …" />
      </label>
      <p className="muted small">Dagen räknas inte som klar förrän reflektionen är skriven.</p>
      <button
        className="btn block"
        disabled={!canSave}
        onClick={async () => {
          if (d.extra === 'brev') await saveLetter(p, letter);
          const extra = d.extra === 'brev' ? [{ label: 'Brev till framtiden', value: letter }] : d.extra === 'permanenta' ? [{ label: 'Permanenta pelare', value: (p.permanent ?? []).map((id) => PROGRAM.pelare.find((x) => x.id === id)?.namn).join(', ') }] : [];
          await saveTask(p, pos, (text ?? '').trim(), extra);
          toast(`Dag ${pos.dayNumber}: uppgiften är klar.`);
          back('/idag');
        }}
      >
        {log?.task?.done ? 'Spara ändringen' : 'Klar'}
      </button>
    </div>
  );
}

export function PermanentPicker({ p }: { p: Program }) {
  const sel = new Set(p.permanent ?? []);
  const toggle = (id: string) => {
    const next = new Set(sel);
    if (next.has(id)) next.delete(id); else next.add(id);
    void updateProgram(p.id, { permanent: [...next] });
  };
  return (
    <div>
      <div className="section-title">Vilka pelare blir permanenta?</div>
      <p className="muted small">Minst tre rekommenderas. De fortsätter som en enkel daglig checklista, utan veckogränser.</p>
      <div className="option-list">
        {pillarsForWeek(8, p).map((pl) => (
          <button key={pl.id} className="option" aria-pressed={sel.has(pl.id)} onClick={() => toggle(pl.id)}>
            {pl.namn}<small>{pl.text}</small>
          </button>
        ))}
      </div>
      {sel.size > 0 && sel.size < 3 && <p className="muted small">Du har valt {sel.size}. Minst tre rekommenderas.</p>}
    </div>
  );
}

export function ChallengePage() {
  const p = useProgram();
  const [note, setNote] = useState('');
  if (p === null) return null;
  if (!p || p.status !== 'aktiv') return <div className="page"><TopBar fallback="/idag" /><Empty text="Ingen utmaning just nu." /></div>;
  const w = weekDef(p.weekNo);
  return (
    <div className="page">
      <TopBar title={`Vecka ${p.weekNo}: ${w.namn}`} fallback="/idag" />
      <div className="muted small">Veckans stora utmaning</div>
      <h1>{w.utmaning}</h1>
      <p className="muted">{w.tema}</p>
      {p.challengeDone ? (
        <div className="card accent">
          <strong>Klar.</strong>
          {p.challengeNote && <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{p.challengeNote}</p>}
        </div>
      ) : (
        <>
          <label className="field"><span>Hur gick det? (skrivs när den är gjord)</span>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn block" style={{ marginTop: 12 }} disabled={!note.trim()} onClick={async () => { await completeChallenge(p, note.trim()); toast('Utmaningen är klar.'); back('/idag'); }}>
            Utmaningen är gjord
          </button>
        </>
      )}
    </div>
  );
}

// ---------- Meditationstimern ----------

function bell() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 1.6].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 528;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 4);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 4.2);
    });
  } catch {
    /* ljud saknas */
  }
}

const TIMER_NOTIF = 201;

export function TimerPage() {
  const { query } = useRoute();
  const p = useProgram();
  const initial = Number(query.get('min')) || 10;
  const free = query.get('fri') === '1';
  const [minutes, setMinutes] = useState(initial);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [left, setLeft] = useState(initial * 60);
  const [done, setDone] = useState(false);
  const startedAt = useRef<number>(0);
  const pausedLeft = useRef<number | null>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    if (!endAt) return;
    const tick = () => {
      const l = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) void finish();
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [endAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { void wake.current?.release().catch(() => {}); }, []);

  const scheduleNotif = async (at: number) => {
    if (!isNative()) return;
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.schedule({ notifications: [{ id: TIMER_NOTIF, title: 'Min väg', body: 'Tiden är ute.', schedule: { at: new Date(at), allowWhileIdle: true } }] }).catch(() => {});
  };
  const cancelNotif = async () => {
    if (!isNative()) return;
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [{ id: TIMER_NOTIF }] }).catch(() => {});
  };

  const start = async () => {
    const secs = pausedLeft.current ?? minutes * 60;
    if (!startedAt.current) startedAt.current = Date.now();
    const at = Date.now() + secs * 1000;
    pausedLeft.current = null;
    setEndAt(at);
    void scheduleNotif(at);
    try {
      wake.current = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
    } catch { /* inte stöd */ }
  };
  const pause = () => {
    pausedLeft.current = left;
    setEndAt(null);
    void cancelNotif();
  };

  const finish = async () => {
    setEndAt(null);
    setDone(true);
    bell();
    void wake.current?.release().catch(() => {});
    if (free || !p || p.status !== 'aktiv') return;
    const pos = position(p, dateKey());
    if (!pos) return;
    const r = await logMinutes(p, pos, 'meditation', minutes, true);
    toast(r.s === 'ja' ? `Meditation: ${r.total} min idag. Gjort.` : `Meditation: ${r.total} av ${r.req} min.`);
  };

  const stopEarly = async () => {
    void cancelNotif();
    const sat = Math.floor((minutes * 60 - left) / 60);
    setEndAt(null);
    pausedLeft.current = null;
    setLeft(minutes * 60);
    startedAt.current = 0;
    if (sat > 0 && !free && p && p.status === 'aktiv') {
      const pos = position(p, dateKey());
      if (pos) {
        const r = await logMinutes(p, pos, 'meditation', sat, true);
        toast(`${sat} min loggat. ${r.total} av ${r.req} min idag.`);
      }
    }
  };

  const running = endAt !== null;
  const total = minutes * 60;
  const frac = 1 - left / total;
  const R = 110, C = 2 * Math.PI * R;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="page center">
      <TopBar title={free ? 'Timer' : 'Meditation'} fallback="/idag" />
      {done ? (
        <div className="fade-in" style={{ paddingTop: 40 }}>
          <p className="big-line serif" style={{ fontSize: '1.7rem' }}>Tiden är ute.</p>
          <p className="muted">{free ? 'Bra.' : `${minutes} ${minutes === 1 ? 'minut' : 'minuter'}. Det räknas.`}</p>
          <button className="btn" onClick={() => back('/idag')}>Tillbaka</button>
        </div>
      ) : (
        <>
          {!running && pausedLeft.current === null && (
            <div className="row" style={{ justifyContent: 'center', margin: '10px 0 20px' }}>
              <button className="btn secondary small" onClick={() => { const m = Math.max(1, minutes - 5); setMinutes(m); setLeft(m * 60); }}>−5</button>
              <span className="serif" style={{ fontSize: '1.3rem', minWidth: 90 }}>{minutes} min</span>
              <button className="btn secondary small" onClick={() => { const m = minutes + 5; setMinutes(m); setLeft(m * 60); }}>+5</button>
            </div>
          )}
          <svg viewBox="0 0 260 260" width="260" height="260" role="img" aria-label={`${mm}:${ss} kvar`} style={{ margin: '0 auto', display: 'block' }}>
            <circle cx="130" cy="130" r={R} fill="none" stroke="var(--line)" strokeWidth="6" />
            <circle cx="130" cy="130" r={R} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 130 130)" style={{ transition: 'stroke-dashoffset 0.5s linear' }} />
            <text x="130" y="140" textAnchor="middle" fontFamily="var(--serif)" fontSize="40" fill="var(--text)">{mm}:{ss}</text>
          </svg>
          <div className="row" style={{ justifyContent: 'center', marginTop: 24 }}>
            {running ? (
              <button className="btn secondary" onClick={pause}><Pause size={18} /> Paus</button>
            ) : (
              <button className="btn" onClick={start}><Play size={18} /> {pausedLeft.current !== null ? 'Fortsätt' : 'Starta'}</button>
            )}
            {(running || pausedLeft.current !== null) && <button className="btn ghost" onClick={stopEarly}>Avsluta</button>}
          </div>
          <p className="muted small" style={{ marginTop: 22 }}>
            {free ? 'En klocka ringer när tiden är ute.' : 'Minuterna räknas automatiskt till dagens meditation.'}
            {isNative() ? ' Du får en notis om skärmen är låst.' : ' Låt skärmen vara på.'}
          </p>
        </>
      )}
    </div>
  );
}

