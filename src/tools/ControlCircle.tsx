import { useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { linesOf } from '../lib/logic';

export type Side = 'osorterat' | 'kan' | 'kanInte';
export interface CItem {
  id: string;
  text: string;
  side: Side;
  steg?: string;
  slappt?: boolean;
}

export function controlToAnswers(items: CItem[]) {
  const kan = items.filter((i) => i.side === 'kan');
  const inte = items.filter((i) => i.side === 'kanInte');
  const out: { key: string; label: string; value: string }[] = [];
  if (kan.length)
    out.push({
      key: 'kan',
      label: 'Kan påverka',
      value: kan.map((i) => `• ${i.text}${i.steg ? ` – första steg: ${i.steg}` : ''}`).join('\n')
    });
  if (inte.length)
    out.push({
      key: 'kanInte',
      label: 'Kan inte påverka',
      value: inte.map((i) => `• ${i.text}${i.slappt ? ' (släppt)' : ''}`).join('\n')
    });
  return out;
}

const NEXT: Record<Side, Side> = { osorterat: 'kan', kan: 'kanInte', kanInte: 'kan' };
let counter = 0;
const newId = () => `c${Date.now().toString(36)}${counter++}`;

export function initialItems(text: string): CItem[] {
  return linesOf(text).map((t) => ({ id: newId(), text: t, side: 'osorterat' as Side }));
}

export function ControlCircle({
  items,
  onChange,
  onDone,
  onBack
}: {
  items: CItem[];
  onChange: (items: CItem[]) => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [phase, setPhase] = useState<'sortera' | 'steg' | 'slapp'>('sortera');
  const [draft, setDraft] = useState('');
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const [hover, setHover] = useState<Side | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  const by = useMemo(
    () => ({
      osorterat: items.filter((i) => i.side === 'osorterat'),
      kan: items.filter((i) => i.side === 'kan'),
      kanInte: items.filter((i) => i.side === 'kanInte')
    }),
    [items]
  );

  const update = (id: string, patch: Partial<CItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const zoneAt = (x: number, y: number): Side | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const z = (el as HTMLElement).dataset?.zone as Side | undefined;
      if (z) return z;
    }
    return null;
  };

  const bubble = (i: CItem) => {
    const isDrag = drag?.id === i.id;
    const label =
      i.side === 'osorterat' ? 'osorterad' : i.side === 'kan' ? 'kan påverka' : 'kan inte påverka';
    return (
      <button
        key={i.id}
        type="button"
        className={`bubble ${i.side === 'kan' ? 'can' : i.side === 'kanInte' ? 'cannot' : ''} ${isDrag && drag.moved ? 'dragging' : ''}`}
        style={isDrag && drag.moved ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
        aria-label={`${i.text}, ${label}. Tryck för att flytta.`}
        onPointerDown={(e) => {
          try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          } catch {
            /* utan capture fungerar det ändå, bara lite mindre stabilt */
          }
          start.current = { x: e.clientX, y: e.clientY };
          setDrag({ id: i.id, dx: 0, dy: 0, moved: false });
        }}
        onPointerMove={(e) => {
          if (!start.current || drag?.id !== i.id) return;
          const dx = e.clientX - start.current.x;
          const dy = e.clientY - start.current.y;
          const moved = drag.moved || Math.hypot(dx, dy) > 8;
          setDrag({ id: i.id, dx, dy, moved });
          if (moved) setHover(zoneAt(e.clientX, e.clientY));
        }}
        onPointerUp={(e) => {
          if (drag?.id === i.id) {
            if (!drag.moved) update(i.id, { side: NEXT[i.side] });
            else {
              const z = zoneAt(e.clientX, e.clientY);
              if (z && z !== 'osorterat') update(i.id, { side: z });
            }
          }
          start.current = null;
          setDrag(null);
          setHover(null);
        }}
        onPointerCancel={() => {
          start.current = null;
          setDrag(null);
          setHover(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            update(i.id, { side: NEXT[i.side] });
          }
        }}
      >
        {i.text}
      </button>
    );
  };

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    onChange([...items, { id: newId(), text: t, side: 'osorterat' }]);
    setDraft('');
  };

  if (phase === 'sortera') {
    return (
      <>
        <div className="flow-body" style={{ justifyContent: 'flex-start' }}>
          <h2 className="flow-q" tabIndex={-1}>Vad av detta kan du påverka?</h2>
          <p className="flow-help">Tryck på en bubbla för att flytta den, eller dra den dit den hör hemma.</p>
          <div className="zones">
            {(by.osorterat.length > 0 || items.length === 0) && (
              <div className="zone" data-zone="osorterat">
                <h3>Att sortera</h3>
                <div className="bubbles">{by.osorterat.map(bubble)}</div>
                {items.length === 0 && <p className="muted small" style={{ margin: 0 }}>Lägg till det som stör, en sak i taget.</p>}
              </div>
            )}
            <div className={`zone can ${hover === 'kan' ? 'hover' : ''}`} data-zone="kan">
              <h3>Kan påverka</h3>
              <div className="bubbles">{by.kan.map(bubble)}</div>
            </div>
            <div className={`zone cannot ${hover === 'kanInte' ? 'hover' : ''}`} data-zone="kanInte">
              <h3>Kan inte påverka</h3>
              <div className="bubbles">{by.kanInte.map(bubble)}</div>
            </div>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <input
              className="input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder="Lägg till något mer …"
              aria-label="Lägg till något som stör"
            />
            <button className="icon-btn" onClick={add} aria-label="Lägg till">
              <Plus size={22} />
            </button>
          </div>
        </div>
        <div className="flow-actions">
          <button className="btn secondary" onClick={onBack}>Tillbaka</button>
          <button
            className="btn"
            disabled={items.length === 0 || by.osorterat.length > 0}
            onClick={() => (by.kan.length ? setPhase('steg') : by.kanInte.length ? setPhase('slapp') : onDone())}
          >
            {by.osorterat.length > 0 ? `Sortera ${by.osorterat.length} kvar` : 'Nästa'}
          </button>
        </div>
      </>
    );
  }

  if (phase === 'steg') {
    return (
      <>
        <div className="flow-body" style={{ justifyContent: 'flex-start' }}>
          <h2 className="flow-q" tabIndex={-1}>Det här kan du påverka. Vad är ett första litet steg?</h2>
          <div className="stack">
            {by.kan.map((i) => (
              <label key={i.id} className="field">
                <span>{i.text}</span>
                <input className="input" value={i.steg ?? ''} onChange={(e) => update(i.id, { steg: e.target.value })} placeholder="Ett första litet steg …" />
              </label>
            ))}
          </div>
        </div>
        <div className="flow-actions">
          <button className="btn secondary" onClick={() => setPhase('sortera')}>Tillbaka</button>
          <button className="btn" onClick={() => (by.kanInte.length ? setPhase('slapp') : onDone())}>Nästa</button>
        </div>
      </>
    );
  }

  const allReleased = by.kanInte.every((i) => i.slappt);
  return (
    <>
      <div className="flow-body" style={{ justifyContent: 'flex-start' }}>
        <h2 className="flow-q" tabIndex={-1}>Det här kan du inte påverka.</h2>
        <p className="flow-help">Du behöver inte bära det. Släpp en sak i taget.</p>
        <div>
          {by.kanInte.map((i) => (
            <div key={i.id} className={`release-row ${i.slappt ? 'released' : ''}`}>
              <span className="text">{i.text}</span>
              {!i.slappt ? (
                <button className="btn secondary small" onClick={() => update(i.id, { slappt: true })}>
                  Jag släpper detta
                </button>
              ) : (
                <span className="muted small">släppt</span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flow-actions">
        <button className="btn secondary" onClick={() => setPhase(by.kan.length ? 'steg' : 'sortera')}>Tillbaka</button>
        <button className="btn" onClick={onDone}>{allReleased ? 'Klar' : 'Gå vidare ändå'}</button>
      </div>
    </>
  );
}
