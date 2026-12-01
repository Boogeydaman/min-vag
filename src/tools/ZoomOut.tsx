import { useEffect, useState } from 'react';

const STAGES = [
  { scale: 150, caption: 'Ditt rum.' },
  { scale: 22, caption: 'Din stad.' },
  { scale: 3.6, caption: 'Jorden.' },
  { scale: 1, caption: 'Rymden. Allt det andra som också händer.' }
];

// Stjärnor med fasta positioner så att bilden inte hoppar.
const STARS = Array.from({ length: 60 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.678;
  return { x: (a - Math.floor(a)) * 300, y: (b - Math.floor(b)) * 300, r: 0.4 + ((i * 7) % 5) * 0.18 };
});

/** Från rum till stad till jord till rymd. */
export function ZoomOut({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (stage >= STAGES.length - 1) {
      const t = setTimeout(onDone, 2400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStage((s) => s + 1), 2900);
    return () => clearTimeout(t);
  }, [stage, onDone]);

  const s = STAGES[stage].scale;
  return (
    <div>
      <div className="zoom-stage" aria-hidden>
        <svg viewBox="0 0 300 300">
          <rect width="300" height="300" fill="var(--surface-2)" />
          <rect width="300" height="300" fill="#1f2a36" style={{ opacity: stage >= 2 ? 1 : 0, transition: 'opacity 2.4s ease' }} />
          <g style={{ opacity: stage >= 2 ? 1 : 0, transition: 'opacity 2s ease' }}>
            {STARS.map((st, i) => (
              <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#e9e4d8" opacity={0.5 + (i % 3) * 0.2} />
            ))}
          </g>
          <g className="zoom-layer" style={{ transform: `scale(${s})` }}>
            {/* Jorden */}
            <circle cx="150" cy="150" r="30" fill="var(--water)" opacity="0.55" />
            <path d="M136 138 q6 -6 12 -2 q4 4 0 8 q-6 4 -10 0 z M154 156 q6 -4 10 0 q2 6 -4 8 q-6 0 -6 -8 z M140 160 q3 -2 5 1 q0 3 -3 3 z" fill="var(--accent)" opacity="0.75" />
            {/* Staden */}
            <g fill="var(--muted)" opacity="0.8">
              <rect x="146.2" y="147.6" width="1.1" height="2.4" />
              <rect x="147.6" y="146.8" width="0.9" height="3.2" />
              <rect x="148.8" y="148.2" width="1.4" height="1.8" />
              <rect x="150.6" y="146.2" width="1" height="3.8" />
              <rect x="151.9" y="147.4" width="1.3" height="2.6" />
              <rect x="153.4" y="148" width="0.8" height="2" />
            </g>
            {/* Rummet */}
            <rect x="149.3" y="149.3" width="1.4" height="1.1" fill="var(--surface)" stroke="var(--text)" strokeWidth="0.03" />
            <rect x="149.5" y="149.45" width="0.35" height="0.3" fill="var(--water)" opacity="0.5" />
            <circle cx="150.25" cy="149.95" r="0.12" fill="var(--clay)" />
          </g>
        </svg>
      </div>
      <p className="zoom-caption" aria-live="polite">{STAGES[stage].caption}</p>
    </div>
  );
}
