import { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, BarChart3, ChevronRight, Compass, Flame, Heart, Info, LifeBuoy, Plus, Settings as Cog, Trash2 } from 'lucide-react';
import { db, getSettings, uid, updateSettings } from '../lib/db';
import { addDays, dateKey, longDate, shortDate } from '../lib/dates';
import { ENTRY_TYPE_LABEL, TEXTS, toolById } from '../lib/content';
import { deleteEverything, exportAll, exportJournalMarkdown, importAll } from '../lib/data';
import { applyReminders, isNative, remindersIcs, saveFile } from '../lib/native';
import { hashPin, newSalt } from '../lib/pin';
import { go } from '../lib/router';
import { Empty, Sheet, TopBar, toast } from '../components/ui';
import { PinPad } from './Lock';
import type { Settings, Value } from '../lib/types';
import { DEFAULT_SETTINGS } from '../lib/types';

declare const __APP_VERSION__: string;

export function MeHome() {
  const days = useLiveQuery(() => db.days.count(), []);
  const links = [
    { to: '/omstallning', icon: <Flame size={22} />, label: 'Omställningen', sub: 'Åtta veckor som förändrar på riktigt' },
    { to: '/jag/riktning', icon: <Compass size={22} />, label: 'Min riktning', sub: 'Det du älskar, och hur du vill tjäna världen' },
    { to: '/jag/varderingar', icon: <Heart size={22} />, label: 'Mina värderingar', sub: 'Med dina egna ord' },
    { to: '/jag/statistik', icon: <BarChart3 size={22} />, label: 'Hur det har gått', sub: 'Mild statistik. Ingen räknar.' },
    { to: '/jag/installningar', icon: <Cog size={22} />, label: 'Inställningar', sub: 'Påminnelser, utseende, backup, PIN' },
    { to: '/jag/om', icon: <Info size={22} />, label: 'Om appen', sub: 'Vad Min väg är, och inte är' },
    { to: '/jag/stod', icon: <LifeBuoy size={22} />, label: 'Om du mår riktigt dåligt', sub: 'Vart du kan vända dig' }
  ];
  return (
    <div className="page">
      <header className="page-head">
        <h1>Jag</h1>
        <p className="muted">
          Välkommen tillbaka.{days ? ` Du har öppnat appen ${days} ${days === 1 ? 'dag' : 'dagar'}.` : ''}
        </p>
      </header>
      <div className="card list" style={{ padding: '4px 16px' }}>
        {links.map((l) => (
          <a key={l.to} href={'#' + l.to} className="list-item" onClick={(e) => { e.preventDefault(); go(l.to); }}>
            <span style={{ color: 'var(--accent-strong)' }}>{l.icon}</span>
            <span className="grow">{l.label}<small>{l.sub}</small></span>
            <ChevronRight size={18} className="muted" aria-hidden />
          </a>
        ))}
      </div>
    </div>
  );
}

// ---------- Min riktning ----------

const DIRECTION_LABELS: Record<string, string> = {
  alskar: 'Det jag älskar så mycket att jag är beredd att lida lite för det',
  tjana: 'Hur jag vill tjäna världen',
  tryggt: 'Det jag gör för att det är tryggt',
  dorrar: 'Det jag skulle göra om jag litade på att dörrar öppnas'
};

export function DirectionPage() {
  const versions = useLiveQuery(() => db.direction.orderBy('createdAt').reverse().toArray(), []);
  const [showHistory, setShowHistory] = useState(false);
  const latest = versions?.[0];
  return (
    <div className="page">
      <TopBar title="Min riktning" fallback="/jag" />
      <h1>Min riktning</h1>
      <p className="muted">Svaren från övningen Min riktning. Gör den gärna en gång i månaden och se hur svaren förändras.</p>
      {!latest && versions && <Empty text="Inget här ännu. Övningen tar en stund, och du kan göra den när du vill." />}
      {latest && (
        <div className="card">
          <div className="muted small" style={{ marginBottom: 10 }}>Senast uppdaterad {shortDate(latest.createdAt)}</div>
          {Object.entries(DIRECTION_LABELS).map(([k, label]) =>
            latest.fields[k] ? (
              <div key={k} style={{ marginBottom: 16 }}>
                <div className="muted small">{label}</div>
                <p className="serif" style={{ fontSize: '1.1rem', whiteSpace: 'pre-wrap', margin: '2px 0 0' }}>{latest.fields[k]}</p>
              </div>
            ) : null
          )}
        </div>
      )}
      <button className="btn block" style={{ marginTop: 18 }} onClick={() => go('/verktyg/riktning')}>
        {latest ? 'Gör övningen igen' : 'Gör övningen'}
      </button>
      {versions && versions.length > 1 && (
        <>
          <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setShowHistory(!showHistory)}>
            {showHistory ? 'Dölj tidigare svar' : `Tidigare svar (${versions.length - 1})`}
          </button>
          {showHistory &&
            versions.slice(1).map((v) => (
              <div key={v.id} className="card soft" style={{ marginTop: 12 }}>
                <div className="muted small" style={{ marginBottom: 8 }}>{longDate(dateKey(v.createdAt))}</div>
                {Object.entries(DIRECTION_LABELS).map(([k, label]) =>
                  v.fields[k] ? (
                    <div key={k} style={{ marginBottom: 10 }}>
                      <div className="muted small">{label}</div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{v.fields[k]}</div>
                    </div>
                  ) : null
                )}
              </div>
            ))}
        </>
      )}
    </div>
  );
}

// ---------- Värderingar ----------

export function ValuesPage() {
  const values = useLiveQuery(() => db.values.orderBy('order').toArray(), []);
  const [editing, setEditing] = useState<Value | null>(null);
  const [name, setName] = useState('');
  const [text, setText] = useState('');

  const open = (v?: Value) => {
    setEditing(v ?? { id: '', name: '', text: '', order: (values?.length ?? 0) + 1, createdAt: Date.now() });
    setName(v?.name ?? '');
    setText(v?.text ?? '');
  };
  const save = async () => {
    if (!editing || !name.trim()) return;
    await db.values.put({ ...editing, id: editing.id || uid(), name: name.trim(), text: text.trim() });
    setEditing(null);
  };
  const move = async (i: number, d: -1 | 1) => {
    if (!values) return;
    const a = values[i], b = values[i + d];
    if (!a || !b) return;
    await db.values.bulkPut([{ ...a, order: b.order }, { ...b, order: a.order }]);
  };
  const used = new Set((values ?? []).map((v) => v.name.toLowerCase()));

  return (
    <div className="page">
      <TopBar title="Mina värderingar" fallback="/jag" />
      <h1>Mina värderingar</h1>
      <p className="muted">Vad är viktigt för dig? Välj några och formulera dem med dina egna ord.</p>

      <div className="stack" style={{ marginTop: 14 }}>
        {values?.map((v, i) => (
          <div key={v.id} className="card row" style={{ alignItems: 'flex-start' }}>
            <button className="grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => open(v)}>
              <h3 style={{ marginBottom: 2 }}>{v.name}</h3>
              {v.text ? <p className="muted" style={{ margin: 0 }}>{v.text}</p> : <p className="muted small" style={{ margin: 0 }}>Tryck för att skriva vad den betyder för dig.</p>}
            </button>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Flytta ${v.name} upp`}><ArrowUp size={18} /></button>
              <button className="icon-btn" disabled={i === values.length - 1} onClick={() => move(i, 1)} aria-label={`Flytta ${v.name} ner`}><ArrowDown size={18} /></button>
            </div>
          </div>
        ))}
        {values && values.length === 0 && <Empty />}
        <button className="btn secondary" onClick={() => open()}><Plus size={18} /> Egen värdering</button>
      </div>

      <div className="section-title">Förslag</div>
      <div className="chips">
        {TEXTS.forslagsvarderingar.filter((s) => !used.has(s.toLowerCase())).map((s) => (
          <button key={s} className="chip" onClick={() => { open(); setName(s); }}>{s}</button>
        ))}
      </div>

      <Sheet open={!!editing} onClose={() => setEditing(null)} label="Värdering">
        <div className="stack">
          <label className="field"><span>Värdering</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field"><span>Vad betyder den för dig? (egna ord)</span>
            <textarea className="textarea short" value={text} onChange={(e) => setText(e.target.value)} placeholder="t.ex. Att säga som det är, även när det är obekvämt." />
          </label>
          <div className="row">
            {editing?.id && (
              <button className="icon-btn" onClick={async () => { await db.values.delete(editing.id); setEditing(null); }} aria-label="Ta bort värderingen">
                <Trash2 size={20} />
              </button>
            )}
            <button className="btn" style={{ marginLeft: 'auto' }} disabled={!name.trim()} onClick={save}>Spara</button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

// ---------- Statistik ----------

export function StatsPage() {
  const data = useLiveQuery(async () => {
    const [days, entries, resets] = await Promise.all([db.days.toArray(), db.entries.toArray(), db.resets.toArray()]);
    return { days, entries, resets };
  }, []);

  const s = useMemo(() => {
    if (!data) return null;
    const today = dateKey();
    const choices = [
      ...data.entries.filter((e) => e.choice).map((e) => e.choice!),
      ...data.resets.filter((r) => r.choice).map((r) => r.choice!)
    ];
    const love = choices.filter((c) => c === 'karlek').length;
    const fear = choices.length - love;
    const tagCount = new Map<string, number>();
    for (const e of data.entries) {
      const label = toolById(e.toolId)?.namn ?? ENTRY_TYPE_LABEL[e.type];
      tagCount.set(label, (tagCount.get(label) ?? 0) + 1);
      for (const t of e.tags) if (!toolById(e.toolId) || t !== label.toLowerCase()) tagCount.set('#' + t, (tagCount.get('#' + t) ?? 0) + 1);
    }
    const topTags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    // Humör per dag, senaste 30 dagarna.
    const moodByDay: { date: string; mood?: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = addDays(today, -i);
      const ms = data.entries.filter((e) => e.date === d && e.mood).map((e) => e.mood!);
      moodByDay.push({ date: d, mood: ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : undefined });
    }
    const resetsToday = data.resets.filter((r) => r.date === today).length;
    return { daysOpened: data.days.length, entries: data.entries.length, love, fear, topTags, moodByDay, resetsToday, totalResets: data.resets.length };
  }, [data]);

  if (!s) return null;
  const total = s.love + s.fear;

  return (
    <div className="page">
      <TopBar title="Hur det har gått" fallback="/jag" />
      <h1>Välkommen tillbaka.</h1>
      <p className="muted">Inga streaks, inga poäng. Bara en mild titt på hur det har sett ut.</p>

      <div className="stat-grid" style={{ marginTop: 16 }}>
        <div className="stat"><div className="n">{s.daysOpened}</div><div className="l">dagar med appen</div></div>
        <div className="stat"><div className="n">{s.entries}</div><div className="l">inlägg i dagboken</div></div>
      </div>

      {s.resetsToday > 0 && (
        <div className="card accent" style={{ marginTop: 14 }}>
          Du tryckte på reset {s.resetsToday === 1 ? 'en gång' : `${s.resetsToday} gånger`} idag. Bra.
        </div>
      )}

      <div className="section-title">Kärlek eller rädsla</div>
      {total === 0 ? (
        <p className="muted">När du har valt några morgnar syns det här.</p>
      ) : (
        <div className="card">
          <div className="bar" aria-hidden><div style={{ width: `${(s.love / total) * 100}%` }} /></div>
          <p style={{ margin: '10px 0 0' }}>
            Du har valt kärlek {s.love} {s.love === 1 ? 'gång' : 'gånger'} och rädsla {s.fear} {s.fear === 1 ? 'gång' : 'gånger'}.{' '}
            <span className="muted">Båda är okej att välja. Att se valet är det viktiga.</span>
          </p>
        </div>
      )}

      <div className="section-title">Humör, senaste 30 dagarna</div>
      <div className="card"><MoodChart points={s.moodByDay} /></div>

      <div className="section-title">Det du oftast återvänder till</div>
      {s.topTags.length === 0 ? (
        <p className="muted">Tomt här ännu. Det är helt okej.</p>
      ) : (
        <div className="chips">
          {s.topTags.map(([t, n]) => <span key={t} className="tag" style={{ fontSize: '0.92rem', padding: '6px 12px' }}>{t} · {n}</span>)}
        </div>
      )}
    </div>
  );
}

function MoodChart({ points }: { points: { date: string; mood?: number }[] }) {
  const W = 320, H = 140, P = 22;
  const withMood = points.map((p, i) => ({ ...p, i })).filter((p) => p.mood !== undefined);
  if (withMood.length === 0) return <p className="muted" style={{ margin: 0 }}>När du anger humör i dagboken eller på kvällen visas en kurva här.</p>;
  const x = (i: number) => P + (i / (points.length - 1)) * (W - P * 2);
  const y = (m: number) => H - P - ((m - 1) / 4) * (H - P * 2);
  const path = withMood.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.mood!).toFixed(1)}`).join(' ');
  const area = `${path} L${x(withMood[withMood.length - 1].i)},${H - P} L${x(withMood[0].i)},${H - P} Z`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Humörkurva med ${withMood.length} dagar`}>
      {[1, 3, 5].map((m) => <line key={m} className="grid" x1={P} x2={W - P} y1={y(m)} y2={y(m)} />)}
      <text x={2} y={y(5) + 3}>ljus</text>
      <text x={2} y={y(1) + 3}>tung</text>
      {withMood.length > 1 && <path className="area" d={area} />}
      {withMood.length > 1 && <path className="line" d={path} />}
      {withMood.map((p) => <circle key={p.i} cx={x(p.i)} cy={y(p.mood!)} r={3} fill="var(--accent)" />)}
    </svg>
  );
}

// ---------- Inställningar ----------

export function SettingsPage() {
  const settings = useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmImport, setConfirmImport] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [wipeText, setWipeText] = useState('');
  const [pinMode, setPinMode] = useState<null | 'set' | 'confirm'>(null);
  const [firstPin, setFirstPin] = useState('');
  const [reminderStatus, setReminderStatus] = useState('');

  const save = async (patch: Partial<Settings>) => {
    await updateSettings(patch);
    if ('remindersOn' in patch || 'morningTime' in patch || 'eveningTime' in patch) {
      const next = { ...settings, ...patch };
      try {
        const st = await applyReminders(next.remindersOn, next.morningTime, next.eveningTime);
        setReminderStatus(st);
        if (st === 'nekad') toast('Notiser är avstängda för appen i telefonens inställningar.');
      } catch {
        toast('Påminnelserna kunde inte ställas in.');
      }
    }
  };

  const doExport = async () => {
    await saveFile(`min-vag-backup-${dateKey()}.json`, await exportAll(), 'application/json');
    toast('Backup skapad.');
  };
  const doMarkdown = async () => {
    await saveFile(`min-vag-dagbok-${dateKey()}.md`, await exportJournalMarkdown(), 'text/markdown');
  };
  const onFile = async (f?: File) => {
    if (!f) return;
    setConfirmImport(await f.text());
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="page">
      <TopBar title="Inställningar" fallback="/jag" />
      <h1>Inställningar</h1>

      <div className="section-title">Påminnelser</div>
      <div className="card stack">
        <label className="switch">
          <span>Påminn mig morgon och kväll</span>
          <input type="checkbox" checked={settings.remindersOn} onChange={(e) => save({ remindersOn: e.target.checked })} />
        </label>
        <div className="row">
          <label className="field grow"><span>Morgon</span>
            <input className="input" type="time" value={settings.morningTime} onChange={(e) => e.target.value && save({ morningTime: e.target.value })} />
          </label>
          <label className="field grow"><span>Kväll</span>
            <input className="input" type="time" value={settings.eveningTime} onChange={(e) => e.target.value && save({ eveningTime: e.target.value })} />
          </label>
        </div>
        {!isNative() && (
          <div className="muted small">
            <p>I webbläsaren kan appen inte väcka dig med en notis när den är stängd. Lägg i stället påminnelserna i din kalender, eller använd Android-appen.</p>
            <button className="btn secondary small" onClick={() => saveFile('min-vag-paminnelser.ics', remindersIcs(settings.morningTime, settings.eveningTime), 'text/calendar')}>
              Lägg till i kalendern
            </button>
          </div>
        )}
        {isNative() && reminderStatus === 'pa' && <p className="muted small" style={{ margin: 0 }}>Påminnelserna är inställda.</p>}
      </div>

      <div className="section-title">Utseende</div>
      <div className="card stack">
        <div>
          <div className="muted small" style={{ marginBottom: 6 }}>Läge</div>
          <div className="chips">
            {([['auto', 'Som telefonen'], ['ljust', 'Ljust'], ['morkt', 'Mörkt']] as const).map(([v, l]) => (
              <button key={v} className="chip" aria-pressed={settings.theme === v} onClick={() => save({ theme: v })}>{l}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="muted small" style={{ marginBottom: 6 }}>Textstorlek</div>
          <div className="chips">
            {([['normal', 'Normal'], ['stor', 'Stor'], ['storre', 'Större']] as const).map(([v, l]) => (
              <button key={v} className="chip" aria-pressed={settings.textSize === v} onClick={() => save({ textSize: v })}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="section-title">PIN-lås</div>
      <div className="card">
        {settings.pinHash ? (
          <div className="row">
            <span className="grow">PIN-lås är på.</span>
            <button className="btn secondary small" onClick={() => save({ pinHash: undefined, pinSalt: undefined }).then(() => toast('PIN-låset är avstängt.'))}>Stäng av</button>
          </div>
        ) : (
          <div className="row">
            <span className="grow muted">Lås appen med en kod när du öppnar den.</span>
            <button className="btn secondary small" onClick={() => setPinMode('set')}>Välj PIN</button>
          </div>
        )}
        <p className="muted small" style={{ margin: '10px 0 0' }}>Låset skyddar mot nyfikna blickar. Glömmer du koden kan du inte öppna appen utan att radera den, så gör gärna en backup först.</p>
      </div>

      <div className="section-title">Din data</div>
      <div className="card stack">
        <p className="muted small" style={{ margin: 0 }}>Allt sparas bara på den här enheten. Gör en backup då och då, och särskilt innan du byter telefon.</p>
        <button className="btn secondary block" onClick={doExport}>Exportera backup (JSON)</button>
        <button className="btn secondary block" onClick={() => fileRef.current?.click()}>Importera backup</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button className="btn secondary block" onClick={doMarkdown}>Exportera dagboken som text (Markdown)</button>
        <hr className="soft" style={{ margin: '6px 0' }} />
        <button className="btn danger block" onClick={() => { setWipeText(''); setConfirmWipe(true); }}>Radera all data</button>
      </div>

      <p className="muted small center" style={{ marginTop: 28 }}>Min väg · version {__APP_VERSION__}</p>

      <Sheet open={!!confirmImport} onClose={() => setConfirmImport(null)} label="Importera backup">
        <h2>Ersätta allt med backupen?</h2>
        <p className="muted">Det som finns i appen nu ersätts av innehållet i filen. Gör gärna en export först om du vill spara det nuvarande.</p>
        <div className="row">
          <button className="btn secondary" onClick={() => setConfirmImport(null)}>Avbryt</button>
          <button className="btn" style={{ marginLeft: 'auto' }} onClick={async () => {
            try {
              const r = await importAll(confirmImport!);
              toast(`Klart. ${r.entries} inlägg importerade.`);
              const s = await getSettings();
              await applyReminders(s.remindersOn, s.morningTime, s.eveningTime).catch(() => {});
            } catch (err) {
              toast(err instanceof Error ? err.message : 'Filen kunde inte läsas.');
            }
            setConfirmImport(null);
          }}>Ersätt</button>
        </div>
      </Sheet>

      <Sheet open={confirmWipe} onClose={() => setConfirmWipe(false)} label="Radera all data">
        <h2>Radera all data?</h2>
        <p>Alla dagboksinlägg, egna kort, favoriter, värderingar, din riktning och inställningar försvinner från den här enheten. Det går inte att ångra.</p>
        <label className="field"><span>Skriv RADERA för att bekräfta</span>
          <input className="input" value={wipeText} onChange={(e) => setWipeText(e.target.value)} autoComplete="off" />
        </label>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn secondary" onClick={() => setConfirmWipe(false)}>Avbryt</button>
          <button className="btn danger" style={{ marginLeft: 'auto' }} disabled={wipeText.trim().toUpperCase() !== 'RADERA'} onClick={async () => {
            await applyReminders(false, '', '').catch(() => {});
            await deleteEverything();
            window.location.hash = '/idag';
            window.location.reload();
          }}>Radera allt</button>
        </div>
      </Sheet>

      <Sheet open={!!pinMode} onClose={() => { setPinMode(null); setFirstPin(''); }} label="Välj PIN">
        <PinPad
          key={pinMode ?? 'x'}
          title={pinMode === 'confirm' ? 'Skriv koden igen' : 'Välj en kod med fyra siffror'}
          onComplete={async (pin) => {
            if (pinMode === 'set') {
              setFirstPin(pin);
              setPinMode('confirm');
              return true;
            }
            if (pin !== firstPin) {
              toast('Koderna var inte lika. Börja om.');
              setPinMode('set');
              setFirstPin('');
              return false;
            }
            const salt = newSalt();
            await save({ pinHash: await hashPin(pin, salt), pinSalt: salt });
            setPinMode(null);
            setFirstPin('');
            toast('PIN-låset är på.');
            return true;
          }}
        />
      </Sheet>
    </div>
  );
}

// ---------- Om ----------

export function AboutPage() {
  return (
    <div className="page">
      <TopBar title="Om appen" fallback="/jag" />
      <h1>Om Min väg</h1>
      <p>Min väg är en plats att vända sig till varje dag för lugn, riktning och ett bättre liv. Den bygger på idéer från stoicismen, taoismen, Jim Carrey, Charles Bukowski och George Carlin, sammanfattade och fritt översatta.</p>
      <p>Den röda tråden: Varje dag väljer du mellan kärlek och rädsla. Du gör det du kan påverka, släpper det du inte kan påverka, slutar tvinga och är ärligt dig själv.</p>
      <div className="section-title">Det här är inte vård</div>
      <p>Min väg är inte terapi och ersätter inte vård. Den kan vara ett stöd i vardagen, men om du mår dåligt länge eller mycket är det värt att prata med någon. <a href="#/jag/stod">Här finns kontaktvägar.</a></p>
      <div className="section-title">Din data</div>
      <p>Allt du skriver stannar på din enhet. Det finns inget konto, ingen server, inga analysverktyg och ingen spårning. Det betyder också att ingen annan kan återställa din data, så gör gärna en backup under Inställningar.</p>
      <div className="section-title">Citat</div>
      <p className="muted">Citat från Marcus Aurelius, Seneca, Epiktetos, Lao Tzu och Zhuangzi återges i fri svensk översättning. Övriga lärdomar är egna sammanfattningar av idéerna.</p>
    </div>
  );
}

export function SupportPage() {
  return (
    <div className="page">
      <TopBar title="Om du mår riktigt dåligt" fallback="/jag" />
      <h1>Om du mår riktigt dåligt</h1>
      <p className="serif" style={{ fontSize: '1.15rem' }}>Du behöver inte klara det här ensam. Det finns människor som vill lyssna, dygnet runt.</p>
      <div className="stack" style={{ marginTop: 18 }}>
        <a className="card card-link" href="tel:112" style={{ textDecoration: 'none', color: 'inherit' }}>
          <h3>112</h3>
          <p style={{ margin: 0 }}>Vid akut fara för dig själv eller någon annan. Ring direkt.</p>
        </a>
        <a className="card card-link" href="tel:90101" style={{ textDecoration: 'none', color: 'inherit' }}>
          <h3>Självmordslinjen 90101</h3>
          <p style={{ margin: 0 }}>Mind Självmordslinjen. Telefon och chatt, för dig som har tankar på att ta ditt liv eller oroar dig för någon annan.</p>
        </a>
        <a className="card card-link" href="https://mind.se" target="_blank" rel="noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
          <h3>Chatta med Självmordslinjen</h3>
          <p style={{ margin: 0 }}>Chatten finns på mind.se.</p>
        </a>
        <a className="card card-link" href="tel:1177" style={{ textDecoration: 'none', color: 'inherit' }}>
          <h3>1177 Vårdguiden</h3>
          <p style={{ margin: 0 }}>Sjukvårdsrådgivning dygnet runt. De kan hjälpa dig vidare till rätt vård.</p>
        </a>
      </div>
      <p className="muted small" style={{ marginTop: 22 }}>Uppgifterna kontrollerades december 2026. Om ett nummer inte fungerar: ring 112.</p>
    </div>
  );
}
