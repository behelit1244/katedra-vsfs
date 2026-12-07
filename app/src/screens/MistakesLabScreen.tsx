import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Play,
  Printer,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CheatSheetModal } from '../components/CheatSheetModal';
import { QUESTION_MAP } from '../data';
import { SUBJECT_LIST, SUBJECTS } from '../data/subjects';
import { SubjectId } from '../types';

export const MistakesLabScreen: React.FC = () => {
  const { progressMap, startSession } = useApp();
  const [filterSubject, setFilterSubject] = useState<SubjectId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const mistakes = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return Object.values(progressMap)
      .filter((p) => p.inMistakePool && QUESTION_MAP[p.questionId])
      .filter((p) => filterSubject === 'all' || p.subject === filterSubject)
      .filter((p) => {
        if (!qLower) return true;
        const q = QUESTION_MAP[p.questionId];
        return (
          q.stem.toLowerCase().includes(qLower) ||
          q.topic.toLowerCase().includes(qLower) ||
          q.explanation.toLowerCase().includes(qLower)
        );
      })
      .sort((a, b) => {
        const hcDiff = Number(b.highConfidenceError) - Number(a.highConfidenceError);
        if (hcDiff !== 0) return hcDiff;
        return b.wrongCount - a.wrongCount;
      });
  }, [progressMap, filterSubject, searchQuery]);

  const hypercorrectionCount = useMemo(
    () => mistakes.filter((m) => m.highConfidenceError).length,
    [mistakes]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-rose-700 dark:text-rose-400">
            Incorrect Queue · Hypercorrection Priority
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Mistakes Pool
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted max-w-2xl leading-relaxed">
            Every missed question enters here immediately on answer. An item clears from the pool
            only after <strong className="text-ink">2 consecutive correct answers</strong>.
            High-confidence mistakes are pinned to the top for maximum retention gain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCheatSheetOpen(true)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-paper-border bg-paper-card px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper-subtle transition-colors"
            title="Build a printable Pre-Exam Review Sheet (PDF)"
          >
            <Printer className="h-4 w-4" />
            <span>Cheat Sheet (PDF)</span>
          </button>

          <button
            type="button"
            disabled={mistakes.length === 0}
            onClick={() =>
              startSession({
                subject: filterSubject,
                mode: 'mistakes',
                examTierFilter: 'balanced',
                selectedTopics: [],
                title:
                  filterSubject === 'all'
                    ? 'Drill Mistakes (All Courses)'
                    : `Drill Mistakes · ${SUBJECTS[filterSubject].shortName}`,
              })
            }
            className={`inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${
              mistakes.length > 0
                ? 'bg-rose-700 text-white hover:bg-rose-800 active:scale-[0.99]'
                : 'bg-paper-subtle text-ink-faint cursor-not-allowed'
            }`}
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Drill Mistakes ({mistakes.length})</span>
          </button>
        </div>
      </header>

      {/* Subject Filter Chips + Quick Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterSubject('all')}
            className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filterSubject === 'all'
                ? 'border-ink bg-ink text-paper'
                : 'border-paper-border bg-paper-card text-ink-muted hover:text-ink'
            }`}
          >
            All Courses
          </button>
          {SUBJECT_LIST.map((subj) => {
            const count = Object.values(progressMap).filter(
              (p) => p.inMistakePool && p.subject === subj.id && QUESTION_MAP[p.questionId]
            ).length;
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => setFilterSubject(subj.id)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filterSubject === subj.id
                    ? 'border-ink bg-ink text-paper'
                    : 'border-paper-border bg-paper-card text-ink-muted hover:text-ink'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: subj.accent }}
                />
                <span>{subj.shortName}</span>
                <span className="font-mono text-[11px] opacity-80">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter mistakes..."
            className="w-full min-h-[38px] rounded-xl border border-paper-border bg-paper-card pl-8 pr-3 py-1.5 text-xs text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      {/* Hypercorrection Summary Banner */}
      {hypercorrectionCount > 0 && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/[0.06] p-4 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-relaxed text-ink">
            <strong className="font-semibold text-rose-700 dark:text-rose-300">
              {hypercorrectionCount} High-Confidence {hypercorrectionCount === 1 ? 'Mistake' : 'Mistakes'} (Hypercorrection):
            </strong>{' '}
            research by Butterfield &amp; Metcalfe (2001) shows correcting high-confidence errors
            yields the strongest long-term memory update — these are prioritized first in your drill
            queue.
          </div>
        </div>
      )}

      {/* Mistakes List */}
      {mistakes.length === 0 ? (
        <div className="rounded-2xl border border-paper-border bg-paper-card p-10 text-center shadow-editorial">
          <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-3 font-editorial text-2xl font-medium text-ink">
            Mistakes Pool is Empty
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted max-w-md mx-auto">
            {filterSubject === 'all'
              ? 'Great work! You have cleared all mistakes or haven’t missed any questions yet.'
              : `No open mistakes in ${SUBJECTS[filterSubject].name} right now.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {mistakes.map((prog) => {
            const q = QUESTION_MAP[prog.questionId];
            if (!q) return null;
            const meta = SUBJECTS[q.subject];
            const correctOpt = q.options.find((o) => o.isCorrect);

            return (
              <article
                key={prog.questionId}
                className={`rounded-2xl border bg-paper-card p-5 shadow-editorial ${
                  prog.highConfidenceError
                    ? 'border-rose-500/45 ring-1 ring-rose-500/15'
                    : 'border-paper-border'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {prog.highConfidenceError && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/15 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        High-Confidence Mistake
                      </span>
                    )}
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.shortName} · Lecture {q.topicNumber}
                    </span>
                    <span className="text-xs text-ink-faint">Missed: {prog.wrongCount}x</span>
                  </div>

                  {/* Clear streak indicator: 0/2 or 1/2 */}
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-paper-border bg-paper-subtle px-2.5 py-1 font-mono text-[11px] text-ink-muted">
                    <span>Clear streak:</span>
                    <strong className="text-ink">{prog.mistakeClearStreak}/2</strong>
                  </div>
                </div>

                <h3 className="font-editorial text-lg font-medium text-ink leading-snug">
                  {q.stem}
                </h3>

                {correctOpt && (
                  <p className="mt-2.5 rounded-xl bg-paper-subtle/70 border border-paper-border/80 px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
                    <strong className="text-ink">Key takeaway:</strong> {q.explanation}
                  </p>
                )}

                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-faint min-w-0">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{q.sourceRef}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      startSession({
                        subject: q.subject,
                        mode: 'mistakes',
                        examTierFilter: 'balanced',
                        selectedTopics: [],
                        specificQuestionIds: [q.id],
                        title: `Targeted Review · ${meta.shortName} L${q.topicNumber}`,
                      })
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-paper-border bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:bg-paper-subtle transition-colors"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    <span>Practice now</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CheatSheetModal
        open={cheatSheetOpen}
        onClose={() => setCheatSheetOpen(false)}
        initialSubject={filterSubject}
      />
    </div>
  );
};
