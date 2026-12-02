import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Languages, X } from 'lucide-react';
import { GlossaryTerm, SubjectId } from '../types';
import { useApp } from '../context/AppContext';

interface InlineTranslatableTextProps {
  text: string;
  glossaryTerms: GlossaryTerm[];
  subject: SubjectId;
  highlightEnabled: boolean;
  className?: string;
  stopOptionClick?: boolean;
}

interface TextSegment {
  text: string;
  matchedTerm?: GlossaryTerm;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenizeText(text: string, terms: GlossaryTerm[]): TextSegment[] {
  if (!terms || terms.length === 0) return [{ text }];

  // Sort longest first so multi-word domain phrases match before substrings
  const sorted = [...terms]
    .filter((t) => t.term && t.term.trim().length > 1)
    .sort((a, b) => b.term.length - a.term.length);

  if (sorted.length === 0) return [{ text }];

  const pattern = sorted.map((t) => escapeRegExp(t.term.trim())).join('|');
  const regex = new RegExp(`(?<![\\w-])(${pattern})(?![\\w-])`, 'gi');

  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index) });
    }
    const matchedStr = match[0];
    const matchedTerm = sorted.find(
      (t) => t.term.trim().toLowerCase() === matchedStr.toLowerCase()
    );
    segments.push({ text: matchedStr, matchedTerm });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ text }];
}

export const InlineTranslatableText: React.FC<InlineTranslatableTextProps> = ({
  text,
  glossaryTerms,
  subject,
  highlightEnabled,
  className = '',
  stopOptionClick = false,
}) => {
  const { toggleSaveTerm, isTermSaved } = useApp();
  const [activeTerm, setActiveTerm] = useState<GlossaryTerm | null>(null);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number } | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const segments = useMemo(
    () => (highlightEnabled ? tokenizeText(text, glossaryTerms) : [{ text }]),
    [text, glossaryTerms, highlightEnabled]
  );

  useEffect(() => {
    if (!activeTerm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTerm(null);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setActiveTerm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [activeTerm]);

  const handleTermClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    termObj: GlossaryTerm
  ) => {
    if (stopOptionClick) {
      e.stopPropagation();
    }
    e.preventDefault();

    if (activeTerm?.term.toLowerCase() === termObj.term.toLowerCase()) {
      setActiveTerm(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const cardW = 310;
    const clampedLeft = Math.max(
      12,
      Math.min(rect.left + rect.width / 2 - cardW / 2, viewportW - cardW - 12)
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow > 190 ? rect.bottom + 8 : Math.max(12, rect.top - 175);

    setPopoverPos({ top, left: clampedLeft });
    setActiveTerm(termObj);
  };

  const saved = activeTerm ? isTermSaved(activeTerm.term, subject) : false;

  return (
    <>
      <span className={className}>
        {segments.map((seg, idx) => {
          if (!seg.matchedTerm) {
            return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
          }
          const isSavedChip = isTermSaved(seg.matchedTerm.term, subject);
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => handleTermClick(e, seg.matchedTerm!)}
              className={`glossary-chip ${isSavedChip ? 'glossary-chip-saved' : ''}`}
              title={`Tap to translate: ${seg.matchedTerm.term}`}
            >
              {seg.text}
            </button>
          );
        })}
      </span>

      {/* Desktop Floating Popover (>= 768px) */}
      {activeTerm && popoverPos && (
        <div
          ref={popoverRef}
          onClick={(e) => e.stopPropagation()}
          style={{ top: popoverPos.top, left: popoverPos.left }}
          className="hidden md:block fixed z-50 w-[310px] rounded-xl border border-paper-border bg-paper-card p-4 shadow-popover animate-fade-scale text-left"
          role="dialog"
          aria-label={`Translation for ${activeTerm.term}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-faint">
              <Languages className="h-3.5 w-3.5" />
              <span>Domain Translation</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTerm(null)}
              className="rounded-md p-1 text-ink-faint hover:bg-paper-subtle hover:text-ink"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1.5 font-editorial text-base font-semibold text-ink">
            {activeTerm.term}
          </p>
          <p className="mt-1 text-sm font-medium text-ink">
            {activeTerm.translationRu}
          </p>
          {activeTerm.note && (
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              <span className="font-semibold text-ink-faint uppercase tracking-wide text-[10px] mr-1">
                Context note:
              </span>
              {activeTerm.note}
            </p>
          )}
          <div className="mt-3 pt-2.5 border-t border-paper-border flex justify-end">
            <button
              type="button"
              onClick={() => toggleSaveTerm(activeTerm, subject)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                saved
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-paper-subtle text-ink hover:bg-paper-border/60'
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
                  <span>Save to Glossary</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Bottom Sheet (< 768px) */}
      {activeTerm && (
        <div
          className="md:hidden fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-[1px]"
          onClick={(e) => {
            e.stopPropagation();
            setActiveTerm(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl border-t border-paper-border bg-paper-card p-5 pb-7 shadow-popover animate-sheet-up text-left"
            role="dialog"
            aria-label={`Translation for ${activeTerm.term}`}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-paper-border" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-ink-faint">
                  <Languages className="h-3.5 w-3.5" />
                  Domain Translation
                </span>
                <h4 className="mt-1 font-editorial text-xl font-semibold text-ink">
                  {activeTerm.term}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveTerm(null)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-paper-subtle text-ink-muted"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-base font-medium text-ink">
              {activeTerm.translationRu}
            </p>
            {activeTerm.note && (
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                <span className="font-semibold text-ink-faint uppercase tracking-wide text-[11px] mr-1">
                  Context note:
                </span>
                {activeTerm.note}
              </p>
            )}
            <button
              type="button"
              onClick={() => toggleSaveTerm(activeTerm, subject)}
              className={`mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                saved
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-ink text-paper hover:opacity-90'
              }`}
            >
              {saved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" />
                  <span>Saved to Glossary</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  <span>Save to Glossary</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
