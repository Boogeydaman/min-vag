import { describe, expect, it } from 'vitest';
import { evaluateWeek, pillarsForWeek, position, PROGRAM, reportText, resultMessage, streaks, type DayLog, type Program } from './model';

const prog = (patch: Partial<Program> = {}): Program => ({
  id: 'p', createdAt: 0, status: 'aktiv', level: 1, env: {}, measures: {}, weekNo: 1, attempts: [], removed: [],
  weekStart: '2026-12-01', attemptId: 'a1', ...patch
});

function log(day: number, week: number, statuses: Record<string, 'ja' | 'nej'>, task = true, date?: string): DayLog {
  return {
    id: `a:${day}`, programId: 'p', attemptId: 'a', week, day, date: date ?? `2026-12-${String(day).padStart(2, '0')}`,
    pillars: Object.fromEntries(Object.entries(statuses).map(([k, s]) => [k, { s }])),
    analyses: {}, task: task ? { reflection: 'x', done: true, at: 0 } : undefined
  };
}
const allJa = (week: number) => Object.fromEntries(pillarsForWeek(week).map((p) => [p.id, 'ja' as const]));

describe('programmet', () => {
  it('har 8 veckor med 7 dagar var', () => {
    expect(PROGRAM.veckor).toHaveLength(8);
    for (const v of PROGRAM.veckor) expect(v.dagar).toHaveLength(7);
  });

  it('lägger till pelare vecka för vecka och höjer meditationen', () => {
    expect(pillarsForWeek(1).map((p) => p.id)).not.toContain('obehag');
    expect(pillarsForWeek(2).map((p) => p.id)).toContain('obehag');
    expect(pillarsForWeek(7)).toHaveLength(13);
    expect(pillarsForWeek(1).find((p) => p.id === 'meditation')!.min).toBe(10);
    expect(pillarsForWeek(5).find((p) => p.id === 'meditation')!.min).toBe(30);
    expect(pillarsForWeek(4).find((p) => p.id === 'rorelse')!.min).toBe(45);
    expect(pillarsForWeek(1, { level: 2, discomfort: '', wakeTime: '06:30' }).find((p) => p.id === 'meditation')!.min).toBe(15);
  });

  it('räknar dag och vecka', () => {
    expect(position(prog(), '2026-11-30')).toBeUndefined();
    expect(position(prog(), '2026-12-01')).toMatchObject({ week: 1, day: 1, dayNumber: 1 });
    expect(position(prog({ weekNo: 3, weekStart: '2026-12-15' }), '2026-12-17')).toMatchObject({ week: 3, day: 3, dayNumber: 17 });
  });
});

describe('veckans gräns', () => {
  it('godkänner 6 av 7 dagar', () => {
    const logs = [1, 2, 3, 4, 5, 6, 7].map((d) => log(d, 3, d === 4 ? { ...allJa(3), tystnad: 'nej' } : allJa(3)));
    expect(evaluateWeek(3, logs, true).passed).toBe(true);
  });

  it('underkänner och säger varför', () => {
    const logs = [1, 2, 3, 4, 5, 6, 7].map((d) => log(d, 3, d <= 3 ? { ...allJa(3), tystnad: 'nej' } : allJa(3)));
    const r = evaluateWeek(3, logs, true);
    expect(r.passed).toBe(false);
    expect(resultMessage(3, r)).toBe('Vecka 3 är inte godkänd. Du missade tystnaden 3 dagar. Vecka 3 börjar om idag. Läs ditt varför.');
  });

  it('kräver alla uppgifter och utmaningen', () => {
    const logs = [1, 2, 3, 4, 5, 6, 7].map((d) => log(d, 1, allJa(1), d !== 2));
    const r = evaluateWeek(1, logs, false);
    expect(r.passed).toBe(false);
    expect(resultMessage(1, r)).toContain('1 av 7 uppgifter');
    expect(resultMessage(1, r)).toContain('utmaning');
  });

  it('räknar saknade dagar som missade', () => {
    const r = evaluateWeek(1, [log(1, 1, allJa(1))], true);
    expect(r.passed).toBe(false);
  });
});

describe('rapport och rad', () => {
  it('skriver en kort rapporttext', () => {
    const logs = [1, 2, 3, 4, 5, 6, 7].map((d) => log(d, 2, d <= 2 ? { ...allJa(2), rorelse: 'nej' } : allJa(2)));
    const t = reportText(2, evaluateWeek(2, logs, true), { forandrats: '', svarast: 'kvällarna.', annorlunda: '' }, 'Gå 15 km.');
    expect(t).toBe('Vecka 2 av Omställningen: alla pelare 7/7 utom rörelse 5/7. Uppgifter 7/7. Utmaningen klar: Gå 15 km. Svårast: kvällarna.');
  });

  it('räknar raden och när den bröts', () => {
    const logs = [1, 2, 3, 4, 5].map((d) => log(d, 1, d === 4 ? { ...allJa(1), meditation: 'nej' } : allJa(1)));
    expect(streaks(logs)).toEqual({ current: 1, best: 3, lastBroken: 3 });
  });

  it('bryter raden när en dag saknas', () => {
    const logs = [log(1, 1, allJa(1)), log(2, 1, allJa(1)), log(4, 1, allJa(1))];
    expect(streaks(logs).current).toBe(1);
  });
});
