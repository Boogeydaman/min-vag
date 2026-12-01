import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Answer, ChoiceStep, Entry, EntryType, Step } from '../lib/types';
import { saveEntry } from '../lib/data';
import { Breath } from '../components/Breath';
import { MoodPicker } from '../components/ui';
import { ControlCircle, controlToAnswers, initialItems, type CItem } from './ControlCircle';
import { ZoomOut } from './ZoomOut';

export type Answers = Record<string, string | number | CItem[] | undefined>;

function visible(step: Step, a: Answers) {
  if (!step.visaOm) return true;
  const v = a[step.visaOm.key];
  const want = Array.isArray(step.visaOm.ar) ? step.visaOm.ar : [step.visaOm.ar];
  return typeof v === 'string' && want.includes(v);
}

const optValue = (o: ChoiceStep['alternativ'][number]) => (typeof o === 'string' ? o : o.v);

/** Gör om svaren till läsbara rader för dagboken. */
export function toAnswerList(steps: Step[], a: Answers): Answer[] {
  const out: Answer[] = [];
  for (const s of steps) {
    if (!visible(s, a)) continue;
    if (s.type === 'kontroll') {
      const items = a[s.key];
      if (Array.isArray(items)) out.push(...controlToAnswers(items));
      continue;
    }
    if (!('key' in s)) continue;
    const v = a[s.key];
    if (v === undefined || v === '' || Array.isArray(v)) continue;
    let value = String(v);
    if (s.type === 'scale') value = `${v} av ${s.max}`;
    out.push({ key: s.key, label: s.fraga, value });
  }
  return out;
}

function hasContent(a: Answers) {
  return Object.values(a).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== ''));
}

export interface FlowProps {
  name: string;
  steps: Step[];
  initial?: Answers;
  entryType: EntryType;
  toolId?: string;
  tags?: string[];
  /** Extra fält som räknas fram ur svaren, t.ex. kärlek/rädsla och humör. */
  derive?: (a: Answers) => Partial<Entry>;
  renderEnd: (a: Answers, entryId: string | undefined) => ReactNode;
  onFinish?: (a: Answers, entryId: string | undefined) => void | Promise<void>;
  onExit: () => void;
  /** Egna steg (type: 'custom'), t.ex. pelarloggen i kvällsgenomgången. */
  renderCustom?: (id: string, ctx: { next: () => void; prev: () => void }) => ReactNode;
}

export function FlowRunner({ name, steps, initial, entryType, toolId, tags, derive, renderEnd, onFinish, onExit, renderCustom }: FlowProps) {
  const [answers, setAnswers] = useState<Answers>(initial ?? {});
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [breathDone, setBreathDone] = useState(false);
  const entryId = useRef<string | undefined>(undefined);
  const headRef = useRef<HTMLHeadingElement>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const vis = useMemo(() => steps.filter((s) => visible(s, answers)), [steps, answers]);
  const step = vis[Math.min(idx, vis.length - 1)];

  // Allt sparas automatiskt i dagboken medan du skriver.
  useEffect(() => {
    if (!hasContent(answers)) return;
    const t = setTimeout(() => {
      saving.current = saving.current.then(async () => {
        entryId.current = await saveEntry({
          id: entryId.current,
          type: entryType,
          toolId,
          title: name,
          tags: tags ?? [],
          answers: toAnswerList(steps, answers),
          ...derive?.(answers)
        });
      });
    }, 500);
    return () => clearTimeout(t);
  }, [answers]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setBreathDone(false);
    headRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [idx, done]);

  const set = (key: string, v: Answers[string]) => setAnswers((a) => ({ ...a, [key]: v }));

  const finish = async () => {
    await saving.current;
    if (hasContent(answers)) {
      entryId.current = await saveEntry({
        id: entryId.current,
        type: entryType,
        toolId,
        title: name,
        tags: tags ?? [],
        answers: toAnswerList(steps, answers),
        ...derive?.(answers)
      });
    }
    await onFinish?.(answers, entryId.current);
    setDone(true);
  };

  const next = () => {
    if (idx >= vis.length - 1) void finish();
    else setIdx(idx + 1);
  };
  const prev = () => (idx > 0 ? setIdx(idx - 1) : onExit());

  const progress = done ? 100 : Math.round(((idx + 1) / (vis.length + 1)) * 100);

  const top = (
    <>
      <div className="flow-top">
        <button className="icon-btn" onClick={onExit} aria-label="Stäng (allt är sparat)">
          <X size={22} />
        </button>
        <span className="name">{name}</span>
        <span style={{ width: 44 }} />
      </div>
      <div className="progress" aria-hidden>
        <div style={{ width: progress + '%' }} />
      </div>
    </>
  );

  if (done) {
    return (
      <div className="flow">
        {top}
        <div className="flow-body fade-up">{renderEnd(answers, entryId.current)}</div>
      </div>
    );
  }

  if (!step) return null;

  if (step.type === 'custom') {
    return (
      <div className="flow">
        {top}
        {renderCustom?.(step.id, { next, prev })}
      </div>
    );
  }

  if (step.type === 'kontroll') {
    const from = String(answers[step.fran ?? 'stor'] ?? '');
    const items = Array.isArray(answers[step.key]) ? (answers[step.key] as CItem[]) : initialItems(from);
    return (
      <div className="flow">
        {top}
        <ControlCircle key={idx} items={items} onChange={(v) => set(step.key, v)} onDone={next} onBack={prev} />
      </div>
    );
  }

  const value = 'key' in step ? answers[step.key] : undefined;
  const isLast = idx >= vis.length - 1;
  let nextLabel = isLast ? 'Klar' : 'Nästa';
  if ((step.type === 'text' || step.type === 'mood' || step.type === 'choice' || step.type === 'scale') && (value === undefined || value === ''))
    nextLabel = isLast ? 'Klar' : 'Hoppa över';

  return (
    <div className="flow">
      {top}
      <div className="flow-body fade-up" key={idx}>
        {step.type === 'text' && (
          <>
            <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.fraga}</h2>
            {step.hjalp && <p className="flow-help">{step.hjalp}</p>}
            <textarea
              className={`textarea ${step.stor ? 'tall' : step.kort ? 'short' : ''}`}
              value={String(value ?? '')}
              onChange={(e) => set(step.key, e.target.value)}
              aria-label={step.fraga}
              placeholder="Skriv här …"
            />
          </>
        )}

        {step.type === 'scale' && (
          <>
            <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.fraga}</h2>
            <div className="scale" role="group" aria-label={step.fraga} style={{ gridTemplateColumns: `repeat(${step.max - step.min + 1}, 1fr)` }}>
              {Array.from({ length: step.max - step.min + 1 }, (_, i) => step.min + i).map((n) => (
                <button key={n} aria-pressed={value === n} onClick={() => set(step.key, n)}>
                  {n}
                </button>
              ))}
            </div>
            {step.etiketter && (
              <div className="scale-labels">
                <span>{step.etiketter[0]}</span>
                <span>{step.etiketter[1]}</span>
              </div>
            )}
          </>
        )}

        {step.type === 'choice' && (
          <ChoiceView step={step} value={typeof value === 'string' ? value : undefined} headRef={headRef}
            onPick={(v) => set(step.key, v)}
          />
        )}

        {step.type === 'info' && (
          <>
            {step.titel && <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.titel}</h2>}
            <p className="flow-q" ref={step.titel ? undefined : headRef} tabIndex={-1} style={{ fontSize: '1.35rem' }}>{step.text}</p>
          </>
        )}

        {step.type === 'breath' && (
          <>
            {step.text && <h2 className="flow-q center" ref={headRef} tabIndex={-1}>{step.text}</h2>}
            <Breath count={step.antal} onDone={() => setBreathDone(true)} />
          </>
        )}

        {step.type === 'zoom' && (
          <>
            <h2 className="flow-q" ref={headRef} tabIndex={-1}>Zooma ut.</h2>
            <ZoomOut onDone={() => setBreathDone(true)} />
          </>
        )}

        {step.type === 'mood' && (
          <>
            <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.fraga}</h2>
            <MoodPicker value={value as never} onChange={(m) => set(step.key, m)} />
          </>
        )}
      </div>

      <div className="flow-actions">
        <button className="btn secondary" onClick={prev}>{idx === 0 ? 'Avbryt' : 'Tillbaka'}</button>
        <button className="btn" onClick={next}>
          {(step.type === 'breath' || step.type === 'zoom') && !breathDone ? 'Hoppa över' : nextLabel}
        </button>
      </div>
    </div>
  );
}

function ChoiceView({
  step,
  value,
  onPick,
  headRef
}: {
  step: ChoiceStep;
  value?: string;
  onPick: (v: string) => void;
  headRef: React.RefObject<HTMLHeadingElement>;
}) {
  const options = step.alternativ.map(optValue);
  const isOwn = value !== undefined && !options.includes(value);
  const [own, setOwn] = useState(isOwn ? value : '');

  if (step.stora) {
    return (
      <>
        <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.fraga}</h2>
        {step.hjalp && <p className="flow-help">{step.hjalp}</p>}
        <div className="big-choice">
          {step.alternativ.map((o, i) => {
            const v = optValue(o);
            return (
              <button key={v} className={i === 0 ? 'love' : 'fear'} aria-pressed={value === v} onClick={() => onPick(v)}>
                {v}
                {typeof o !== 'string' && o.besk && <small>{o.besk}</small>}
              </button>
            );
          })}
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="flow-q" ref={headRef} tabIndex={-1}>{step.fraga}</h2>
      {step.hjalp && <p className="flow-help">{step.hjalp}</p>}
      <div className="option-list" role="group" aria-label={step.fraga}>
        {step.alternativ.map((o) => {
          const v = optValue(o);
          return (
            <button key={v} className="option" aria-pressed={value === v} onClick={() => { setOwn(''); onPick(v); }}>
              {v}
              {typeof o !== 'string' && o.besk && <small>{o.besk}</small>}
            </button>
          );
        })}
        {step.fritt && (
          <input
            className="input"
            placeholder="Eller med egna ord …"
            value={own}
            onChange={(e) => { setOwn(e.target.value); onPick(e.target.value); }}
            aria-label="Eget svar"
          />
        )}
      </div>
    </>
  );
}
