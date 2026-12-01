import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft, Battery, BatteryMedium, Bird, BookOpen, CircleDot, Compass, Eye, Feather, Flame, Gem, Hourglass,
  Mountain, NotebookPen, Sun, Trees, User, Waves, Wrench, X, Zap, type LucideIcon
} from 'lucide-react';
import { back } from '../lib/router';
import { MOODS } from '../lib/content';
import type { Mood } from '../lib/types';

const ICONS: Record<string, LucideIcon> = {
  'circle-dot': CircleDot, mountain: Mountain, eye: Eye, hourglass: Hourglass, flame: Flame, zap: Zap,
  waves: Waves, 'battery-medium': BatteryMedium, battery: Battery, bird: Bird, 'notebook-pen': NotebookPen,
  feather: Feather, trees: Trees, compass: Compass, gem: Gem, sun: Sun, book: BookOpen, user: User, wrench: Wrench
};

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const C = ICONS[name] ?? CircleDot;
  return <C size={size} strokeWidth={1.7} aria-hidden />;
}

export function TopBar({ title, fallback, right, onClose }: { title?: string; fallback?: string; right?: ReactNode; onClose?: () => void }) {
  return (
    <div className="topbar">
      <button className="icon-btn" onClick={() => (onClose ? onClose() : back(fallback))} aria-label={onClose ? 'Stäng' : 'Tillbaka'}>
        {onClose ? <X size={22} /> : <ArrowLeft size={22} />}
      </button>
      {title && <span className="title">{title}</span>}
      <span className="spacer" />
      {right}
    </div>
  );
}

export function MoodPicker({ value, onChange, label = 'Hur känns det?' }: { value?: Mood; onChange: (m?: Mood) => void; label?: string }) {
  return (
    <div role="group" aria-label={label}>
      <div className="moods">
        {MOODS.map((m) => (
          <button
            key={m.v}
            type="button"
            aria-pressed={value === m.v}
            onClick={() => onChange(value === m.v ? undefined : m.v)}
          >
            <span className="dot" style={{ transform: `scale(${0.6 + m.v * 0.15})` }} />
            {m.ord}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <div className="handle" />
        {children}
      </div>
    </>
  );
}

let toastSetter: ((s: string | null) => void) | null = null;
export function toast(msg: string) {
  toastSetter?.(msg);
}
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    toastSetter = setMsg;
    return () => {
      toastSetter = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  return msg ? (
    <div className="toast" role="status">
      {msg}
    </div>
  ) : null;
}

export function Empty({ text = 'Tomt här ännu. Det är helt okej.' }: { text?: string }) {
  return <p className="muted center serif" style={{ padding: '28px 0', fontStyle: 'italic' }}>{text}</p>;
}
