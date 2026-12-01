// Åtgärder som läser och skriver i databasen.
import { db, getSettings, TABLES, uid, updateSettings } from './db';
import { dateKey } from './dates';
import { LESSONS, TEXTS, toolById, moodWord, ENTRY_TYPE_LABEL } from './content';
import { answersToMarkdown, containsAny, entryText, pickLesson } from './logic';
import { setUI } from './store';
import type { Choice, Entry, Lesson } from './types';

export async function markOpened() {
  const date = dateKey();
  const d = await db.days.get(date);
  if (!d) await db.days.put({ date, firstOpen: Date.now() });
}

const crisisShown = new Set<string>();

/** Visar stödnotisen (en gång per nyckel) om texten tyder på att du mår riktigt dåligt. */
export function checkCrisis(text: string, key: string): boolean {
  if (crisisShown.has(key) || !containsAny(text, TEXTS.krisord)) return false;
  crisisShown.add(key);
  setUI({ crisisNotice: true });
  return true;
}

/** Sparar ett inlägg (skapar eller uppdaterar) och tittar efter ord som tyder på kris. */
export async function saveEntry(e: Partial<Entry> & { type: Entry['type'] }): Promise<string> {
  const now = Date.now();
  const id = e.id ?? uid();
  const existing = e.id ? await db.entries.get(e.id) : undefined;
  const entry: Entry = {
    answers: [],
    tags: [],
    ...existing,
    ...e,
    id,
    createdAt: existing?.createdAt ?? e.createdAt ?? now,
    date: existing?.date ?? e.date ?? dateKey(now),
    updatedAt: now
  } as Entry;
  await db.entries.put(entry);
  // Visa stödnotisen en gång per inlägg, inte vid varje automatisk sparning.
  checkCrisis(entryText(entry), id);
  return id;
}

export async function deleteEntry(id: string) {
  await db.entries.delete(id);
}

export async function allLessons(): Promise<Lesson[]> {
  const custom = await db.customLessons.orderBy('createdAt').toArray();
  return [...LESSONS, ...custom];
}

export async function lessonById(id: string): Promise<Lesson | undefined> {
  return LESSONS.find((l) => l.id === id) ?? (await db.customLessons.get(id));
}

async function recentSeen(): Promise<string[]> {
  const rows = await db.seen.orderBy('ts').reverse().limit(60).toArray();
  return rows.map((r) => r.lessonId);
}

/** Dagens kort: samma hela dagen tills du ber om ett annat. */
export async function todaysLesson(): Promise<Lesson | undefined> {
  const date = dateKey();
  const day = await db.days.get(date);
  if (day?.wisdomId) {
    const l = await lessonById(day.wisdomId);
    if (l) return l;
  }
  return anotherLesson();
}

export async function anotherLesson(): Promise<Lesson | undefined> {
  const date = dateKey();
  const [lessons, recent, favs, day] = await Promise.all([
    allLessons(),
    recentSeen(),
    db.favorites.toArray(),
    db.days.get(date)
  ]);
  const exclude = day?.wisdomId ? [day.wisdomId] : [];
  const l = pickLesson(lessons, recent, new Set(favs.map((f) => f.id)), exclude);
  if (!l) return undefined;
  await db.days.put({ ...(day ?? { date, firstOpen: Date.now() }), wisdomId: l.id });
  await db.seen.add({ lessonId: l.id, ts: Date.now() });
  return l;
}

export async function toggleFavorite(id: string) {
  const f = await db.favorites.get(id);
  if (f) await db.favorites.delete(id);
  else await db.favorites.put({ id, ts: Date.now() });
}

export async function setVirtue(virtue: string) {
  const date = dateKey();
  const day = await db.days.get(date);
  await db.days.put({ ...(day ?? { date, firstOpen: Date.now() }), virtue });
}

export async function logReset(choice?: Choice) {
  await db.resets.add({ ts: Date.now(), date: dateKey(), choice });
}

// ---------- Export / import ----------

export async function exportAll(): Promise<string> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  // PIN-koden följer inte med i backupen, så att en gammal kod inte låser en ny telefon.
  data.settings = (data.settings as Record<string, unknown>[]).map(({ pinHash: _p, pinSalt: _s, ...rest }) => rest);
  return JSON.stringify({ app: 'min-vag', version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}

export async function importAll(json: string): Promise<{ entries: number }> {
  const parsed = JSON.parse(json);
  if (parsed?.app !== 'min-vag' || typeof parsed.data !== 'object') {
    throw new Error('Filen ser inte ut att vara en backup från Min väg.');
  }
  const settings = await getSettings();
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = parsed.data[t];
      await db.table(t).clear();
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
  // Behåll PIN-koden på den här enheten.
  if (settings.pinHash) await updateSettings({ pinHash: settings.pinHash, pinSalt: settings.pinSalt });
  return { entries: Array.isArray(parsed.data.entries) ? parsed.data.entries.length : 0 };
}

export async function exportJournalMarkdown(): Promise<string> {
  const entries = await db.entries.orderBy('createdAt').toArray();
  const lines: string[] = ['# Min väg – dagbok', '', `Exporterad ${new Date().toLocaleString('sv-SE')}`, ''];
  let lastDate = '';
  for (const e of entries) {
    if (e.date !== lastDate) {
      lines.push('', `## ${e.date}`, '');
      lastDate = e.date;
    }
    const tool = toolById(e.toolId);
    const head = [
      new Date(e.createdAt).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }),
      tool?.namn ?? e.title ?? ENTRY_TYPE_LABEL[e.type],
      e.mood ? `humör: ${moodWord(e.mood)}` : '',
      e.choice ? (e.choice === 'karlek' ? 'valde kärlek' : 'valde rädsla') : ''
    ].filter(Boolean);
    lines.push(`### ${head.join(' · ')}`, '');
    if (e.prompt) lines.push(`*${e.prompt}*`, '');
    const ans = answersToMarkdown(e.answers);
    if (ans) lines.push(ans, '');
    if (e.text?.trim()) lines.push(e.text.trim(), '');
    if (e.tags.length) lines.push(e.tags.map((t) => '#' + t).join(' '), '');
  }
  return lines.join('\n');
}

export async function deleteEverything() {
  await db.delete();
  localStorage.clear();
  sessionStorage.clear();
}
