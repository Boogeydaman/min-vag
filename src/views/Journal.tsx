import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Search, SlidersHorizontal, Trash2, Shuffle } from 'lucide-react';
import { db } from '../lib/db';
import { addDays, addMonths, dateKey, dayLabel, shortDate, time } from '../lib/dates';
import { ENTRY_TYPE_LABEL, MOODS, moodWord, pick, TEXTS, TOOLS, toolById } from '../lib/content';
import { matchesSearch, parseTags } from '../lib/logic';
import { deleteEntry, lessonById, saveEntry } from '../lib/data';
import { back, go } from '../lib/router';
import { Empty, MoodPicker, Sheet, TopBar, toast } from '../components/ui';
import type { Entry, Lesson, Mood } from '../lib/types';

function entryName(e: Entry) {
  if (e.type === 'omstallning') return e.title ?? 'Omställningen';
  return toolById(e.toolId)?.namn ?? (e.type === 'fritt' ? (e.title && e.title !== 'Fritt' ? e.title : 'Fritt inlägg') : ENTRY_TYPE_LABEL[e.type]);
}

function preview(e: Entry) {
  const t = (e.text ?? '').trim() || e.answers.map((a) => a.value).join(' · ');
  return t.replace(/\s+/g, ' ').trim();
}

export function EntryRow({ e }: { e: Entry }) {
  return (
    <button className="entry" onClick={() => go(`/dagbok/${e.id}`)}>
      <div className="meta">
        <span>{time(e.createdAt)}</span>
        <span className={`tag ${e.type === 'verktyg' ? 'accent' : ''}`}>{entryName(e)}</span>
        {e.mood && <span className="tag">{moodWord(e.mood)}</span>}
        {e.choice && <span className={`tag ${e.choice === 'radsla' ? 'clay' : 'accent'}`}>{e.choice === 'radsla' ? 'rädsla' : 'kärlek'}</span>}
      </div>
      <div className="preview">{preview(e) || <span className="muted">Inget skrivet.</span>}</div>
    </button>
  );
}

interface Filters {
  q: string;
  type: string;
  tool: string;
  mood: string;
  tag: string;
  from: string;
  to: string;
}
const EMPTY: Filters = { q: '', type: '', tool: '', mood: '', tag: '', from: '', to: '' };

export function Journal() {
  const entries = useLiveQuery(() => db.entries.orderBy('createdAt').reverse().toArray(), []);
  const [f, setF] = useState<Filters>(EMPTY);
  const [showFilters, setShowFilters] = useState(false);

  const allTags = useMemo(() => {
    const m = new Map<string, number>();
    entries?.forEach((e) => e.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [entries]);

  const filtered = useMemo(
    () =>
      (entries ?? []).filter(
        (e) =>
          matchesSearch(e, f.q) &&
          (!f.type || e.type === f.type) &&
          (!f.tool || e.toolId === f.tool) &&
          (!f.mood || String(e.mood) === f.mood) &&
          (!f.tag || e.tags.includes(f.tag)) &&
          (!f.from || e.date >= f.from) &&
          (!f.to || e.date <= f.to)
      ),
    [entries, f]
  );

  const groups = useMemo(() => {
    const g: { date: string; items: Entry[] }[] = [];
    for (const e of filtered) {
      const last = g[g.length - 1];
      if (last && last.date === e.date) last.items.push(e);
      else g.push({ date: e.date, items: [e] });
    }
    return g;
  }, [filtered]);

  const activeCount = Object.entries(f).filter(([k, v]) => k !== 'q' && v).length;

  return (
    <div className="page">
      <header className="page-head row">
        <div className="grow">
          <h1>Dagbok</h1>
          <p className="muted" style={{ margin: 0 }}>Allt du har skrivit. Bara för dig.</p>
        </div>
        <button className="btn" onClick={() => go('/dagbok/ny')} aria-label="Nytt inlägg">
          <Plus size={20} /> Skriv
        </button>
      </header>

      <Lookback entries={entries ?? []} />

      <div className="row" style={{ marginTop: 18 }}>
        <label className="search grow">
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder="Sök i dagboken" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Sök i dagboken" />
        </label>
        <button className="icon-btn" onClick={() => setShowFilters(true)} aria-label={`Filter${activeCount ? `, ${activeCount} aktiva` : ''}`} style={activeCount ? { color: 'var(--accent-strong)', background: 'var(--accent-soft)' } : undefined}>
          <SlidersHorizontal size={20} />
        </button>
      </div>
      {activeCount > 0 && (
        <div className="row wrap" style={{ marginTop: 10 }}>
          <span className="muted small">{filtered.length} inlägg</span>
          <button className="btn ghost small" onClick={() => setF({ ...EMPTY, q: f.q })}>Rensa filter</button>
        </div>
      )}

      {entries && entries.length === 0 && <Empty />}
      {entries && entries.length > 0 && filtered.length === 0 && <Empty text="Inget som matchar. Pröva något annat." />}

      {groups.map((g) => (
        <section key={g.date}>
          <h2 className="day-head">{dayLabel(g.date)}</h2>
          <div className="stack">{g.items.map((e) => <EntryRow key={e.id} e={e} />)}</div>
        </section>
      ))}

      <Sheet open={showFilters} onClose={() => setShowFilters(false)} label="Filter">
        <h2>Filter</h2>
        <div className="stack">
          <label className="field">
            <span>Typ</span>
            <select className="select" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              <option value="">Alla</option>
              {Object.entries(ENTRY_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Verktyg</span>
            <select className="select" value={f.tool} onChange={(e) => setF({ ...f, tool: e.target.value })}>
              <option value="">Alla</option>
              {TOOLS.map((t) => <option key={t.id} value={t.id}>{t.namn}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Humör</span>
            <select className="select" value={f.mood} onChange={(e) => setF({ ...f, mood: e.target.value })}>
              <option value="">Alla</option>
              {MOODS.map((m) => <option key={m.v} value={m.v}>{m.ord}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Tagg</span>
            <select className="select" value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })}>
              <option value="">Alla</option>
              {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
            </select>
          </label>
          <div className="row">
            <label className="field grow">
              <span>Från</span>
              <input className="input" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
            </label>
            <label className="field grow">
              <span>Till</span>
              <input className="input" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
            </label>
          </div>
          <div className="row">
            <button className="btn secondary" onClick={() => setF({ ...EMPTY, q: f.q })}>Rensa</button>
            <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => setShowFilters(false)}>Visa {filtered.length}</button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/** ”För en månad sedan / ett år sedan”. Tittar några dagar runt datumet. */
function Lookback({ entries }: { entries: Entry[] }) {
  const today = dateKey();
  const find = (center: string) => {
    for (const d of [0, -1, 1, -2, 2, -3, 3]) {
      const k = addDays(center, d);
      const hit = entries.find((e) => e.date === k && preview(e));
      if (hit) return hit;
    }
    return undefined;
  };
  const year = find(addMonths(today, -12));
  const month = find(addMonths(today, -1));
  const items = [year && { label: 'För ett år sedan', e: year }, month && { label: 'För en månad sedan', e: month }].filter(Boolean) as { label: string; e: Entry }[];
  if (!items.length) return null;
  return (
    <div className="stack">
      {items.map(({ label, e }) => (
        <button key={label} className="card card-link soft" onClick={() => go(`/dagbok/${e.id}`)}>
          <div className="muted small">{label} · {shortDate(e.date)}</div>
          <div className="serif" style={{ fontStyle: 'italic', marginTop: 4 }}>
            ”{preview(e).slice(0, 160)}{preview(e).length > 160 ? ' …' : ''}”
          </div>
        </button>
      ))}
    </div>
  );
}

// ---------- Nytt / redigera ----------

export function EntryEditor({ id, lessonId }: { id?: string; lessonId?: string }) {
  const existing = useLiveQuery(async (): Promise<Entry | undefined> => (id ? await db.entries.get(id) : undefined), [id], null);
  const [lesson, setLesson] = useState<Lesson | undefined>();
  const [text, setText] = useState('');
  const [mood, setMood] = useState<Mood | undefined>();
  const [tags, setTags] = useState('');
  const [prompt, setPrompt] = useState<string | undefined>();
  const [loaded, setLoaded] = useState(!id);
  const [entryId, setEntryId] = useState<string | undefined>(id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (lessonId) lessonById(lessonId).then((l) => { setLesson(l); if (l && !id) setPrompt(l.fraga); });
  }, [lessonId, id]);

  useEffect(() => {
    if (!id || loaded || existing === null) return;
    if (existing) {
      setText(existing.text ?? '');
      setMood(existing.mood);
      setTags(existing.tags.join(', '));
      setPrompt(existing.prompt);
      if (existing.lessonId) lessonById(existing.lessonId).then(setLesson);
    }
    setLoaded(true);
  }, [existing, id, loaded]);

  // Spara automatiskt.
  useEffect(() => {
    if (!loaded) return;
    if (!text.trim() && !mood && !entryId) return;
    const t = setTimeout(async () => {
      const newId = await saveEntry({
        id: entryId,
        type: existing?.type ?? 'fritt',
        text,
        mood,
        tags: parseTags(tags),
        prompt,
        lessonId: lesson?.id ?? existing?.lessonId,
        title: existing?.title ?? (lesson ? lesson.titel : 'Fritt')
      });
      if (!entryId) setEntryId(newId);
    }, 600);
    return () => clearTimeout(t);
  }, [text, mood, tags, prompt, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  if (id && existing === undefined && loaded) {
    return (
      <div className="page">
        <TopBar fallback="/dagbok" />
        <Empty text="Det här inlägget finns inte längre." />
      </div>
    );
  }

  const isStructured = existing && existing.answers.length > 0;

  return (
    <div className="page">
      <TopBar
        title={existing ? `${dayLabel(existing.date)} · ${time(existing.createdAt)}` : 'Nytt inlägg'}
        fallback="/dagbok"
        right={entryId && (
          <button className="icon-btn" onClick={() => setConfirmDelete(true)} aria-label="Radera inlägget">
            <Trash2 size={20} />
          </button>
        )}
      />

      {existing && (
        <div className="row wrap" style={{ marginBottom: 12 }}>
          <span className="tag accent">{entryName(existing)}</span>
          {existing.choice && <span className={`tag ${existing.choice === 'radsla' ? 'clay' : 'accent'}`}>{existing.choice === 'radsla' ? 'valde rädsla' : 'valde kärlek'}</span>}
        </div>
      )}

      {lesson && (
        <button className="card card-link soft" style={{ marginBottom: 14 }} onClick={() => go(`/bibliotek/${lesson.id}`)}>
          <div className="muted small">{lesson.kalla}</div>
          <strong className="serif">{lesson.titel}</strong>
        </button>
      )}

      {isStructured && (
        <div className="card" style={{ marginBottom: 18 }}>
          {existing!.answers.map((a) => (
            <div key={a.key} style={{ marginBottom: 14 }}>
              <div className="muted small">{a.label}</div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{a.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="stack">
        {!isStructured && (
          <div>
            {prompt ? (
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <p className="serif grow" style={{ fontSize: '1.25rem', fontStyle: 'italic', margin: 0 }}>{prompt}</p>
                <button className="icon-btn" onClick={() => setPrompt(pick(TEXTS.reflektionsfragor.filter((q) => q !== prompt)))} aria-label="En annan fråga">
                  <Shuffle size={18} />
                </button>
              </div>
            ) : (
              <button className="btn ghost small" onClick={() => setPrompt(pick(TEXTS.reflektionsfragor))}>
                <Shuffle size={16} /> Ge mig en fråga att skriva om
              </button>
            )}
          </div>
        )}

        <label className="field">
          <span>{isStructured ? 'Lägg till en anteckning' : 'Skriv fritt'}</span>
          <textarea className={`textarea ${isStructured ? '' : 'tall'}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Skriv här …" />
        </label>

        <div>
          <div className="muted small" style={{ marginBottom: 6 }}>Humör (valfritt)</div>
          <MoodPicker value={mood} onChange={setMood} />
        </div>

        <label className="field">
          <span>Taggar (valfritt, separera med komma)</span>
          <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="t.ex. jobb, familj" />
        </label>

        <p className="muted small">Sparas automatiskt.</p>
        <button className="btn block" onClick={() => back('/dagbok')}>Klar</button>
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} label="Radera inlägg">
        <h2>Radera inlägget?</h2>
        <p className="muted">Det går inte att ångra.</p>
        <div className="row">
          <button className="btn secondary" onClick={() => setConfirmDelete(false)}>Behåll</button>
          <button
            className="btn danger"
            style={{ marginLeft: 'auto' }}
            onClick={async () => {
              if (entryId) await deleteEntry(entryId);
              setConfirmDelete(false);
              toast('Inlägget är raderat.');
              back('/dagbok');
            }}
          >
            Radera
          </button>
        </div>
      </Sheet>
    </div>
  );
}

