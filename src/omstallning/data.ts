// Omställningen: läsa och skriva i databasen.
import { db, uid } from '../lib/db';
import { addDays, addMonths, dateKey } from '../lib/dates';
import { checkCrisis, saveEntry } from '../lib/data';
import {
  dayDef, evaluateWeek, pillarsForWeek, position, PROGRAM, resultMessage, weekDef,
  type Analysis, type DayLog, type PillarStatus, type Position, type Program, type WeekReport
} from './model';

export async function currentProgram(): Promise<Program | undefined> {
  const all = await db.programs.orderBy('createdAt').reverse().toArray();
  return all.find((p) => !p.archived);
}

export async function createProgram(level = 1, carry?: Partial<Program>): Promise<Program> {
  const p: Program = {
    id: uid(),
    createdAt: Date.now(),
    status: 'forbereder',
    level,
    env: {},
    measures: {},
    weekNo: 1,
    attempts: [],
    removed: [],
    ...carry
  };
  await db.programs.put(p);
  return p;
}

export async function updateProgram(id: string, patch: Partial<Program>) {
  const p = await db.programs.get(id);
  if (p) await db.programs.put({ ...p, ...patch });
}

/** Skriv under kontraktet. Programmet startar på startdatumet. */
export async function signContract(p: Program, name: string, startDate: string) {
  const attemptId = uid();
  const removed = PROGRAM.miljo.filter((m) => m.borttaget && p.env[m.id]).map((m) => m.borttaget!);
  await updateProgram(p.id, {
    status: 'aktiv',
    contract: { name: name.trim(), startDate, signedAt: Date.now() },
    weekNo: 1,
    weekStart: startDate,
    attemptId,
    challengeDone: false,
    attempts: [{ id: attemptId, week: 1, start: startDate }],
    removed: Array.from(new Set([...p.removed, ...removed]))
  });
}

/** Stäng veckor som är över: godkänn eller gör om. Körs när appen öppnas. */
export async function syncProgram(): Promise<Program | undefined> {
  let p = await currentProgram();
  if (!p || p.status !== 'aktiv' || !p.weekStart || !p.attemptId) return p;
  const today = dateKey();
  let cur: Program = p;
  for (let guard = 0; guard < 60 && cur.status === 'aktiv' && addDays(cur.weekStart!, 6) < today; guard++) {
    const c: Program = cur;
    const logs = await db.programDays.where('attemptId').equals(c.attemptId!).toArray();
    const r = evaluateWeek(c.weekNo, logs, !!c.challengeDone, c);
    const msg = resultMessage(c.weekNo, r);
    const attempts: Program['attempts'] = c.attempts.map((a) =>
      a.id === c.attemptId ? { ...a, passed: r.passed, summary: msg, acknowledged: false } : { ...a, acknowledged: true }
    );
    const nextStart = addDays(c.weekStart!, 7);
    if (r.passed && c.weekNo >= 8) {
      cur = { ...c, attempts, status: 'klar', completedAt: Date.now() };
    } else {
      const week: number = r.passed ? c.weekNo + 1 : c.weekNo;
      const attemptId = uid();
      cur = { ...c, attempts: [...attempts, { id: attemptId, week, start: nextStart }], weekNo: week, weekStart: nextStart, attemptId, challengeDone: false, challengeNote: undefined };
    }
    await db.programs.put(cur);
  }
  return cur;
}

export async function getLog(p: Program, pos: Position): Promise<DayLog> {
  const id = `${pos.attemptId}:${pos.day}`;
  return (
    (await db.programDays.get(id)) ?? {
      id, programId: p.id, attemptId: pos.attemptId, week: pos.week, day: pos.day, date: dateKey(), pillars: {}, analyses: {}
    }
  );
}

async function patchLog(p: Program, pos: Position, fn: (l: DayLog) => DayLog) {
  const l = await getLog(p, pos);
  await db.programDays.put(fn(l));
}

export async function setPillar(p: Program, pos: Position, pillarId: string, s: PillarStatus | undefined, min?: number) {
  await patchLog(p, pos, (l) => ({ ...l, pillars: { ...l.pillars, [pillarId]: { s, min: min ?? l.pillars[pillarId]?.min } } }));
}

/** Logga minuter. Når du kravet blir pelaren gjord, annars missad. */
export async function logMinutes(p: Program, pos: Position, pillarId: string, minutes: number, add = false) {
  const req = pillarsForWeek(pos.week, p).find((x) => x.id === pillarId)?.min ?? 0;
  const l = await getLog(p, pos);
  const total = Math.max(0, Math.round((add ? l.pillars[pillarId]?.min ?? 0 : 0) + minutes));
  const s: PillarStatus = total >= req ? 'ja' : 'nej';
  await db.programDays.put({ ...l, pillars: { ...l.pillars, [pillarId]: { s, min: total } } });
  return { s, total, req };
}

export async function saveAnalysis(p: Program, pos: Position, pillarId: string, a: Analysis) {
  await patchLog(p, pos, (l) => ({ ...l, analyses: { ...l.analyses, [pillarId]: a } }));
  checkCrisis(`${a.vad} ${a.orsak} ${a.andring}`, `analys:${pos.attemptId}:${pos.day}:${pillarId}`);
}

export async function saveTask(p: Program, pos: Position, reflection: string, extraAnswers: { label: string; value: string }[] = []) {
  const d = dayDef(pos.week, pos.day);
  await patchLog(p, pos, (l) => ({ ...l, task: { reflection, done: true, at: Date.now() } }));
  await saveEntry({
    id: `oms-${pos.attemptId}-${pos.day}`,
    type: 'omstallning',
    title: `Dag ${pos.dayNumber}: ${d.titel}`,
    tags: ['omställningen'],
    answers: [
      { key: 'uppgift', label: 'Uppgift', value: d.uppgift },
      ...extraAnswers.map((a, i) => ({ key: 'extra' + i, ...a })),
      { key: 'reflektion', label: d.fraga, value: reflection }
    ]
  });
}

export async function completeChallenge(p: Program, note: string) {
  await updateProgram(p.id, { challengeDone: true, challengeNote: note });
  const w = weekDef(p.weekNo);
  await saveEntry({
    id: `oms-utmaning-${p.attemptId}`,
    type: 'omstallning',
    title: `Veckans utmaning: ${w.namn}`,
    tags: ['omställningen', 'utmaning'],
    answers: [
      { key: 'utmaning', label: 'Utmaningen', value: w.utmaning },
      { key: 'hur', label: 'Hur gick det?', value: note }
    ]
  });
}

export async function saveReport(p: Program, pos: Position, answers: WeekReport['answers'], text: string) {
  await db.programReports.put({ id: pos.attemptId, programId: p.id, week: pos.week, answers, text, createdAt: Date.now() });
  // Veckorapporten är dag 7:s uppgift.
  const day7: Position = { ...pos, day: 7, dayNumber: (pos.week - 1) * 7 + 7 };
  const l = await getLog(p, day7);
  await db.programDays.put({ ...l, task: { reflection: answers.forandrats, done: true, at: Date.now() } });
  await saveEntry({
    id: `oms-rapport-${pos.attemptId}`,
    type: 'omstallning',
    title: `Veckorapport vecka ${pos.week}`,
    tags: ['omställningen', 'veckorapport'],
    answers: [
      { key: 'forandrats', label: 'Vad har förändrats?', value: answers.forandrats },
      { key: 'svarast', label: 'Vad var svårast?', value: answers.svarast },
      { key: 'annorlunda', label: 'Vad gör jag annorlunda nästa vecka?', value: answers.annorlunda },
      { key: 'text', label: 'Till ansvarspersonen', value: text }
    ]
  });
}

export async function acknowledgeAttempt(p: Program, attemptId: string) {
  await updateProgram(p.id, { attempts: p.attempts.map((a) => (a.id === attemptId ? { ...a, acknowledged: true } : a)) });
}

/** Nödbromsen: pausa utan konsekvens. */
export async function pauseProgram(p: Program, reason: string, wellbeing = false) {
  const pos = position(p, dateKey());
  await updateProgram(p.id, { status: 'pausad', pause: { since: dateKey(), dayInWeek: pos?.day ?? 1, reason, wellbeing } });
}

export async function resumeProgram(p: Program) {
  if (!p.pause) return updateProgram(p.id, { status: 'aktiv' });
  // Fortsätt på samma dag i veckan som när du pausade.
  const weekStart = p.weekStart && p.weekStart > dateKey() ? p.weekStart : addDays(dateKey(), -(p.pause.dayInWeek - 1));
  await updateProgram(p.id, { status: 'aktiv', weekStart, pause: undefined });
}

/** Om något tyder på att du mår mycket dåligt: pausa kraven. Hälsa går före programmet. */
export async function pauseForWellbeing() {
  const p = await currentProgram();
  if (p && p.status === 'aktiv') await pauseProgram(p, 'Pausad för att du verkade må dåligt.', true);
}

export async function requestQuit(p: Program) {
  await updateProgram(p.id, { quitRequestedAt: Date.now() });
}
export async function cancelQuit(p: Program) {
  await updateProgram(p.id, { quitRequestedAt: undefined });
}
export async function confirmQuit(p: Program) {
  await updateProgram(p.id, { status: 'bruten', archived: true });
}

export async function addRemoved(p: Program, item: string) {
  const t = item.trim();
  if (!t) return;
  await updateProgram(p.id, { removed: Array.from(new Set([...p.removed, t])) });
}
export async function deleteRemoved(p: Program, item: string) {
  await updateProgram(p.id, { removed: p.removed.filter((r) => r !== item) });
}

export async function saveLetter(p: Program, text: string) {
  await updateProgram(p.id, { letter: { text, openAt: addMonths(dateKey(), 6) } });
}

/** Gå Omställningen igen, med högre krav. Varför och mätningar följer inte med, du börjar om från Dag 0. */
export async function restartProgram(p: Program, levelUp: boolean) {
  await updateProgram(p.id, { archived: true });
  return createProgram(levelUp ? p.level + 1 : p.level, { removed: p.removed });
}

/** Alla dagloggar för programmet, för framsteg och rad. */
export async function allLogs(programId: string): Promise<DayLog[]> {
  return db.programDays.where('programId').equals(programId).toArray();
}
