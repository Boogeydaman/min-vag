import { useState } from 'react';
import { Delete } from 'lucide-react';
import { getSettings } from '../lib/db';
import { hashPin } from '../lib/pin';
import { setUI } from '../lib/store';

export function PinPad({ title, onComplete, length = 4 }: { title: string; onComplete: (pin: string) => Promise<boolean>; length?: number }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  const press = async (d: string) => {
    if (busy) return;
    const next = (pin + d).slice(0, length);
    setPin(next);
    if (next.length === length) {
      setBusy(true);
      const ok = await onComplete(next);
      setBusy(false);
      if (!ok) setTimeout(() => setPin(''), 350);
      else setPin('');
    }
  };

  return (
    <div className="center">
      <h2 aria-live="polite">{title}</h2>
      <div className="pin-dots" aria-label={`${pin.length} av ${length} siffror`}>
        {Array.from({ length }, (_, i) => <span key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => press(d)}>{d}</button>
        ))}
        <span />
        <button onClick={() => press('0')}>0</button>
        <button className="plain" onClick={() => setPin(pin.slice(0, -1))} aria-label="Radera siffra"><Delete size={22} /></button>
      </div>
    </div>
  );
}

export function LockScreen() {
  const [title, setTitle] = useState('Skriv din kod');
  return (
    <div className="overlay" style={{ background: 'var(--bg)' }}>
      <p className="muted serif" style={{ fontStyle: 'italic', marginBottom: 8 }}>Min väg</p>
      <PinPad
        title={title}
        onComplete={async (pin) => {
          const s = await getSettings();
          if (s.pinHash && s.pinSalt && (await hashPin(pin, s.pinSalt)) === s.pinHash) {
            setUI({ locked: false });
            return true;
          }
          setTitle('Inte rätt. Ta ett andetag och försök igen.');
          return false;
        }}
      />
    </div>
  );
}
