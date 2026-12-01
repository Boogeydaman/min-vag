import { describe, expect, it } from 'vitest';
import { containsAny, linesOf, matchesSearch, parseTags, pickLesson } from './logic';
import { LESSONS, TEXTS, TOOLS } from './content';
import type { Entry } from './types';

describe('innehåll', () => {
  it('har alla kort från Bilaga A', () => {
    const ids = LESSONS.map((l) => l.id);
    const expected = [
      ...Array.from({ length: 12 }, (_, i) => `S${i + 1}`),
      ...Array.from({ length: 13 }, (_, i) => `T${i + 1}`),
      ...Array.from({ length: 10 }, (_, i) => `J${i + 1}`),
      ...Array.from({ length: 6 }, (_, i) => `B${i + 1}`),
      ...Array.from({ length: 5 }, (_, i) => `C${i + 1}`),
      ...Array.from({ length: 3 }, (_, i) => `V${i + 1}`),
      ...Array.from({ length: 7 }, (_, i) => `O${i + 1}`)
    ];
    expect(ids).toEqual(expected);
    for (const l of LESSONS) {
      expect(l.karna.length).toBeGreaterThan(20);
      expect(l.forklaring.length).toBeGreaterThan(20);
      expect(l.praktik.length).toBeGreaterThan(10);
      expect(l.fraga.length).toBeGreaterThan(5);
    }
  });

  it('kopplar bara till verktyg som finns', () => {
    const toolIds = new Set([...TOOLS.map((t) => t.id), 'reset']);
    for (const l of LESSONS) if (l.verktyg) expect(toolIds.has(l.verktyg)).toBe(true);
    for (const t of TOOLS) for (const id of t.lektioner ?? []) expect(LESSONS.some((l) => l.id === id)).toBe(true);
  });

  it('har 14 verktyg och 15 reflektionsfrågor', () => {
    expect(TOOLS).toHaveLength(14);
    expect(TEXTS.reflektionsfragor).toHaveLength(15);
  });
});

describe('dagens visdom', () => {
  it('upprepar inte nyligen visade kort', () => {
    const recent = LESSONS.slice(0, 30).map((l) => l.id);
    for (let i = 0; i < 50; i++) {
      const l = pickLesson(LESSONS, recent, new Set());
      expect(recent.includes(l!.id)).toBe(false);
    }
  });

  it('visar favoriter oftare', () => {
    const fav = new Set(['S1']);
    let favCount = 0;
    for (let i = 0; i < 4000; i++) if (pickLesson(LESSONS, [], fav)!.id === 'S1') favCount++;
    const expected = 4000 / LESSONS.length;
    expect(favCount).toBeGreaterThan(expected * 1.8);
  });

  it('respekterar exclude', () => {
    expect(pickLesson(LESSONS.slice(0, 2), [], new Set(), ['S1'])!.id).toBe('S2');
  });
});

describe('textigenkänning', () => {
  it('hittar krisord oavsett versaler och mellanslag', () => {
    expect(containsAny('Jag  VILL INTE leva längre', TEXTS.krisord)).toBe(true);
    expect(containsAny('ibland känns det som att jag inte vill leva', TEXTS.krisord)).toBe(true);
    expect(containsAny('Jag vill inte lämna jobbet', TEXTS.krisord)).toBe(false);
  });
  it('hittar sömnord', () => {
    expect(containsAny('Har svårt att somna', TEXTS.somnord)).toBe(true);
  });
});

describe('hjälpfunktioner', () => {
  it('delar upp rader', () => {
    expect(linesOf('- jobbet\n• vädret\n\n1. mamma')).toEqual(['jobbet', 'vädret', 'mamma']);
  });
  it('tolkar taggar', () => {
    expect(parseTags('Jobb, #familj, jobb')).toEqual(['jobb', 'familj']);
  });
  it('söker i svar och taggar', () => {
    const e: Entry = {
      id: '1', createdAt: 0, updatedAt: 0, date: '2026-12-01', type: 'fritt',
      answers: [{ key: 'a', label: 'A', value: 'Promenad vid sjön' }], tags: ['natur']
    };
    expect(matchesSearch(e, 'sjön natur')).toBe(true);
    expect(matchesSearch(e, 'havet')).toBe(false);
  });
});
