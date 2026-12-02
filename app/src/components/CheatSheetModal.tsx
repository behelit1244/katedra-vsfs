import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, BookOpen, Check, FileText, Printer, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCourseGlossary, QUESTION_MAP } from '../data';
import { SUBJECT_LIST, SUBJECTS } from '../data/subjects';
import { SubjectId } from '../types';

interface CheatSheetModalProps {
  open: boolean;
  onClose: () => void;
  initialSubject?: SubjectId | 'all';
}

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({
  open,
  onClose,
  initialSubject = 'all',
}) => {
  const { progressMap, savedTerms, activeSession } = useApp();
  const isExamMode = activeSession?.mode === 'exam';

  const [subject, setSubject] = useState<SubjectId | 'all'>(initialSubject);
  const [includeMistakes, setIncludeMistakes] = useState(true);
  const [includeSavedTerms, setIncludeSavedTerms] = useState(true);
  const [includeCourseTerms, setIncludeCourseTerms] = useState(false);

  const courseGlossary = useMemo(() => getCourseGlossary(), []);

  // Sync initial subject & smart defaults each time modal opens
  useEffect(() => {
    if (!open) return;
    setSubject(initialSubject);

    const hasPersonalMistakes = Object.values(progressMap).some(
      (p) => p.inMistakePool && QUESTION_MAP[p.questionId]
    );
    const hasPersonalTerms = savedTerms.length > 0;
    setIncludeMistakes(true);
    setIncludeSavedTerms(true);
    // If the student hasn't accumulated mistakes or saved terms yet, pre-enable top course terms so sheet is immediately useful
    setIncludeCourseTerms(!hasPersonalMistakes && !hasPersonalTerms);
  }, [open, initialSubject, progressMap, savedTerms.length]);

  // Toggle body class for clean @media print isolation + Escape key handler
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('printing-cheatsheet');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('printing-cheatsheet');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const filteredMistakes = useMemo(() => {
    return Object.values(progressMap)
      .filter((p) => p.inMistakePool && QUESTION_MAP[p.questionId])
      .filter((p) => subject === 'all' || p.subject === subject)
      .sort((a, b) => {
        const hcDiff = Number(b.highConfidenceError) - Number(a.highConfidenceError);
        if (hcDiff !== 0) return hcDiff;
        return b.wrongCount - a.wrongCount;
      });
  }, [progressMap, subject]);

  const filteredSavedTerms = useMemo(() => {
    return savedTerms.filter((t) => subject === 'all' || t.subject === subject);
  }, [savedTerms, subject]);

  const filteredCourseTerms = useMemo(() => {
    const savedKeys = new Set(filteredSavedTerms.map((t) => t.termKey));
    return courseGlossary
      .filter((t) => subject === 'all' || t.subject === subject)
      .filter((t) => !savedKeys.has(t.termKey))
      .slice(0, 24);
  }, [courseGlossary, filteredSavedTerms, subject]);

  const combinedTerms = useMemo(() => {
    const list: {
      termKey: string;
      term: string;
      translationRu: string;
      note?: string;
      subject: SubjectId;
      isSaved: boolean;
    }[] = [];

    if (includeSavedTerms) {
      for (const t of filteredSavedTerms) {
        list.push({ ...t, isSaved: true });
      }
    }
    if (includeCourseTerms) {
      for (const t of filteredCourseTerms) {
        list.push({ ...t, isSaved: false });
      }
    }
    return list;
  }, [includeSavedTerms, includeCourseTerms, filteredSavedTerms, filteredCourseTerms]);

  const visibleMistakes = includeMistakes ? filteredMistakes : [];
  const totalItems = visibleMistakes.length + combinedTerms.length;

  if (!open || isExamMode) return null;

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const subjectHeading =
    subject === 'all'
      ? 'All 3 VŠFS Courses (Private Law · Accounting · Economics)'
      : `${SUBJECTS[subject].name} (${SUBJECTS[subject].code})`;

  const modalContent = (
    <div
      className="cheat-sheet-portal fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Pre-Exam Review Sheet (Printable PDF)"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cheat-sheet-sheet relative w-full max-w-4xl rounded-2xl border border-paper-border bg-white text-[#1A1917] shadow-2xl overflow-hidden my-auto">
        {/* Top Controls Bar (hidden on print) */}
        <div className="no-print sticky top-0 z-10 border-b border-[#E3DEC9] bg-[#F7F5F0] px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1A1917] text-[#F7F5F0]">
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#1A1917] leading-tight">
                  Pre-Exam Review Sheet
                </h2>
                <p className="text-xs text-[#5B574E]">
                  Ready to print on A4 or save as PDF via your browser&apos;s print dialog
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={totalItems === 0}
                onClick={() => window.print()}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  totalItems > 0
                    ? 'bg-[#1A1917] text-[#F7F5F0] hover:opacity-90'
                    : 'bg-[#E3DEC9] text-[#8B8579] cursor-not-allowed'
                }`}
              >
                <Printer className="h-4 w-4" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close review sheet"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E3DEC9] bg-white text-[#5B574E] hover:text-[#1A1917]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filters & Section Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubject('all')}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  subject === 'all'
                    ? 'border-[#1A1917] bg-[#1A1917] text-white'
                    : 'border-[#E3DEC9] bg-white text-[#5B574E] hover:text-[#1A1917]'
                }`}
              >
                All Courses
              </button>
              {SUBJECT_LIST.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSubject(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    subject === s.id
                      ? 'border-[#1A1917] bg-[#1A1917] text-white'
                      : 'border-[#E3DEC9] bg-white text-[#5B574E] hover:text-[#1A1917]'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.accent }} />
                  <span>{s.shortName}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIncludeMistakes((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  includeMistakes
                    ? 'border-rose-700/40 bg-rose-50 text-rose-800'
                    : 'border-[#E3DEC9] bg-white text-[#8B8579]'
                }`}
              >
                {includeMistakes && <Check className="h-3 w-3" />}
                <span>Mistakes Pool ({filteredMistakes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setIncludeSavedTerms((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  includeSavedTerms
                    ? 'border-emerald-700/40 bg-emerald-50 text-emerald-800'
                    : 'border-[#E3DEC9] bg-white text-[#8B8579]'
                }`}
              >
                {includeSavedTerms && <Check className="h-3 w-3" />}
                <span>My Glossary ({filteredSavedTerms.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setIncludeCourseTerms((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  includeCourseTerms
                    ? 'border-amber-700/40 bg-amber-50 text-amber-900'
                    : 'border-[#E3DEC9] bg-white text-[#8B8579]'
                }`}
              >
                {includeCourseTerms && <Check className="h-3 w-3" />}
                <span>Top Course Terms (+{filteredCourseTerms.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Printable A4 Sheet Content */}
        <div className="max-h-[72vh] print:max-h-none overflow-y-auto print:overflow-visible p-5 sm:p-8 print:p-0 space-y-6 bg-white text-[#1A1917]">
          {/* Masthead */}
          <div className="border-b-2 border-[#1A1917] pb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#5B574E]">
                KATEDRA · PRE-EXAM REVIEW SHEET
              </div>
              <h1 className="mt-1 font-editorial text-2xl font-semibold text-[#1A1917] leading-tight">
                {subjectHeading}
              </h1>
            </div>
            <div className="text-right font-mono text-[11px] text-[#5B574E]">
              <div>{formattedDate}</div>
              <div>
                Mistakes: {visibleMistakes.length} · Terms: {combinedTerms.length}
              </div>
            </div>
          </div>

          {totalItems === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E3DEC9] bg-[#F7F5F0]/60 p-8 text-center">
              <p className="font-editorial text-lg text-[#1A1917]">
                No entries match the current filter
              </p>
              <p className="mt-1.5 text-xs text-[#5B574E] max-w-md mx-auto">
                Enable the <strong>Top Course Terms</strong> toggle above to generate a core
                terminology sheet right away, or answer a few questions in Smart Study.
              </p>
            </div>
          ) : (
            <>
              {/* Section 1: Mistakes Pool */}
              {visibleMistakes.length > 0 && (
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#1A1917] border-b border-[#E3DEC9] pb-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-700" />
                    <span>1. Personal Mistakes &amp; Exam Traps ({visibleMistakes.length})</span>
                  </h2>

                  <div className="space-y-2.5">
                    {visibleMistakes.map((prog, index) => {
                      const q = QUESTION_MAP[prog.questionId];
                      if (!q) return null;
                      const meta = SUBJECTS[q.subject];
                      const correctOpt = q.options.find((o) => o.isCorrect);

                      return (
                        <article
                          key={prog.questionId}
                          className="print-avoid-break rounded-xl border border-[#E3DEC9] bg-[#FDFCF9] print:bg-white p-3.5 text-xs leading-relaxed"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-[#1A1917]">
                                #{index + 1}
                              </span>
                              <span className="rounded border border-[#E3DEC9] bg-[#F7F5F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1A1917]">
                                {meta.shortName} · Lecture {q.topicNumber}
                              </span>
                              {prog.highConfidenceError && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-800">
                                  ★ High-Confidence Mistake
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-[#8B8579]">
                              {q.sourceRef}
                            </span>
                          </div>

                          <p className="font-semibold text-[#1A1917] text-[13px] leading-snug">
                            {q.stem}
                          </p>

                          {correctOpt && (
                            <p className="mt-1.5 text-[#146C53] font-semibold">
                              ✓ Correct: {correctOpt.text}
                            </p>
                          )}

                          <p className="mt-1 text-[#3D3A34]">
                            <strong>Rule:</strong> {q.explanation}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Section 2: Bilingual Terms */}
              {combinedTerms.length > 0 && (
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#1A1917] border-b border-[#E3DEC9] pb-1.5">
                    <BookOpen className="h-4 w-4 text-[#146C53]" />
                    <span>2. Bilingual Terminology EN → RU ({combinedTerms.length})</span>
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2.5">
                    {combinedTerms.map((item) => (
                      <div
                        key={item.termKey}
                        className="print-avoid-break rounded-lg border border-[#E3DEC9] bg-[#FDFCF9] print:bg-white px-3 py-2 text-xs leading-snug"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <strong className="font-semibold text-[#1A1917] text-[13px]">
                            {item.term}
                          </strong>
                          <span className="shrink-0 font-mono text-[9px] uppercase tracking-wider text-[#8B8579]">
                            {SUBJECTS[item.subject].shortName}
                          </span>
                        </div>
                        <div className="mt-0.5 font-medium text-[#146C53]">
                          {item.translationRu}
                        </div>
                        {item.note && (
                          <div className="mt-0.5 text-[11px] text-[#5B574E]">{item.note}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
