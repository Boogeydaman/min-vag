import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, NotebookPen, Sun, User, Wrench } from 'lucide-react';
import { useRoute, go } from './lib/router';
import { getSettings } from './lib/db';
import { markOpened } from './lib/data';
import { getUI, setUI, useUI } from './lib/store';
import { setupBackButton } from './lib/native';
import { DEFAULT_SETTINGS } from './lib/types';
import { ResetFab, ResetOverlay } from './components/Reset';
import { CrisisNotice } from './components/CrisisNotice';
import { ToastHost } from './components/ui';
import { Today, MorningFlow, EveningFlow } from './views/Today';
import { ToolsList, ToolRun } from './views/Tools';
import { Journal, EntryEditor } from './views/Journal';
import { Library, LessonDetail, LessonEditor } from './views/Library';
import { MeHome, DirectionPage, ValuesPage, StatsPage, SettingsPage, AboutPage, SupportPage } from './views/Me';
import { LockScreen } from './views/Lock';
import { Hub, ContractPage, WhyPage, PausePage, QuitPage } from './omstallning/Hub';
import { Dag0 } from './omstallning/Dag0';
import { TaskPage, ChallengePage, TimerPage } from './omstallning/Task';
import { ReportPage } from './omstallning/Report';
import { ProgressPage, BaselinePage, LifeWeeksPage } from './omstallning/Progress';
import { pauseForWellbeing, syncProgram } from './omstallning/data';

const TABS = [
  { path: '/idag', label: 'Idag', icon: Sun },
  { path: '/verktyg', label: 'Verktyg', icon: Wrench },
  { path: '/dagbok', label: 'Dagbok', icon: NotebookPen },
  { path: '/bibliotek', label: 'Bibliotek', icon: BookOpen },
  { path: '/jag', label: 'Jag', icon: User }
];

function useTheme() {
  const s = useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = s.theme === 'morkt' || (s.theme === 'auto' && mq.matches);
      root.dataset.theme = dark ? 'morkt' : 'ljust';
      const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#f4efe6');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [s.theme]);
  useEffect(() => {
    document.documentElement.dataset.size = s.textSize;
  }, [s.textSize]);
}

/** Lås vid start, och när appen har legat i bakgrunden mer än en minut. */
function usePinLock() {
  useEffect(() => {
    getSettings().then((s) => s.pinHash && setUI({ locked: true }));
    let hiddenAt = 0;
    const onVis = async () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60_000) {
        const s = await getSettings();
        if (s.pinHash) setUI({ locked: true });
      }
      if (document.visibilityState === 'visible') void markOpened();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
}

function Screen({ parts, query }: { parts: string[]; query: URLSearchParams }) {
  const [a, b, c] = parts;
  switch (a) {
    case 'idag':
      if (b === 'morgon') return <MorningFlow val={query.get('val') ?? undefined} />;
      if (b === 'kvall') return <EveningFlow />;
      return <Today />;
    case 'verktyg':
      return b ? <ToolRun id={b} /> : <ToolsList />;
    case 'dagbok':
      if (b === 'ny') return <EntryEditor lessonId={query.get('lektion') ?? undefined} />;
      return b ? <EntryEditor key={b} id={b} /> : <Journal />;
    case 'bibliotek':
      if (b === 'nytt') return <LessonEditor />;
      if (b === 'redigera' && c) return <LessonEditor id={c} />;
      return b ? <LessonDetail id={b} /> : <Library />;
    case 'omstallning':
      switch (b) {
        case 'dag0': return <Dag0 />;
        case 'uppgift': return <TaskPage />;
        case 'utmaning': return <ChallengePage />;
        case 'timer': return <TimerPage />;
        case 'rapport': return <ReportPage />;
        case 'framsteg': return <ProgressPage />;
        case 'grundniva': return <BaselinePage />;
        case 'livsveckor': return <LifeWeeksPage />;
        case 'kontrakt': return <ContractPage />;
        case 'varfor': return <WhyPage />;
        case 'paus': return <PausePage />;
        case 'avsluta': return <QuitPage />;
        default: return <Hub />;
      }
    case 'jag':
      switch (b) {
        case 'riktning': return <DirectionPage />;
        case 'varderingar': return <ValuesPage />;
        case 'statistik': return <StatsPage />;
        case 'installningar': return <SettingsPage />;
        case 'om': return <AboutPage />;
        case 'stod': return <SupportPage />;
        default: return <MeHome />;
      }
    default:
      return <Today />;
  }
}

export default function App() {
  const { parts, query, path } = useRoute();
  const locked = useUI((s) => s.locked);
  const crisis = useUI((s) => s.crisisNotice);

  // Hälsa går före programmet: pausa Omställningens krav om något tyder på att du mår mycket dåligt.
  useEffect(() => {
    if (crisis) void pauseForWellbeing();
  }, [crisis]);
  useTheme();
  usePinLock();

  useEffect(() => {
    void markOpened();
    void syncProgram();
    void setupBackButton({
      closeOverlay: () => {
        const ui = getUI();
        if (ui.resetOpen || ui.crisisNotice) {
          setUI({ resetOpen: false, crisisNotice: false });
          return true;
        }
        return false;
      }
    });
  }, []);

  // Genvägar: #/reset öppnar reset-flödet direkt.
  useEffect(() => {
    if (path === '/reset') {
      go('/idag', { replace: true });
      setUI({ resetOpen: true });
    }
  }, [path]);

  const inFlow = (parts[0] === 'verktyg' && parts[1]) || (parts[0] === 'idag' && (parts[1] === 'morgon' || parts[1] === 'kvall'));
  const tab = '/' + (parts[0] ?? 'idag');

  if (locked) return <LockScreen />;

  return (
    <div className="app">
      <main key={path}>
        <Screen parts={parts} query={query} />
      </main>
      {!inFlow && (
        <nav className="tabbar" aria-label="Huvudmeny">
          <ul>
            {TABS.map((t) => {
              const Ico = t.icon;
              const active = tab === t.path;
              return (
                <li key={t.path}>
                  <a href={'#' + t.path} aria-current={active ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(t.path, { replace: parts.length <= 1 }); }}>
                    <Ico size={22} strokeWidth={active ? 2 : 1.7} aria-hidden />
                    {t.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      <ResetFab raised={!!inFlow} />
      <ResetOverlay />
      <CrisisNotice />
      <ToastHost />
    </div>
  );
}
