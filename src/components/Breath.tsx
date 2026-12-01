import { useEffect, useRef, useState } from 'react';

/** Pulserande cirkel: 4 s in, 6 s ut. Anropar onDone efter sista utandningen. */
export function Breath({ count = 3, onDone, inSec = 4, outSec = 6 }: { count?: number; onDone?: () => void; inSec?: number; outSec?: number }) {
  const [phase, setPhase] = useState<'ready' | 'in' | 'out' | 'done'>('ready');
  const [n, setN] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    (async () => {
      await wait(500);
      for (let i = 0; i < count; i++) {
        if (cancelled) return;
        setN(i + 1);
        setPhase('in');
        await wait(inSec * 1000);
        if (cancelled) return;
        setPhase('out');
        await wait(outSec * 1000);
      }
      if (cancelled) return;
      setPhase('done');
      doneRef.current?.();
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [count, inSec, outSec]);

  const label = phase === 'in' ? 'Andas in' : phase === 'out' ? 'Andas ut' : phase === 'done' ? 'Bra.' : '';
  return (
    <div className="breath">
      <div className={`breath-circle ${phase === 'in' ? 'in' : phase === 'out' ? 'out' : ''}`} aria-hidden />
      <div className="breath-label" aria-live="polite">{label}</div>
      {count > 1 && phase !== 'done' && phase !== 'ready' && (
        <div className="muted small">
          {n} av {count}
        </div>
      )}
    </div>
  );
}
