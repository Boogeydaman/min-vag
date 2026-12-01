export type Mood = 1 | 2 | 3 | 4 | 5;
export type Choice = 'karlek' | 'radsla';
export type EntryType = 'morgon' | 'kvall' | 'verktyg' | 'fritt' | 'omstallning';

export interface Answer {
  key: string;
  label: string;
  value: string;
}

export interface Entry {
  id: string;
  createdAt: number;
  updatedAt: number;
  date: string; // ÅÅÅÅ-MM-DD (lokal tid)
  type: EntryType;
  toolId?: string;
  title?: string;
  answers: Answer[];
  text?: string;
  prompt?: string;
  mood?: Mood;
  tags: string[];
  choice?: Choice;
  lessonId?: string;
}

export interface Quote {
  text: string;
  av: string;
}

export interface Lesson {
  id: string;
  titel: string;
  teman: string[];
  kalla: string;
  verktyg?: string;
  karna: string;
  forklaring: string;
  praktik: string;
  fraga: string;
  citat?: Quote;
  extraCitat?: Quote;
  egen?: boolean;
  createdAt?: number;
}

export interface DayState {
  date: string;
  firstOpen: number;
  virtue?: string;
  wisdomId?: string;
}

export interface SeenLog {
  id?: number;
  lessonId: string;
  ts: number;
}

export interface ResetLog {
  id?: number;
  ts: number;
  date: string;
  choice?: Choice;
}

export interface DirectionVersion {
  id: string;
  createdAt: number;
  fields: Record<string, string>;
}

export interface Value {
  id: string;
  name: string;
  text: string;
  order: number;
  createdAt: number;
}

export interface Settings {
  id: 'main';
  theme: 'auto' | 'ljust' | 'morkt';
  textSize: 'normal' | 'stor' | 'storre';
  remindersOn: boolean;
  morningTime: string; // HH:MM
  eveningTime: string;
  pinHash?: string;
  pinSalt?: string;
  birthDate?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  theme: 'auto',
  textSize: 'normal',
  remindersOn: false,
  morningTime: '07:30',
  eveningTime: '21:00'
};

// ---- Verktygsdefinitioner (src/content/tools.json) ----

export interface ShowIf {
  key: string;
  ar: string | string[];
}

export type ChoiceOption = string | { v: string; besk?: string };

interface StepBase {
  visaOm?: ShowIf;
}

export interface TextStep extends StepBase {
  type: 'text';
  key: string;
  fraga: string;
  hjalp?: string;
  kort?: boolean;
  stor?: boolean;
  valfri?: boolean;
}
export interface ScaleStep extends StepBase {
  type: 'scale';
  key: string;
  fraga: string;
  min: number;
  max: number;
  etiketter?: [string, string];
}
export interface ChoiceStep extends StepBase {
  type: 'choice';
  key: string;
  fraga: string;
  hjalp?: string;
  alternativ: ChoiceOption[];
  fritt?: boolean;
  stora?: boolean;
}
export interface InfoStep extends StepBase {
  type: 'info';
  titel?: string;
  text: string;
  lesson?: string;
}
export interface BreathStep extends StepBase {
  type: 'breath';
  antal: number;
  text?: string;
}
export interface ControlStep extends StepBase {
  type: 'kontroll';
  key: string;
  fran?: string;
}
export interface ZoomStep extends StepBase {
  type: 'zoom';
}
export interface MoodStep extends StepBase {
  type: 'mood';
  key: string;
  fraga: string;
}

export interface CustomStep extends StepBase {
  type: 'custom';
  id: string;
}

export type Step = CustomStep | TextStep | ScaleStep | ChoiceStep | InfoStep | BreathStep | ControlStep | ZoomStep | MoodStep;

export interface ToolDef {
  id: string;
  namn: string;
  kort: string;
  ikon: string;
  effekt?: 'dygd' | 'riktning';
  lektioner?: string[];
  steg: Step[];
  avslut: { text: string; av?: string };
}
