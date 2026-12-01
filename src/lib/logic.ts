// Ren logik utan databas, så att den går att testa.
import type { Answer, Entry, Lesson } from './types';

export function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ');
}

export function containsAny(text: string, words: string[]): boolean {
  const t = normalize(text);
  return words.some((w) => t.includes(normalize(w)));
}

export function entryText(e: Pick<Entry, 'answers' | 'text' | 'title'>): string {
  return [e.title ?? '', e.text ?? '', ...e.answers.map((a) => a.value)].join('\n');
}

/**
 * Väljer dagens kort. Kort som visats nyligen hoppas över, favoriter väger tyngre.
 * `recent` är id:n i ordning från senast visade.
 */
export function pickLesson(
  lessons: Lesson[],
  recent: string[],
  favorites: Set<string>,
  exclude: string[] = [],
  rand: () => number = Math.random
): Lesson | undefined {
  if (lessons.length === 0) return undefined;
  const pool = lessons.filter((l) => !exclude.includes(l.id));
  if (pool.length === 0) return lessons[0];
  // Hur långt tillbaka vi undviker upprepning: ungefär två tredjedelar av biblioteket.
  const window = Math.max(0, Math.min(recent.length, Math.floor(pool.length * 0.66)));
  const blocked = new Set(recent.slice(0, window));
  let candidates = pool.filter((l) => !blocked.has(l.id));
  if (candidates.length === 0) candidates = pool;
  const weights = candidates.map((l) => (favorites.has(l.id) ? 2.5 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export function matchesSearch(e: Entry, q: string): boolean {
  if (!q.trim()) return true;
  const hay = normalize(entryText(e) + ' ' + e.tags.join(' ') + ' ' + (e.prompt ?? ''));
  return normalize(q)
    .split(' ')
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export function parseTags(s: string): string[] {
  return Array.from(
    new Set(
      s
        .split(/[,#]/)
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

export function answersToMarkdown(answers: Answer[]): string {
  return answers
    .filter((a) => a.value.trim())
    .map((a) => `**${a.label}**\n${a.value.trim()}`)
    .join('\n\n');
}

export function linesOf(text: string): string[] {
  return text
    .split(/\n|;/)
    .map((s) => s.replace(/^[-•*\d.)\s]+/, '').trim())
    .filter(Boolean);
}
