import { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { Breath } from './Breath';
import { setUI, useUI } from '../lib/store';
import { logReset } from '../lib/data';
import type { Choice } from '../lib/types';

export function ResetFab({ raised }: { raised?: boolean }) {
  return (
    <button className={`reset-fab ${raised ? 'raised' : ''}`} onClick={() => setUI({ resetOpen: true })} aria-label="Reset: tre andetag och börja om">
      <RotateCcw size={22} strokeWidth={1.8} />
    </button>
  );
}

/** Carreys reset: tona ner, ”Du är alltid i början.”, tre andetag, kärlek eller rädsla. Under en minut. */
export function ResetOverlay() {
  const open = useUI((s) => s.resetOpen);
  if (!open) return null;
  return <ResetFlow />;
}

function ResetFlow() {
  const [stage, setStage] = useState<'intro' | 'breath' | 'choice' | 'bye'>('intro');
  const close = () => setUI({ resetOpen: false });

  const choose = async (c?: Choice) => {
    await logReset(c);
    setStage('bye');
    setTimeout(close, 1800);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Reset">
      <button className="icon-btn close" onClick={() => { void logReset(); close(); }} aria-label="Avsluta">
        <X size={22} />
      </button>

      {stage === 'intro' && (
        <div className="fade-in" onAnimationEnd={() => setTimeout(() => setStage('breath'), 2600)}>
          <p className="big-line">Du är alltid i början.</p>
        </div>
      )}

      {stage === 'breath' && (
        <div className="fade-in">
          <Breath count={3} onDone={() => setTimeout(() => setStage('choice'), 600)} />
        </div>
      )}

      {stage === 'choice' && (
        <div className="fade-in" style={{ width: '100%', maxWidth: 420 }}>
          <p className="big-line" style={{ margin: '0 auto 24px' }}>Kärlek eller rädsla?</p>
          <div className="big-choice">
            <button className="love" onClick={() => choose('karlek')}>Kärlek</button>
            <button className="fear" onClick={() => choose('radsla')}>Rädsla</button>
          </div>
          <button className="btn ghost" style={{ marginTop: 18 }} onClick={() => choose()}>
            Bara tillbaka
          </button>
        </div>
      )}

      {stage === 'bye' && (
        <div className="fade-in">
          <p className="big-line">Okej. Vidare.</p>
        </div>
      )}
    </div>
  );
}
