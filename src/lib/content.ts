import lessonsJson from '../content/lessons.json';
import toolsJson from '../content/tools.json';
import textsJson from '../content/texts.json';
import type { Lesson, ToolDef } from './types';

export const LESSONS = lessonsJson as Lesson[];
export const TOOLS = toolsJson as ToolDef[];
export const TEXTS = textsJson;

export const THEMES = [
  'Kontroll', 'Nuet', 'Släppa taget', 'Känslor', 'Mod', 'Ärlighet',
  'Vara sig själv', 'Perspektiv', 'Mening', 'Gränser', 'Relationer'
];

export const SOURCES = ['Stoicismen', 'Taoismen', 'Jim Carrey', 'Charles Bukowski', 'George Carlin', 'Att vara sig själv', 'Omställningen'];

export const MOODS: { v: 1 | 2 | 3 | 4 | 5; ord: string }[] = [
  { v: 1, ord: 'tung' },
  { v: 2, ord: 'orolig' },
  { v: 3, ord: 'okej' },
  { v: 4, ord: 'lugn' },
  { v: 5, ord: 'ljus' }
];

export const moodWord = (m?: number) => MOODS.find((x) => x.v === m)?.ord;

export const toolById = (id?: string) => TOOLS.find((t) => t.id === id);

export const ENTRY_TYPE_LABEL: Record<string, string> = {
  morgon: 'Morgon',
  kvall: 'Kväll',
  verktyg: 'Verktyg',
  fritt: 'Fritt',
  omstallning: 'Omställningen'
};

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
