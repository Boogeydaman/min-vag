import { Heart } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { toggleFavorite } from '../lib/data';
import type { Lesson } from '../lib/types';

export function FavButton({ id }: { id: string }) {
  const fav = useLiveQuery(() => db.favorites.get(id), [id]);
  return (
    <button
      className={`icon-btn ${fav ? 'active' : ''}`}
      onClick={() => toggleFavorite(id)}
      aria-pressed={!!fav}
      aria-label={fav ? 'Ta bort från favoriter' : 'Spara som favorit'}
    >
      <Heart size={22} strokeWidth={1.8} fill={fav ? 'currentColor' : 'none'} />
    </button>
  );
}

export function QuoteBlock({ text, av }: { text: string; av: string }) {
  return (
    <blockquote className="quote">
      ”{text}”<cite>{av}</cite>
    </blockquote>
  );
}

/** Kortets kärna: titel, kärna, citat, källa och reflektionsfråga. */
export function LessonCore({ lesson, showQuote = true }: { lesson: Lesson; showQuote?: boolean }) {
  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="tag accent">{lesson.kalla}</span>
        {lesson.teman.slice(0, 2).map((t) => (
          <span key={t} className="tag">{t}</span>
        ))}
      </div>
      <h2>{lesson.titel}</h2>
      <p>{lesson.karna}</p>
      {showQuote && lesson.citat && <QuoteBlock {...lesson.citat} />}
      <p className="serif" style={{ fontStyle: 'italic', color: 'var(--accent-strong)', margin: '12px 0 0' }}>{lesson.fraga}</p>
    </>
  );
}
