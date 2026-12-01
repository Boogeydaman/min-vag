// Omställningen: typer, innehåll och ren logik (testbar, utan databas).
import json from '../content/omstallning.json';
import { addDays, parseKey } from '../lib/dates';

export interface PillarDef {
  id: string;
  namn: string;
  krav: string;
  fran: number;
  minuter?: number[];
  steg?: number;
  best: string;
}
export interface DayDef {
  titel: string;
  uppgift: string;
  fraga: string;
  verktyg?: string;
  extra?: 'rapport' | 'timer' | 'borttaget' | 'livsveckor' | 'varderingar' | 'reset' | 'varfor' | 'permanenta' | 'brev';
  matning?: 'v4' | 'v8';
}
export interface WeekDef {
  n: number;
  namn: string;
  tema: string;
  utmaning: string;
  dagar: DayDef[];
}

export const PROGRAM = json as unknown as {
  pelare: PillarDef[];
  obehagAlternativ: string[];
  miljo: { id: string; text: string; borttaget?: string }[];
  matning: { id: string; namn: string; omvand?: boolean; hjalp?: string }[];
  dagRader: string[];
  veckor: WeekDef[];
  avslutning: string;
};

export type Measure = Record<string, number>;
export type PillarStatus = 'ja' | 'nej';

export interface Analysis {
  vad: string;
  orsak: string;
  andring: string;
}

export interface Attempt {
  id: string;
  week: number;
  start: string;
  passed?: boolean;
  summary?: string;
  acknowledged?: boolean;
}

export interface Program {
  id: string;
  createdAt: number;
  archived?: boolean;
  status: 'forbereder' | 'aktiv' | 'pausad' | 'bruten' | 'klar';
  level: number;
  why?: { varfor: string; inget: string; vill: string };
  contract?: { name: string; startDate: string; signedAt: number };
  stake?: string;
  accountable?: string;
  env: Record<string, boolean>;
  wakeTime?: string;
  bedTime?: string;
  place?: string;
  healthAck?: boolean;
  discomfort?: string;
  measures: { start?: Measure; v4?: Measure; v8?: Measure };
  weekNo: number;
  weekStart?: string;
  attemptId?: string;
  challengeDone?: boolean;
  challengeNote?: string;
  attempts: Attempt[];
  pause?: { since: string; dayInWeek: number; reason: string; wellbeing?: boolean };
  quitRequestedAt?: number;
  removed: string[];
  permanent?: string[];
  letter?: { text: string; openAt: string; opened?: boolean };
  completedAt?: number;
  finalSeen?: boolean;
}

export interface DayLog {
  id: string; // `${attemptId}:${day}`
  programId: string;
  attemptId: string;
  week: number;
  day: number; // 1–7
  date: string;
  pillars: Record<string, { s?: PillarStatus; min?: number }>;
  analyses: Record<string, Analysis>;
  task?: { reflection: string; done: boolean; at: number };
}

export interface WeekReport {
  id: string; // attemptId
  programId: string;
  week: number;
  answers: { forandrats: string; svarast: string; annorlunda: string };
  text: string;
  createdAt: number;
}

export const TOTAL_DAYS = 56;

export function weekDef(n: number): WeekDef {
  return PROGRAM.veckor[Math.min(Math.max(n, 1), 8) - 1];
}

export function minutesFor(p: PillarDef, week: number, level = 1): number | undefined {
  if (!p.minuter) return undefined;
  return p.minuter[Math.min(Math.max(week, 1), 8) - 1] + (level - 1) * (p.steg ?? 0);
}

export interface ActivePillar extends PillarDef {
  text: string;
  min?: number;
}

/** Pelarna som gäller en viss vecka, med kravtexten ifylld. */
export function pillarsForWeek(week: number, prog?: Pick<Program, 'level' | 'discomfort' | 'wakeTime'>): ActivePillar[] {
  return PROGRAM.pelare
    .filter((p) => p.fran <= week)
    .map((p) => {
      const min = minutesFor(p, week, prog?.level ?? 1);
      let text = p.krav.replace('{min}', String(min ?? '')).replace('{obehag}', prog?.discomfort || 'Kall dusch i slutet av duschen (börja 30 s, öka).');
      if (p.id === 'vakna' && prog?.wakeTime) text = `Upp kl. ${prog.wakeTime}, ±15 min. Även helger.`;
      return { ...p, text, min };
    });
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86_400_000);
}

export interface Position {
  week: number;
  day: number; // 1–7
  dayNumber: number; // 1–56
  attemptId: string;
}

/** Var i programmet vi är idag. Undefined om programmet inte har startat än. */
export function position(p: Program, today: string): Position | undefined {
  if (!p.weekStart || !p.attemptId) return undefined;
  const d = daysBetween(p.weekStart, today) + 1;
  if (d < 1) return undefined;
  const day = Math.min(d, 7);
  return { week: p.weekNo, day, dayNumber: (p.weekNo - 1) * 7 + day, attemptId: p.attemptId };
}

export function dayDef(week: number, day: number): DayDef {
  return weekDef(week).dagar[day - 1];
}

/** Är dagens pelare och uppgift gjorda? */
export function dayComplete(log: DayLog | undefined, pillars: ActivePillar[]): boolean {
  if (!log) return false;
  for (const p of pillars) {
    const s = log.pillars[p.id]?.s;
    if (!s) return false;
    if (s === 'nej' && !analysisDone(log.analyses[p.id])) return false;
  }
  return !!log.task?.done;
}

export function analysisDone(a?: Analysis): boolean {
  return !!a && !!a.vad.trim() && !!a.orsak.trim() && !!a.andring.trim();
}

export interface WeekResult {
  passed: boolean;
  pillarCounts: { id: string; namn: string; best: string; done: number }[];
  misses: { id: string; namn: string; best: string; missed: number }[];
  tasksDone: number;
  challengeDone: boolean;
}

/** Veckans gräns: alla pelare minst 6 av 7 dagar, alla uppgifter gjorda och utmaningen klar. */
export function evaluateWeek(week: number, logs: DayLog[], challengeDone: boolean, prog?: Pick<Program, 'level' | 'discomfort' | 'wakeTime'>): WeekResult {
  const pillars = pillarsForWeek(week, prog);
  const byDay = new Map(logs.map((l) => [l.day, l]));
  const pillarCounts = pillars.map((p) => {
    let done = 0;
    for (let d = 1; d <= 7; d++) if (byDay.get(d)?.pillars[p.id]?.s === 'ja') done++;
    return { id: p.id, namn: p.namn, best: p.best, done };
  });
  const misses = pillarCounts.filter((c) => c.done < 6).map((c) => ({ id: c.id, namn: c.namn, best: c.best, missed: 7 - c.done }));
  let tasksDone = 0;
  for (let d = 1; d <= 7; d++) if (byDay.get(d)?.task?.done) tasksDone++;
  return { passed: misses.length === 0 && tasksDone === 7 && challengeDone, pillarCounts, misses, tasksDone, challengeDone };
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const dagar = (n: number) => (n === 1 ? '1 dag' : `${n} dagar`);

/** Den raka texten när en vecka inte blev godkänd. */
export function resultMessage(week: number, r: WeekResult): string {
  if (r.passed) {
    if (week >= 8) return `Vecka 8 godkänd. ${PROGRAM.avslutning}`;
    const next = weekDef(week + 1);
    return `Vecka ${week} godkänd. Vecka ${week + 1}: ${next.namn} börjar idag.`;
  }
  const reasons: string[] = [];
  if (r.misses.length) {
    const worst = [...r.misses].sort((a, b) => b.missed - a.missed);
    reasons.push(
      worst.length === 1
        ? `Du missade ${worst[0].best} ${dagar(worst[0].missed)}.`
        : `Du missade ${worst.map((m) => `${m.best} ${dagar(m.missed)}`).join(', ')}.`
    );
  }
  if (r.tasksDone < 7) reasons.push(`${7 - r.tasksDone} av 7 uppgifter blev inte gjorda.`);
  if (!r.challengeDone) reasons.push('Veckans utmaning blev inte klar.');
  return `Vecka ${week} är inte godkänd. ${reasons.join(' ')} Vecka ${week} börjar om idag. Läs ditt varför.`;
}

/** Kort text att skicka till ansvarspersonen. */
export function reportText(week: number, r: WeekResult, answers: WeekReport['answers'], challenge: string): string {
  const full = r.pillarCounts.filter((c) => c.done === 7);
  const partial = r.pillarCounts.filter((c) => c.done < 7);
  let pel: string;
  if (partial.length === 0) pel = 'alla pelare 7/7';
  else if (full.length === 0) pel = 'pelare: ' + partial.map((c) => `${lc(c.namn)} ${c.done}/7`).join(', ');
  else pel = `alla pelare 7/7 utom ${partial.map((c) => `${lc(c.namn)} ${c.done}/7`).join(', ')}`;
  const parts = [`Vecka ${week} av Omställningen: ${pel}.`, `Uppgifter ${r.tasksDone}/7.`];
  parts.push(r.challengeDone ? `Utmaningen klar: ${challenge.replace(/\.$/, '')}.` : 'Utmaningen inte klar än.');
  if (answers.forandrats.trim()) parts.push(`Förändrat: ${answers.forandrats.trim()}`);
  if (answers.svarast.trim()) parts.push(`Svårast: ${answers.svarast.trim()}`);
  if (answers.annorlunda.trim()) parts.push(`Nästa vecka: ${answers.annorlunda.trim()}`);
  return parts.join(' ');
}

/** Rader med dagar där alla pelare hölls, i kronologisk ordning. */
export function streaks(logs: DayLog[], prog?: Pick<Program, 'level' | 'discomfort' | 'wakeTime'>): { current: number; best: number; lastBroken: number } {
  const sorted = [...logs].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let current = 0, best = 0, lastBroken = 0, prevDate: string | undefined;
  for (const l of sorted) {
    const ok = pillarsForWeek(l.week, prog).every((p) => l.pillars[p.id]?.s === 'ja');
    const contiguous = prevDate ? daysBetween(prevDate, l.date) === 1 : true;
    if (!contiguous && current > 0) {
      lastBroken = current;
      current = 0;
    }
    if (ok) current++;
    else {
      if (current > 0) lastBroken = current;
      current = 0;
    }
    best = Math.max(best, current);
    prevDate = l.date;
  }
  return { current, best, lastBroken };
}

export function dayLine(dayNumber: number): string {
  return PROGRAM.dagRader[dayNumber % PROGRAM.dagRader.length];
}

export function maxStartDate(today: string) {
  return addDays(today, 7);
}
