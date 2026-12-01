const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date | number = new Date()): string {
  const x = typeof d === 'number' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function addMonths(key: string, n: number): string {
  const d = parseKey(key);
  d.setMonth(d.getMonth() + n);
  return dateKey(d);
}

export function longDate(d: Date | string = new Date()): string {
  const x = typeof d === 'string' ? parseKey(d) : d;
  const s = x.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function shortDate(d: Date | string | number): string {
  const x = typeof d === 'string' ? parseKey(d) : new Date(d);
  const now = new Date();
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (x.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return x.toLocaleDateString('sv-SE', opts);
}

export function time(ts: number): string {
  return new Date(ts).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
}

export function dayLabel(key: string): string {
  const today = dateKey();
  if (key === today) return 'Idag';
  if (key === addDays(today, -1)) return 'Igår';
  return longDate(key);
}

export function greeting(h = new Date().getHours()): string {
  if (h < 5) return 'God natt';
  if (h < 10) return 'God morgon';
  if (h < 12) return 'God förmiddag';
  if (h < 18) return 'God eftermiddag';
  return 'God kväll';
}
