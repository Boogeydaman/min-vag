import Dexie, { type Table } from 'dexie';
import type { DayState, DirectionVersion, Entry, Lesson, ResetLog, SeenLog, Settings, Value } from './types';
import { DEFAULT_SETTINGS } from './types';
import type { DayLog, Program, WeekReport } from '../omstallning/model';

export class MinVagDB extends Dexie {
  entries!: Table<Entry, string>;
  customLessons!: Table<Lesson, string>;
  favorites!: Table<{ id: string; ts: number }, string>;
  days!: Table<DayState, string>;
  seen!: Table<SeenLog, number>;
  resets!: Table<ResetLog, number>;
  direction!: Table<DirectionVersion, string>;
  values!: Table<Value, string>;
  settings!: Table<Settings, string>;
  programs!: Table<Program, string>;
  programDays!: Table<DayLog, string>;
  programReports!: Table<WeekReport, string>;
  baseline!: Table<{ date: string; done: Record<string, boolean> }, string>;

  constructor() {
    super('min-vag');
    this.version(1).stores({
      entries: 'id, createdAt, date, type, toolId, *tags',
      customLessons: 'id, createdAt',
      favorites: 'id',
      days: 'date',
      seen: '++id, lessonId, ts',
      resets: '++id, ts, date',
      direction: 'id, createdAt',
      values: 'id, order',
      settings: 'id'
    });
    // Omställningen
    this.version(2).stores({
      programs: 'id, createdAt',
      programDays: 'id, programId, attemptId, date',
      programReports: 'id, programId',
      baseline: 'date'
    });
  }
}

export const db = new MinVagDB();

export const TABLES = ['entries', 'customLessons', 'favorites', 'days', 'seen', 'resets', 'direction', 'values', 'settings', 'programs', 'programDays', 'programReports', 'baseline'] as const;

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main');
  return { ...DEFAULT_SETTINGS, ...s };
}

export async function updateSettings(patch: Partial<Settings>) {
  const cur = await getSettings();
  await db.settings.put({ ...cur, ...patch, id: 'main' });
}

export function uid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
