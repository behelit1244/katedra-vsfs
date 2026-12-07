import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Flame,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getGradeBadgeStyle, getGradeVerdict, SUBJECT_LIST, SUBJECTS } from '../data/subjects';
import { computeSubjectReadiness, daysUntilExam, getWeakestTopics } from '../lib/engine';
import { ProgressRing } from '../components/ProgressRing';
import { AppScreen, SubjectId } from '../types';

export const DashboardScreen: React.FC = () => {
  const {
    progressMap,
    sessions,
    settings,
    streak,
    setScreen,
    startSession,
    savedSession,
    resumeSavedSession,
    discardSavedSession,
    updateExamDate,
    syncStatus,
    user,
  } = useApp();

  const [editingDateFor, setEditingDateFor] = useState<SubjectId | null>(null);

  const readinessList = useMemo(
    () =>
      SUBJECT_LIST.map((subj) => ({
        meta: subj,
        stats: computeSubjectReadiness(subj.id, progressMap, settings.swapThreshold),
      })),
    [progressMap, settings.swapThreshold]
  );

  const totalMistakes = useMemo(
    () => Object.values(progressMap).filter((p) => p.inMistakePool).length,
    [progressMap]
  );

  const highConfidenceMistakes = useMemo(
    () =>
      Object.values(progressMap).filter((p) => p.inMistakePool && p.highConfidenceError).length,
    [progressMap]
  );

  const totalMasteredQuestions = useMemo(
    () => readinessList.reduce((sum, item) => sum + item.stats.retiredVariantsCount, 0),
    [readinessList]
  );

  const totalBankQuestions = useMemo(
    () => readinessList.reduce((sum, item) => sum + item.stats.totalQuestions, 0),
    [readinessList]
  );

  // Pick the next best subject for Today's Plan — rotating away from the subject just completed!
  const lastCompletedSubject = sessions.length > 0 ? sessions[0].subject : null;

  const recommendedSubject = useMemo(() => {
    return [...readinessList].sort((a, b) => {
      // Push the just-completed subject after the others unless the others are 100% mastered
      const justDidA = a.meta.id === lastCompletedSubject && a.stats.masteryPct < 100 ? 1 : 0;
      const justDidB = b.meta.id === lastCompletedSubject && b.stats.masteryPct < 100 ? 1 : 0;
      if (justDidA !== justDidB) return justDidA - justDidB;

      const da = daysUntilExam(settings.examDates[a.meta.id]);
      const db = daysUntilExam(settings.examDates[b.meta.id]);
      const scoreA = a.stats.masteryPct + da * 2;
      const scoreB = b.stats.masteryPct + db * 2;
      return scoreA - scoreB;
    })[0];
  }, [readinessList, settings.examDates, lastCompletedSubject]);

  const greetingName = settings.displayName?.trim()
    ? `, ${settings.displayName.trim()}`
    : '';

  return (
    <div className="space-y-7">
      {/* Editorial Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            VŠFS Winter Exam Session · Year 1
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Good day{greetingName}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted max-w-xl leading-relaxed">
            Calm, evidence-based exam prep built on cognitive science: active recall, fresh
            question variations after {settings.swapThreshold} correct answers, and inline partial
            translation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setScreen('profile')}
          className="self-start sm:self-auto inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-card px-3.5 py-2 text-xs font-medium text-ink shadow-xs hover:bg-paper-subtle transition-colors"
        >
          {syncStatus === 'synced' ? (
            <>
              <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Cloud Synced</span>
            </>
          ) : syncStatus === 'syncing' ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600" />
              <span>Syncing...</span>
            </>
          ) : (
            <>
              <CloudOff className="h-3.5 w-3.5 text-ink-faint" />
              <span>{user ? 'Local Cache' : 'Guest Mode (Local)'}</span>
            </>
          )}
        </button>
      </header>

      {/* Unfinished Session Auto-Resume Banner (appears ONLY when a session was interrupted) */}
      {savedSession && savedSession.questionIds.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/[0.07] p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-fade-scale">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-300">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Continue Where You Left Off
              </div>
              <div className="text-sm font-medium text-ink truncate">
                {savedSession.config.title} ·{' '}
                <span className="font-mono text-xs text-ink-muted">
                  Question {Math.min(savedSession.currentIndex + 1, savedSession.questionIds.length)}/
                  {savedSession.questionIds.length}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resumeSavedSession}
              className="inline-flex min-h-[40px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-paper hover:opacity-90"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={discardSavedSession}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-paper-border bg-paper-card text-ink-muted hover:text-ink"
              title="Discard saved session"
              aria-label="Discard saved session"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Today's Plan + Mistakes Pool Hero Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Today's Study Plan Card */}
        <div className="lg:col-span-7 rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-6 shadow-editorial flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-faint">
              <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Today&apos;s Study Plan</span>
            </div>
            <h2 className="mt-2 font-editorial text-2xl font-medium text-ink">
              {recommendedSubject.stats.answeredConcepts > 0 ? 'Next Smart Session' : 'Start Smart Study'} — {recommendedSubject.meta.name}
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">
              <span className="font-mono font-semibold text-ink">
                {Math.max(0, recommendedSubject.stats.totalConcepts - recommendedSubject.stats.answeredConcepts)}
              </span>{' '}
              unseen topics ready · exam in{' '}
              <span className="font-mono font-semibold text-ink">
                {daysUntilExam(settings.examDates[recommendedSubject.meta.id])}d
              </span>{' '}
              (rotates across courses &amp; serves fresh questions every run).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                startSession({
                  subject: recommendedSubject.meta.id,
                  mode: 'smart',
                  examTierFilter: 'balanced',
                  selectedTopics: [],
                  title: `Smart Study · ${recommendedSubject.meta.name}`,
                })
              }
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 active:scale-[0.99] transition-all"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Smart Study</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setScreen(`course-${recommendedSubject.meta.id}` as AppScreen)
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-paper-border bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-subtle transition-colors"
            >
              <span>Choose Lectures</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mistakes Pool Alert Card */}
        <div
          className={`lg:col-span-5 rounded-2xl border p-5 sm:p-6 shadow-editorial flex flex-col justify-between gap-4 ${
            totalMistakes > 0
              ? 'border-rose-500/35 bg-rose-500/[0.05] dark:bg-rose-500/[0.09]'
              : 'border-paper-border bg-paper-card'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Mistakes Pool
              </span>
              {highConfidenceMistakes > 0 && (
                <span className="rounded-full bg-rose-600/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {highConfidenceMistakes} high-confidence
                </span>
              )}
            </div>

            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tabular-nums text-ink">
                {totalMistakes}
              </span>
              <span className="text-sm text-ink-muted">
                {totalMistakes === 0
                  ? 'mistakes — all clear!'
                  : totalMistakes === 1
                  ? 'question waiting for review'
                  : 'questions waiting for review'}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              {totalMistakes > 0
                ? 'High-confidence errors (Hypercorrection) come first. Each item clears only after 2 consecutive correct answers.'
                : 'Any missed question enters here immediately on answer — even if you exit a session on question 1.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {totalMistakes > 0 ? (
              <button
                type="button"
                onClick={() =>
                  startSession({
                    subject: 'all',
                    mode: 'mistakes',
                    examTierFilter: 'balanced',
                    selectedTopics: [],
                    title: 'Mistakes Pool Drill',
                  })
                }
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-700 hover:bg-rose-800 px-4 py-2.5 text-sm font-medium text-white transition-colors"
              >
                <span>Drill Mistakes</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setScreen('mistakes')}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-paper-border bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-subtle transition-colors"
              >
                <span>Open Mistakes Pool</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3 Subject Readiness Cards */}
      <section>
        <div className="flex items-baseline justify-between mb-3.5">
          <h2 className="font-editorial text-xl font-medium text-ink">
            VŠFS Exam Readiness
          </h2>
          <span className="text-xs text-ink-faint">Click any exam date to adjust countdown</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {readinessList.map(({ meta, stats }) => {
            const examDate = settings.examDates[meta.id];
            const daysLeft = daysUntilExam(examDate);
            const isEditingDate = editingDateFor === meta.id;
            const verdict = getGradeVerdict(stats.predictedGrade);
            const weakest = getWeakestTopics(stats, 2);
            const weakTopicNumbers = weakest.topics.map((t) => t.topicNumber);

            return (
              <article
                key={meta.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial hover:border-ink-faint/60 transition-all"
              >
                {/* Top Accent Hairline */}
                <div
                  className="absolute inset-x-5 top-0 h-[3px] rounded-b-full opacity-90"
                  style={{ backgroundColor: meta.accent }}
                />

                <div>
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.code}
                      </span>
                      <h3 className="mt-2 font-editorial text-xl font-semibold text-ink leading-snug">
                        {meta.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-ink-faint truncate">{meta.professor}</p>
                    </div>
                    <ProgressRing percent={stats.masteryPct} color={meta.ringColor} size={62} />
                  </div>

                  {/* Predicted Grade + Exam Countdown */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-paper-subtle/70 px-3 py-2.5 border border-paper-border/70">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                        If Exam Tomorrow
                      </div>
                      {stats.isCalibrated ? (
                        <>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex h-6 min-w-[26px] shrink-0 items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold ${getGradeBadgeStyle(
                                stats.predictedGrade
                              )}`}
                            >
                              {stats.predictedGrade}
                            </span>
                            <span className="text-[11px] font-medium text-ink truncate">
                              {verdict.shortLabel}
                            </span>
                          </div>
                          {stats.accuracyRatio !== null && (
                            <div className="mt-0.5 font-mono text-[10px] text-ink-faint tabular-nums">
                              Current form {Math.round(stats.accuracyRatio * 100)}%
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="mt-1 font-mono text-xs font-semibold text-ink tabular-nums">
                            Calibrating ({stats.answeredQuestionsCount}/{stats.calibrationTarget})
                          </div>
                          <div className="mt-0.5 text-[10px] text-ink-faint truncate">
                            Answer {stats.calibrationTarget - stats.answeredQuestionsCount} more Q
                          </div>
                        </>
                      )}
                    </div>

                    <div className="rounded-xl bg-paper-subtle/70 px-3 py-2.5 border border-paper-border/70">
                      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                        <span>Exam Date</span>
                        <Calendar className="h-3 w-3" />
                      </div>
                      {isEditingDate ? (
                        <div className="mt-1 flex items-center gap-1">
                          <input
                            type="date"
                            value={examDate}
                            onChange={(e) => updateExamDate(meta.id, e.target.value)}
                            className="w-full rounded border border-paper-border bg-paper-card px-1 py-0.5 text-[11px] text-ink"
                          />
                          <button
                            type="button"
                            onClick={() => setEditingDateFor(null)}
                            className="rounded bg-ink p-1 text-paper"
                            aria-label="Save date"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEditingDateFor(meta.id)}
                          className="mt-1 text-left font-mono text-xs font-semibold text-ink hover:underline tabular-nums"
                          title="Edit exam date"
                        >
                          in {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Weakest 2 Topics + 1-Tap Gap Closer */}
                  {weakest.topics.length > 0 && (
                    <div className="mt-3 rounded-xl border border-paper-border/80 bg-paper/70 px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                        <span>Priority Weak Topics</span>
                        <span className="font-mono tabular-nums">
                          {weakest.gapQuestionsCount} Q
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {weakest.topics.map((t) => (
                          <li
                            key={t.topicNumber}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-ink">
                              <strong className="font-mono text-[11px] text-ink-muted">
                                L{t.topicNumber}
                              </strong>{' '}
                              {t.title}
                            </span>
                            {t.mistakeCount > 0 ? (
                              <span className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                                {t.mistakeCount} err
                              </span>
                            ) : (
                              <span className="shrink-0 font-mono text-[10px] text-ink-faint tabular-nums">
                                {t.masteryPct}%
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Studied & Mastered Summary */}
                  <div className="mt-3 flex items-center justify-between text-xs text-ink-muted">
                    <span>
                      Studied:{' '}
                      <strong className="font-mono text-ink">
                        {stats.answeredConcepts}/{stats.totalConcepts}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      <strong className="font-mono text-ink">{stats.retiredVariantsCount}</strong>{' '}
                      mastered
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-paper-border space-y-2">
                  {weakTopicNumbers.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        startSession({
                          subject: meta.id,
                          mode: 'smart',
                          examTierFilter: 'balanced',
                          selectedTopics: weakTopicNumbers,
                          title: `Close Gaps · ${meta.shortName} (L${weakTopicNumbers.join(', L')})`,
                        })
                      }
                      style={{ backgroundColor: meta.accent }}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.99] transition-all"
                    >
                      <Target className="h-3.5 w-3.5" />
                      <span>
                        Close Gaps (L{weakTopicNumbers.join(' & L')})
                      </span>
                    </button>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScreen(`course-${meta.id}` as AppScreen)}
                      className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-paper-border bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-paper-subtle transition-colors"
                    >
                      <span>Open Course</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        startSession({
                          subject: meta.id,
                          mode: 'smart',
                          examTierFilter: 'balanced',
                          selectedTopics: [],
                          title: `Smart Study · ${meta.name}`,
                        })
                      }
                      className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-paper-border bg-paper-subtle px-3 py-2 text-xs font-semibold text-ink hover:bg-paper-border/40 transition-colors"
                      title={`Full Smart Study · ${meta.name}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>All</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom Activity Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-paper-border bg-paper-card p-4 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-xl font-semibold tabular-nums text-ink">
              {streak.days} {streak.days === 1 ? 'day' : 'days'}
            </div>
            <div className="text-xs text-ink-muted">Active study streak</div>
          </div>
        </div>

        <div className="rounded-2xl border border-paper-border bg-paper-card p-4 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-xl font-semibold tabular-nums text-ink">
              {totalMasteredQuestions} / {totalBankQuestions}
            </div>
            <div className="text-xs text-ink-muted">Mastered Questions</div>
          </div>
        </div>

        <div className="rounded-2xl border border-paper-border bg-paper-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-faint">
            Latest Session
          </div>
          {sessions.length > 0 ? (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink truncate">
                  {sessions[0].subject === 'all'
                    ? 'All Courses'
                    : SUBJECTS[sessions[0].subject].shortName}{' '}
                  ·{' '}
                  {sessions[0].mode === 'exam'
                    ? 'Exam Simulator'
                    : sessions[0].mode === 'mistakes'
                    ? 'Mistakes Pool'
                    : sessions[0].mode === 'interleaved'
                    ? 'Topic & Case Drill'
                    : 'Smart Study'}
                </div>
                <div className="text-xs text-ink-muted font-mono tabular-nums">
                  {sessions[0].correctAnswers}/{sessions[0].totalQuestions} correct
                </div>
              </div>
              {sessions[0].predictedGrade && (
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border font-mono text-xs font-bold ${getGradeBadgeStyle(
                    sessions[0].predictedGrade
                  )}`}
                >
                  {sessions[0].predictedGrade}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-ink-muted">
              Launch your first Smart Study session above.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
