import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { pick, TEXTS } from './content';

export const isNative = () => Capacitor.isNativePlatform();

/** Spara eller dela en fil. På telefonen öppnas dela-menyn, i webbläsaren laddas filen ner. */
export async function saveFile(filename: string, content: string, mime: string) {
  if (isNative()) {
    const res = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({ title: filename, url: res.uri, dialogTitle: 'Spara eller dela' });
    return;
  }
  const blob = new Blob([content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const MORNING_ID = 101;
const EVENING_ID = 102;

function hm(t: string) {
  const [hour, minute] = t.split(':').map(Number);
  return { hour, minute };
}

/** Schemalägger (eller tar bort) dagliga påminnelser. Returnerar en kort status att visa. */
export async function applyReminders(on: boolean, morning: string, evening: string): Promise<string> {
  if (!isNative()) return 'web';
  await LocalNotifications.cancel({ notifications: [{ id: MORNING_ID }, { id: EVENING_ID }] }).catch(() => {});
  if (!on) return 'av';
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return 'nekad';
  await LocalNotifications.createChannel({
    id: 'paminnelser',
    name: 'Påminnelser',
    description: 'Morgon och kväll',
    importance: 3,
    vibration: false
  }).catch(() => {});
  await LocalNotifications.schedule({
    notifications: [
      {
        id: MORNING_ID,
        title: 'Min väg',
        body: pick(['Kärlek eller rädsla?', 'Vad kan du påverka idag? Börja där.', 'Du är alltid i början.']),
        channelId: 'paminnelser',
        schedule: { on: hm(morning), allowWhileIdle: true }
      },
      {
        id: EVENING_ID,
        title: 'Min väg',
        body: pick(['Dagen är nästan över. Vill du titta tillbaka på den?', TEXTS.kvallsslut[0]]),
        channelId: 'paminnelser',
        schedule: { on: hm(evening), allowWhileIdle: true }
      }
    ]
  });
  return 'pa';
}

/** Kalenderfil med dagliga påminnelser, för webbversionen. */
export function remindersIcs(morning: string, evening: string): string {
  const today = new Date();
  const d = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const ev = (id: string, t: string, title: string, body: string) => {
    const { hour, minute } = hm(t);
    const start = `${d}T${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}00`;
    return [
      'BEGIN:VEVENT',
      `UID:${id}@min-vag`,
      `DTSTAMP:${d}T000000Z`,
      `DTSTART:${start}`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      `SUMMARY:${title}`,
      `DESCRIPTION:${body}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${title}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT'
    ].join('\r\n');
  };
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Min väg//SV',
    ev('morgon', morning, 'Min väg – morgon', 'Kärlek eller rädsla?'),
    ev('kvall', evening, 'Min väg – kväll', 'Dagen är nästan över. Vill du titta tillbaka på den?'),
    'END:VCALENDAR'
  ].join('\r\n');
}

/** Androids bakåtknapp: stäng reset först, gå annars bakåt i appen, och lämna appen först från startsidan. */
export async function setupBackButton(handlers: { closeOverlay: () => boolean }) {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', ({ canGoBack }) => {
    if (handlers.closeOverlay()) return;
    const atRoot = ['', '#/idag', '#/verktyg', '#/dagbok', '#/bibliotek', '#/jag'].includes(window.location.hash);
    if (canGoBack && !atRoot) window.history.back();
    else if (window.location.hash !== '#/idag') window.location.hash = '/idag';
    else void App.minimizeApp();
  });
}
