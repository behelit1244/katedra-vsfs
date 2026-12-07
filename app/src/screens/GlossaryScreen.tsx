import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FlipHorizontal,
  Layers,
  Printer,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CheatSheetModal } from '../components/CheatSheetModal';
import { getCourseGlossary } from '../data';
import { SUBJECT_LIST, SUBJECTS } from '../data/subjects';
import { SubjectId } from '../types';

const MASTERED_TERMS_KEY = 'katedra_mastered_terms_v1';

export const GlossaryScreen: React.FC = () => {
  const { savedTerms, toggleSaveTerm, isTermSaved } = useApp();

  const [tab, setTab] = useState<'saved' | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [hideMastered, setHideMastered] = useState(false);
  const [masteredKeys, setMasteredKeys] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(MASTERED_TERMS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [flashcardMode, setFlashcardMode] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  const [renderLimit, setRenderLimit] = useState(80);

  const toggleMasteredTerm = (termKey: string) => {
    setMasteredKeys((prev) => {
      const next = prev.includes(termKey)
        ? prev.filter((k) => k !== termKey)
        : [...prev, termKey];
      try {
        localStorage.setItem(MASTERED_TERMS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const courseGlossary = useMemo(() => getCourseGlossary(), []);

  const visibleTerms = useMemo(() => {
    const base =
      tab === 'saved'
        ? savedTerms.map((t) => ({
            termKey: t.termKey,
            term: t.term,
            translationRu: t.translationRu,
            note: t.note,
            subject: t.subject,
          }))
        : courseGlossary.map((t) => ({
            termKey: t.termKey,
            term: t.term,
            translationRu: t.translationRu,
            note: t.note,
            subject: t.subject,
          }));

    const q = query.trim().toLowerCase();
    return base.filter((item) => {
      if (hideMastered && masteredKeys.includes(item.termKey)) return false;
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.translationRu.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    });
  }, [tab, savedTerms, courseGlossary, subjectFilter, query, hideMastered, masteredKeys]);

  useEffect(() => {
    setRenderLimit(80);
  }, [tab, subjectFilter, query, hideMastered]);

  const savedKeySet = useMemo(() => new Set(savedTerms.map((t) => t.termKey)), [savedTerms]);
  const displayedTerms = useMemo(
    () => visibleTerms.slice(0, renderLimit),
    [visibleTerms, renderLimit]
  );

  const safeCardIdx =
    visibleTerms.length > 0 ? Math.min(cardIndex, visibleTerms.length - 1) : 0;
  const currentCard = visibleTerms[safeCardIdx];

  // Keyboard shortcuts for Flashcard Mode: Space = flip, Left/Right = prev/next, M = mark known
  useEffect(() => {
    if (!flashcardMode || visibleTerms.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === ' ') {
        e.preventDefault();
        setCardFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCardIndex((i) => (i + 1) % visibleTerms.length);
        setCardFlipped(false);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCardIndex((i) => (i - 1 + visibleTerms.length) % visibleTerms.length);
        setCardFlipped(false);
      } else if ((e.key === 'm' || e.key === 'M') && currentCard) {
        e.preventDefault();
        toggleMasteredTerm(currentCard.termKey);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flashcardMode, visibleTerms.length, currentCard]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Inline Term Lookup · Bilingual Terminology
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            My Glossary
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted max-w-2xl leading-relaxed">
            Domain terms saved with one tap during practice sessions, plus the complete bilingual
            glossary across all 3 VŠFS courses with built-in flashcards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCheatSheetOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-paper-border bg-paper-card px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper-subtle transition-colors"
            title="Build a printable Pre-Exam Review Sheet (PDF)"
          >
            <Printer className="h-4 w-4" />
            <span>Cheat Sheet (PDF)</span>
          </button>

          <button
            type="button"
            disabled={visibleTerms.length === 0}
            onClick={() => {
              setFlashcardMode((v) => !v);
              setCardIndex(0);
              setCardFlipped(false);
            }}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
              flashcardMode
                ? 'bg-ink text-paper'
                : visibleTerms.length > 0
                ? 'border border-ink bg-paper-card text-ink hover:bg-ink hover:text-paper'
                : 'bg-paper-subtle text-ink-faint cursor-not-allowed'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>{flashcardMode ? 'Back to List' : 'Flashcards'}</span>
          </button>
        </div>
      </header>

      {/* Tabs + Search + Subject Filters */}
      <section className="rounded-2xl border border-paper-border bg-paper-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-paper-subtle p-1 border border-paper-border self-start">
            <button
              type="button"
              onClick={() => {
                setTab('saved');
                setCardIndex(0);
                setCardFlipped(false);
              }}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                tab === 'saved'
                  ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Saved Terms ({savedTerms.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('all');
                setCardIndex(0);
                setCardFlipped(false);
              }}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                tab === 'all'
                  ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              All Course Terms ({courseGlossary.length})
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCardIndex(0);
              }}
              placeholder="Search terms (EN or translation)..."
              className="w-full min-h-[40px] rounded-xl border border-paper-border bg-paper pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('all');
              setCardIndex(0);
            }}
            className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-medium ${
              subjectFilter === 'all'
                ? 'border-ink bg-ink text-paper'
                : 'border-paper-border bg-paper text-ink-muted'
            }`}
          >
            All Courses
          </button>
          {SUBJECT_LIST.map((subj) => (
            <button
              key={subj.id}
              type="button"
              onClick={() => {
                setSubjectFilter(subj.id);
                setCardIndex(0);
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium ${
                subjectFilter === subj.id
                  ? 'border-ink bg-ink text-paper'
                  : 'border-paper-border bg-paper text-ink-muted'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: subj.accent }} />
              {subj.shortName}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              setHideMastered((v) => !v);
              setCardIndex(0);
            }}
            className={`sm:ml-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
              hideMastered
                ? 'border-emerald-600/50 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                : 'border-paper-border bg-paper text-ink-muted hover:text-ink'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Hide Known ({masteredKeys.length})</span>
          </button>
        </div>
      </section>

      {/* Interactive Flashcard Flip Mode */}
      {flashcardMode && currentCard ? (
        <section className="mx-auto max-w-xl space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-ink-muted">
            <span>
              Card {safeCardIdx + 1} of {visibleTerms.length}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 font-semibold ${
                SUBJECTS[currentCard.subject].badgeClass
              }`}
            >
              {SUBJECTS[currentCard.subject].shortName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setCardFlipped((f) => !f)}
            className="group w-full min-h-[260px] rounded-2xl border border-paper-border bg-paper-card p-7 sm:p-10 shadow-editorial flex flex-col items-center justify-center text-center transition-all hover:border-ink-faint active:scale-[0.99]"
          >
            {!cardFlipped ? (
              <>
                <span className="text-[11px] font-semibold uppercase tracking-widest text-ink-faint">
                  Exam Term (EN)
                </span>
                <h2 className="mt-4 font-editorial text-3xl sm:text-4xl font-medium text-ink">
                  {currentCard.term}
                </h2>
                <span className="mt-6 inline-flex items-center gap-1.5 text-xs text-ink-faint group-hover:text-ink">
                  <FlipHorizontal className="h-3.5 w-3.5" />
                  Tap card to flip
                </span>
              </>
            ) : (
              <div className="animate-fade-scale">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                  Translation &amp; Context Note
                </span>
                <h3 className="mt-3 font-editorial text-2xl sm:text-3xl font-semibold text-ink">
                  {currentCard.translationRu}
                </h3>
                {currentCard.note && (
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted max-w-md mx-auto">
                    {currentCard.note}
                  </p>
                )}
                <p className="mt-5 font-mono text-xs text-ink-faint">{currentCard.term}</p>
              </div>
            )}
          </button>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i - 1 + visibleTerms.length) % visibleTerms.length);
                setCardFlipped(false);
              }}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-paper-border bg-paper-card px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-subtle"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => toggleMasteredTerm(currentCard.termKey)}
              className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                masteredKeys.includes(currentCard.termKey)
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-paper-border bg-paper-subtle text-ink hover:bg-paper-border/60'
              }`}
              title="Shortcut: M"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{masteredKeys.includes(currentCard.termKey) ? 'Known' : 'Know it'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i + 1) % visibleTerms.length);
                setCardFlipped(false);
              }}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:opacity-90"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : visibleTerms.length === 0 ? (
        <div className="rounded-2xl border border-paper-border bg-paper-card p-10 text-center">
          <Bookmark className="mx-auto h-9 w-9 text-ink-faint" />
          <h2 className="mt-3 font-editorial text-xl font-medium text-ink">
            {tab === 'saved' ? 'No saved terms yet' : 'No matching terms found'}
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted max-w-md mx-auto">
            {tab === 'saved'
              ? 'Tap any underlined domain term during a quiz and click "Save to Glossary", or bookmark entries from the "All Course Terms" tab.'
              : 'Try adjusting your search query or course filter.'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayedTerms.map((entry) => {
              const saved = savedKeySet.has(entry.termKey) || isTermSaved(entry.term, entry.subject);
              const subj = SUBJECTS[entry.subject];
              return (
                <article
                  key={entry.termKey}
                  className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${subj.badgeClass}`}
                      >
                        {subj.shortName}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSaveTerm(entry, entry.subject)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                          saved
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-paper-subtle text-ink-muted hover:text-ink'
                        }`}
                      >
                        {saved ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-3.5 w-3.5" />
                            <span>Save</span>
                          </>
                        )}
                      </button>
                    </div>

                    <h3 className="mt-2 font-editorial text-xl font-semibold text-ink">
                      {entry.term}
                    </h3>
                    <p className="mt-1 text-sm font-medium text-ink">{entry.translationRu}</p>
                    {entry.note && (
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{entry.note}</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {visibleTerms.length > renderLimit && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRenderLimit((n) => n + 120)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-paper-border bg-paper-card px-5 py-2 text-xs sm:text-sm font-semibold text-ink hover:bg-paper-subtle transition-colors"
              >
                Show 120 More ({visibleTerms.length - renderLimit} remaining)
              </button>
              <button
                type="button"
                onClick={() => setRenderLimit(visibleTerms.length)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink transition-colors"
              >
                Show All ({visibleTerms.length})
              </button>
            </div>
          )}
        </>
      )}

      <CheatSheetModal
        open={cheatSheetOpen}
        onClose={() => setCheatSheetOpen(false)}
        initialSubject={subjectFilter}
      />
    </div>
  );
};
