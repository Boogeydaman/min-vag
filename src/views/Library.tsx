import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Heart, PenLine, Plus, Search, Trash2, Pencil } from 'lucide-react';
import { db, uid } from '../lib/db';
import { LESSONS, SOURCES, THEMES, toolById } from '../lib/content';
import { normalize } from '../lib/logic';
import { back, go } from '../lib/router';
import { Empty, Icon, Sheet, TopBar, toast } from '../components/ui';
import { FavButton, QuoteBlock } from '../components/LessonCard';
import type { Lesson } from '../lib/types';

export function Library() {
  const custom = useLiveQuery(() => db.customLessons.orderBy('createdAt').toArray(), []);
  const favs = useLiveQuery(() => db.favorites.toArray(), []);
  const [theme, setTheme] = useState('');
  const [source, setSource] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [q, setQ] = useState('');

  const all = useMemo(() => [...LESSONS, ...(custom ?? [])], [custom]);
  const favSet = useMemo(() => new Set((favs ?? []).map((f) => f.id)), [favs]);
  const sources = useMemo(() => [...SOURCES, ...((custom ?? []).length ? ['Egna'] : [])], [custom]);

  const list = all.filter((l) => {
    if (theme && !l.teman.includes(theme)) return false;
    if (source === 'Egna' ? !l.egen : source && l.kalla !== source) return false;
    if (onlyFav && !favSet.has(l.id)) return false;
    if (q.trim()) {
      const hay = normalize([l.titel, l.karna, l.forklaring, l.kalla, l.citat?.text ?? ''].join(' '));
      if (!normalize(q).split(' ').every((w) => hay.includes(w))) return false;
    }
    return true;
  });

  return (
    <div className="page">
      <header className="page-head row">
        <div className="grow">
          <h1>Bibliotek</h1>
          <p className="muted" style={{ margin: 0 }}>{all.length} lärdomar från fem traditioner, och dina egna.</p>
        </div>
        <button className="btn secondary" onClick={() => go('/bibliotek/nytt')} aria-label="Lägg till eget kort">
          <Plus size={18} /> Eget
        </button>
      </header>

      <label className="search">
        <Search size={18} aria-hidden />
        <input className="input" type="search" placeholder="Sök" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sök i biblioteket" />
      </label>

      <div className="section-title">Tema</div>
      <div className="chips scroll" role="group" aria-label="Tema">
        <button className="chip" aria-pressed={!theme} onClick={() => setTheme('')}>Alla</button>
        {THEMES.map((t) => (
          <button key={t} className="chip" aria-pressed={theme === t} onClick={() => setTheme(theme === t ? '' : t)}>{t}</button>
        ))}
      </div>
      <div className="section-title">Källa</div>
      <div className="chips scroll" role="group" aria-label="Källa">
        <button className="chip" aria-pressed={!source && !onlyFav} onClick={() => { setSource(''); setOnlyFav(false); }}>Alla</button>
        <button className="chip" aria-pressed={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>
          <Heart size={14} style={{ verticalAlign: '-2px' }} /> Favoriter
        </button>
        {sources.map((s) => (
          <button key={s} className="chip" aria-pressed={source === s} onClick={() => setSource(source === s ? '' : s)}>{s}</button>
        ))}
      </div>

      <div className="lesson-grid" style={{ marginTop: 20 }}>
        {list.map((l) => (
          <button key={l.id} className="card card-link lesson-item" onClick={() => go(`/bibliotek/${l.id}`)}>
            <div className="row" style={{ marginBottom: 6 }}>
              <span className="tag accent">{l.egen ? 'Eget' : l.kalla}</span>
              {favSet.has(l.id) && <Heart size={14} fill="currentColor" style={{ color: 'var(--clay)' }} aria-label="Favorit" />}
            </div>
            <h3>{l.titel}</h3>
            <p>{l.karna}</p>
          </button>
        ))}
        {list.length === 0 && <Empty text={onlyFav ? 'Inga favoriter här ännu. Tryck på hjärtat på ett kort du vill återvända till.' : 'Inget som matchar.'} />}
      </div>
    </div>
  );
}

export function LessonDetail({ id }: { id: string }) {
  const custom = useLiveQuery(() => db.customLessons.get(id), [id], null);
  const lesson = LESSONS.find((l) => l.id === id) ?? custom ?? undefined;
  const [confirm, setConfirm] = useState(false);

  if (custom === null && !LESSONS.find((l) => l.id === id)) return null;
  if (!lesson) {
    return (
      <div className="page">
        <TopBar fallback="/bibliotek" />
        <Empty text="Kortet finns inte längre." />
      </div>
    );
  }
  const tool = toolById(lesson.verktyg);

  return (
    <div className="page">
      <TopBar
        title={lesson.egen ? 'Eget kort' : lesson.kalla}
        fallback="/bibliotek"
        right={
          <>
            {lesson.egen && (
              <>
                <button className="icon-btn" onClick={() => go(`/bibliotek/redigera/${lesson.id}`)} aria-label="Redigera"><Pencil size={20} /></button>
                <button className="icon-btn" onClick={() => setConfirm(true)} aria-label="Radera"><Trash2 size={20} /></button>
              </>
            )}
            <FavButton id={lesson.id} />
          </>
        }
      />
      <article className="fade-up">
        <div className="row wrap" style={{ marginBottom: 10 }}>
          {lesson.teman.map((t) => <span key={t} className="tag">{t}</span>)}
        </div>
        <h1 style={{ marginBottom: 14 }}>{lesson.titel}</h1>
        <p style={{ fontSize: '1.08rem' }}>{lesson.karna}</p>
        {lesson.citat && <QuoteBlock {...lesson.citat} />}
        {lesson.forklaring && (
          <>
            <div className="section-title">Mer om detta</div>
            <p>{lesson.forklaring}</p>
          </>
        )}
        {lesson.extraCitat && <QuoteBlock {...lesson.extraCitat} />}
        {lesson.praktik && (
          <>
            <div className="section-title">Att öva</div>
            <div className="card soft"><p style={{ margin: 0 }}>{lesson.praktik}</p></div>
          </>
        )}
        {lesson.fraga && (
          <>
            <div className="section-title">Att fundera på</div>
            <p className="serif" style={{ fontSize: '1.25rem', fontStyle: 'italic', color: 'var(--accent-strong)' }}>{lesson.fraga}</p>
          </>
        )}
        <div className="stack" style={{ marginTop: 22 }}>
          <button className="btn block" onClick={() => go(`/dagbok/ny?lektion=${lesson.id}`)}>
            <PenLine size={18} /> Skriv om det
          </button>
          {tool && (
            <button className="btn secondary block" onClick={() => go(`/verktyg/${tool.id}`)}>
              <Icon name={tool.ikon} size={18} /> {tool.namn}
            </button>
          )}
        </div>
        <p className="muted small" style={{ marginTop: 22 }}>Källa: {lesson.kalla}</p>
      </article>

      <Sheet open={confirm} onClose={() => setConfirm(false)} label="Radera kort">
        <h2>Radera ditt kort?</h2>
        <p className="muted">Det går inte att ångra.</p>
        <div className="row">
          <button className="btn secondary" onClick={() => setConfirm(false)}>Behåll</button>
          <button className="btn danger" style={{ marginLeft: 'auto' }} onClick={async () => {
            await db.customLessons.delete(lesson.id);
            await db.favorites.delete(lesson.id);
            toast('Kortet är raderat.');
            back('/bibliotek');
          }}>Radera</button>
        </div>
      </Sheet>
    </div>
  );
}

export function LessonEditor({ id }: { id?: string }) {
  const [l, setL] = useState<Lesson>({
    id: '', titel: '', teman: [], kalla: 'Egen', karna: '', forklaring: '', praktik: '', fraga: '', egen: true
  });
  const [quote, setQuote] = useState({ text: '', av: '' });

  useEffect(() => {
    if (!id) return;
    db.customLessons.get(id).then((x) => {
      if (x) {
        setL(x);
        if (x.citat) setQuote(x.citat);
      }
    });
  }, [id]);

  const set = (patch: Partial<Lesson>) => setL((cur) => ({ ...cur, ...patch }));
  const toggleTheme = (t: string) => set({ teman: l.teman.includes(t) ? l.teman.filter((x) => x !== t) : [...l.teman, t] });

  const save = async () => {
    const lesson: Lesson = {
      ...l,
      id: l.id || 'egen-' + uid(),
      egen: true,
      createdAt: l.createdAt ?? Date.now(),
      kalla: l.kalla.trim() || 'Egen',
      citat: quote.text.trim() ? { text: quote.text.trim(), av: quote.av.trim() || 'Okänd' } : undefined
    };
    await db.customLessons.put(lesson);
    toast('Sparat i biblioteket.');
    go(`/bibliotek/${lesson.id}`, { replace: true });
  };

  return (
    <div className="page">
      <TopBar title={id ? 'Redigera kort' : 'Nytt eget kort'} fallback="/bibliotek" />
      <div className="stack">
        <label className="field"><span>Titel</span>
          <input className="input" value={l.titel} onChange={(e) => set({ titel: e.target.value })} placeholder="Vad vill du komma ihåg?" />
        </label>
        <label className="field"><span>Kärna (2–3 meningar)</span>
          <textarea className="textarea short" value={l.karna} onChange={(e) => set({ karna: e.target.value })} />
        </label>
        <label className="field"><span>Citat (valfritt)</span>
          <textarea className="textarea short" value={quote.text} onChange={(e) => setQuote({ ...quote, text: e.target.value })} />
        </label>
        {quote.text && (
          <label className="field"><span>Vem sa det?</span>
            <input className="input" value={quote.av} onChange={(e) => setQuote({ ...quote, av: e.target.value })} />
          </label>
        )}
        <label className="field"><span>Längre förklaring (valfritt)</span>
          <textarea className="textarea" value={l.forklaring} onChange={(e) => set({ forklaring: e.target.value })} />
        </label>
        <label className="field"><span>Att öva (valfritt)</span>
          <textarea className="textarea short" value={l.praktik} onChange={(e) => set({ praktik: e.target.value })} />
        </label>
        <label className="field"><span>Reflektionsfråga (valfritt)</span>
          <input className="input" value={l.fraga} onChange={(e) => set({ fraga: e.target.value })} />
        </label>
        <label className="field"><span>Källa</span>
          <input className="input" value={l.kalla} onChange={(e) => set({ kalla: e.target.value })} />
        </label>
        <div>
          <div className="muted small" style={{ marginBottom: 6 }}>Tema</div>
          <div className="chips">
            {THEMES.map((t) => (
              <button key={t} className="chip" aria-pressed={l.teman.includes(t)} onClick={() => toggleTheme(t)}>{t}</button>
            ))}
          </div>
        </div>
        <button className="btn block" disabled={!l.titel.trim() || !l.karna.trim()} onClick={save}>Spara</button>
      </div>
    </div>
  );
}
