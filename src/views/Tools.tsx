import { useEffect, useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { TOOLS, toolById, LESSONS } from '../lib/content';
import { FlowRunner, type Answers } from '../tools/FlowRunner';
import { back, go } from '../lib/router';
import { getUI, setUI } from '../lib/store';
import { setVirtue } from '../lib/data';
import { db, uid } from '../lib/db';
import { Icon } from '../components/ui';
import { QuoteBlock } from '../components/LessonCard';

export function ToolsList() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Verktyg</h1>
        <p className="muted">För stunder när livet skaver. En fråga i taget, allt sparas i dagboken.</p>
      </header>
      <button className="card card-link clay" style={{ marginBottom: 16 }} onClick={() => go('/omstallning')}>
        <div className="muted small">Program</div>
        <h3 style={{ margin: '2px 0' }}>Omställningen</h3>
        <p style={{ margin: 0 }}>Åtta veckor. Fasta krav, inga flyktvägar.</p>
      </button>
      <div className="list card" style={{ padding: '4px 16px' }}>
        {TOOLS.map((t, i) => (
          <a key={t.id} href={`#/verktyg/${t.id}`} className="list-item" onClick={(e) => { e.preventDefault(); go(`/verktyg/${t.id}`); }}>
            <span style={{ color: 'var(--accent-strong)' }}><Icon name={t.ikon} /></span>
            <span className="grow">
              <span className="muted small" style={{ marginRight: 6 }}>{i + 1}.</span>
              {t.namn}
              <small>{t.kort}</small>
            </span>
            <ChevronRight size={18} className="muted" aria-hidden />
          </a>
        ))}
        <button className="list-item" onClick={() => setUI({ resetOpen: true })}>
          <span style={{ color: 'var(--accent-strong)' }}><RotateCcw size={22} strokeWidth={1.7} /></span>
          <span className="grow">
            <span className="muted small" style={{ marginRight: 6 }}>15.</span>
            Reset
            <small>Du är alltid i början. Tre andetag.</small>
          </span>
          <ChevronRight size={18} className="muted" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function ToolRun({ id }: { id: string }) {
  const tool = toolById(id);
  const [initial] = useState<Answers | undefined>(() => getUI().prefill ?? undefined);
  useEffect(() => setUI({ prefill: null }), []);
  useEffect(() => {
    if (!tool) go('/verktyg', { replace: true });
  }, [tool]);
  if (!tool) return null;

  const related = (tool.lektioner ?? []).map((lid) => LESSONS.find((l) => l.id === lid)).filter(Boolean);

  return (
    <FlowRunner
      key={id}
      name={tool.namn}
      steps={tool.steg}
      initial={initial}
      entryType="verktyg"
      toolId={tool.id}
      tags={[tool.namn.toLowerCase()]}
      onExit={() => back('/verktyg')}
      onFinish={async (a) => {
        if (tool.effekt === 'dygd' && typeof a.dygd === 'string' && a.dygd) await setVirtue(a.dygd);
        if (tool.effekt === 'riktning') {
          const fields: Record<string, string> = {};
          for (const k of ['alskar', 'tjana', 'tryggt', 'dorrar']) if (typeof a[k] === 'string' && a[k]) fields[k] = a[k] as string;
          if (Object.keys(fields).length) await db.direction.put({ id: uid(), createdAt: Date.now(), fields });
        }
      }}
      renderEnd={() => (
        <div className="stack">
          <QuoteBlock text={tool.avslut.text} av={tool.avslut.av ?? 'Min väg'} />
          <p className="muted">Sparat i dagboken.</p>
          {related.length > 0 && (
            <div>
              <div className="section-title">Läs mer</div>
              <div className="stack">
                {related.map((l) => (
                  <button key={l!.id} className="card card-link soft" onClick={() => go(`/bibliotek/${l!.id}`)}>
                    <strong className="serif">{l!.titel}</strong>
                    <div className="muted small">{l!.kalla}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="row" style={{ marginTop: 18 }}>
            {tool.effekt === 'riktning' && (
              <button className="btn secondary" onClick={() => go('/jag/riktning', { replace: true })}>Se min riktning</button>
            )}
            <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => back('/verktyg')}>Klar</button>
          </div>
        </div>
      )}
    />
  );
}
