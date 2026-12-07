import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckSquare,
  Clock,
  Layers,
  Play,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getGradeBadgeStyle, SUBJECTS } from '../data/subjects';
import { computeSubjectReadiness, daysUntilExam } from '../lib/engine';
import { ProgressRing } from '../components/ProgressRing';
import { ExamTierFilter, SessionSize, StudyMode, SubjectId } from '../types';

interface CourseHubScreenProps {
  subject: SubjectId;
}

export const CourseHubScreen: React.FC<CourseHubScreenProps> = ({ subject }) => {
  const { progressMap, settings, updateSettings, startSession } = useApp();
  const meta = SUBJECTS[subject];

  const [examTierFilter, setExamTierFilter] = useState<ExamTierFilter>('balanced');
  const [selectedTopics, setSelectedTopics] = useState<number[]>([]);
  const [econExamVariant, setEconExamVariant] = useState<'midterm' | 'final'>('final');
  const sessionSize: SessionSize = settings.defaultSessionSize ?? 12;

  const readiness = useMemo(
    () => computeSubjectReadiness(subject, progressMap, settings.swapThreshold),
    [subject, progressMap, settings.swapThreshold]
  );

  const daysLeft = daysUntilExam(settings.examDates[subject]);

  const toggleTopic = (topicNum: number) => {
    setSelectedTopics((prev) =>
      prev.includes(topicNum) ? prev.filter((n) => n !== topicNum) : [...prev, topicNum]
    );
  };

  const launchMode = (mode: StudyMode, overrideTopics?: number[]) => {
    const topicsToUse = overrideTopics ?? selectedTopics;
    const modeTitles: Record<StudyMode, string> = {
      smart: `Smart Study · ${meta.shortName}`,
      mistakes: `Mistakes Pool · ${meta.shortName}`,
      exam:
        subject === 'economics'
          ? `Exam Simulator (${econExamVariant === 'midterm' ? 'Midterm 8Q' : 'Final 11Q'}) · Economics`
          : `Exam Simulator · ${meta.shortName}`,
      interleaved: `Topic & Case Drill · ${meta.shortName}`,
    };

    startSession({
      subject,
      mode,
      examTierFilter,
      selectedTopics: topicsToUse,
      examVariant: subject === 'economics' ? econExamVariant : 'standard',
      sessionSize,
      title: modeTitles[mode],
    });
  };

  return (
    <div className="space-y-7">
      {/* Editorial Subject Header Banner */}
      <header className="relative overflow-hidden rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-7 shadow-editorial">
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ backgroundColor: meta.accent }}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pt-1">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md px-2.5 py-0.5 font-mono text-xs font-semibold ${meta.badgeClass}`}
              >
                {meta.code}
              </span>
              <span className="text-xs text-ink-muted">{meta.professor}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-medium tracking-tight text-ink">
              {meta.name}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted">{meta.passingSummary}</p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <ProgressRing percent={readiness.masteryPct} color={meta.ringColor} size={74} strokeWidth={6} />
            <div className="space-y-1 text-right sm:text-left">
              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-faint">Predicted:</span>
                {readiness.isCalibrated ? (
                  <span
                    className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold ${getGradeBadgeStyle(
                      readiness.predictedGrade
                    )}`}
                  >
                    {readiness.predictedGrade}
                  </span>
                ) : (
                  <span className="rounded-md border border-paper-border bg-paper-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                    {readiness.answeredQuestionsCount}/{readiness.calibrationTarget} Q
                  </span>
                )}
              </div>
              <div className="font-mono text-xs text-ink-muted tabular-nums">
                Exam in: <strong className="text-ink">{daysLeft}d</strong>
              </div>
              <div className="font-mono text-xs text-ink-muted tabular-nums">
                Pool: <strong className="text-ink">{readiness.totalQuestions}</strong> Q
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Exam Tier & Session Pace Bar (single compact card, zero clutter) */}
      <section className="rounded-2xl border border-paper-border bg-paper-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-ink-muted" />
            <div>
              <h2 className="text-sm font-semibold text-ink">Question Pool &amp; Session Pace</h2>
              <p className="text-xs text-ink-faint">
                Balanced (~78% exam-direct + ~22% foundational) · pick length for commute or deep study
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-paper-subtle p-1 border border-paper-border">
              {(
                [
                  { size: 5 as SessionSize, label: 'Quick 5' },
                  { size: 12 as SessionSize, label: '12 Q' },
                  { size: 25 as SessionSize, label: 'Deep 25' },
                ] as const
              ).map((item) => (
                <button
                  key={item.size}
                  type="button"
                  onClick={() => updateSettings({ defaultSessionSize: item.size })}
                  className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                    sessionSize === item.size
                      ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-xl bg-paper-subtle p-1 border border-paper-border">
          {(
            [
              { id: 'balanced', label: 'Balanced (~78/22)' },
              { id: 'exam_direct', label: 'Exam-Direct Only' },
              { id: 'foundational_support', label: 'Foundational Check' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setExamTierFilter(opt.id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                examTierFilter === opt.id
                  ? 'bg-paper-card text-ink shadow-xs border border-paper-border'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* 4 Evidence-Based Study Mode Cards */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-editorial text-xl font-medium text-ink">4 Study Modes</h2>
          {selectedTopics.length > 0 && (
            <span className="text-xs font-medium text-ink-muted">
              Scoped to {selectedTopics.length} selected {selectedTopics.length === 1 ? 'lecture' : 'lectures'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Mode 1: Smart Study */}
          <div className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper-subtle px-2.5 py-1 text-xs font-semibold text-ink">
                  <Sparkles className="h-3.5 w-3.5" style={{ color: meta.accent }} />
                  Smart Study
                </span>
                <span className="font-mono text-[11px] text-ink-faint">
                  Mastery {settings.swapThreshold}x
                </span>
              </div>
              <h3 className="mt-3 font-editorial text-lg font-semibold text-ink">
                Successive Relearning + Recall-First
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Review spacing scales to your exam date (Cepeda et al.). Missed items re-queue at
                the end of the session; after {settings.swapThreshold} correct answers a fresh
                question variation unlocks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => launchMode('smart')}
              style={{ backgroundColor: meta.accent }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Smart Study</span>
            </button>
          </div>

          {/* Mode 2: Mistakes Pool */}
          <div className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Mistakes Pool
                </span>
                <span className="font-mono text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {readiness.mistakeCount} queued
                </span>
              </div>
              <h3 className="mt-3 font-editorial text-lg font-semibold text-ink">
                High-Confidence Error Priority (Hypercorrection)
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Questions you answered confidently yet missed surface first (Butterfield &amp;
                Metcalfe). Items clear from the pool only after 2 consecutive correct answers.
              </p>
            </div>
            <button
              type="button"
              disabled={readiness.mistakeCount === 0}
              onClick={() => launchMode('mistakes')}
              className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                readiness.mistakeCount > 0
                  ? 'bg-rose-700 text-white hover:bg-rose-800'
                  : 'bg-paper-subtle text-ink-faint cursor-not-allowed'
              }`}
            >
              <Target className="h-4 w-4" />
              <span>
                {readiness.mistakeCount > 0
                  ? `Drill Mistakes (${readiness.mistakeCount})`
                  : 'No open mistakes in this course'}
              </span>
            </button>
          </div>

          {/* Mode 3: Exam Simulator */}
          <div className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper-subtle px-2.5 py-1 text-xs font-semibold text-ink">
                  <Clock className="h-3.5 w-3.5" style={{ color: meta.accent }} />
                  Exam Simulator
                </span>
                <span className="font-mono text-[11px] text-ink-faint">VŠFS Exam Mock</span>
              </div>
              <h3 className="mt-3 font-editorial text-lg font-semibold text-ink">
                Timed Mock, Confidence Rating &amp; Delayed Review
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {meta.examFormatLabel}. No hints mid-test — at the end you receive a predicted VŠFS
                grade and a debrief sorted with high-confidence mistakes first (Butler et al.).
              </p>

              {subject === 'economics' && (
                <div className="mt-3 grid grid-cols-1 sm:inline-flex rounded-lg border border-paper-border bg-paper-subtle p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => setEconExamVariant('midterm')}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      econExamVariant === 'midterm'
                        ? 'bg-paper-card text-ink shadow-xs'
                        : 'text-ink-muted'
                    }`}
                  >
                    Midterm (8 Q · Topics 1–6)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEconExamVariant('final')}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
                      econExamVariant === 'final'
                        ? 'bg-paper-card text-ink shadow-xs'
                        : 'text-ink-muted'
                    }`}
                  >
                    Final (11 Q · Topics 1–11)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => launchMode('exam')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-ink bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:bg-ink hover:text-paper transition-colors"
            >
              <Clock className="h-4 w-4" />
              <span>Launch Exam Simulator</span>
            </button>
          </div>

          {/* Mode 4: Topic & Case Drill */}
          <div className="rounded-2xl border border-paper-border bg-paper-card p-5 shadow-editorial flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-paper-subtle px-2.5 py-1 text-xs font-semibold text-ink">
                  <Layers className="h-3.5 w-3.5" style={{ color: meta.accent }} />
                  Topic &amp; Case Drill
                </span>
                <span className="font-mono text-[11px] text-ink-faint">Worked → Faded → Solo</span>
              </div>
              <h3 className="mt-3 font-editorial text-lg font-semibold text-ink">
                Interleaved Discrimination &amp; Worked Cases
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Alternates easily confused concepts strictly within {meta.shortName}{' '}
                (confusion groups, Rohrer 2020) and unlocks Worked → Faded → Solo step walkthroughs
                for calculations and legal cases.
              </p>
            </div>
            <button
              type="button"
              onClick={() => launchMode('interleaved')}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-paper-border bg-paper-subtle px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper-border/60 transition-colors"
            >
              <Layers className="h-4 w-4" />
              <span>Start Topic &amp; Case Drill</span>
            </button>
          </div>
        </div>
      </section>

      {/* Interactive 12-Topic Course Tree */}
      <section className="rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-6 shadow-editorial">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-paper-border">
          <div>
            <div className="flex items-center gap-2">
              <BookMarked className="h-4 w-4 text-ink-muted" />
              <h2 className="font-editorial text-xl font-medium text-ink">
                Course Syllabus Tree (12 Lectures)
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Select specific weak lectures below to focus any study session on them
            </p>
          </div>

          <div className="flex items-center gap-2">
            {selectedTopics.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedTopics([])}
                  className="rounded-lg px-2.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  Clear ({selectedTopics.length})
                </button>
                <button
                  type="button"
                  onClick={() => launchMode('smart', selectedTopics)}
                  style={{ backgroundColor: meta.accent }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Drill Selected</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {readiness.topicStats.map((topic) => {
            const isSelected = selectedTopics.includes(topic.topicNumber);
            const hasQuestions = topic.totalQuestions > 0;
            return (
              <button
                key={topic.topicNumber}
                type="button"
                onClick={() => toggleTopic(topic.topicNumber)}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                  isSelected
                    ? 'border-ink bg-paper-subtle/90'
                    : 'border-paper-border bg-paper hover:bg-paper-subtle/40'
                }`}
              >
                <span className="mt-0.5 shrink-0 text-ink">
                  {isSelected ? (
                    <CheckSquare className="h-4 w-4" style={{ color: meta.accent }} />
                  ) : (
                    <Square className="h-4 w-4 text-ink-faint" />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-ink-faint">
                      Lecture {topic.topicNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {topic.mistakeCount > 0 && (
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                          {topic.mistakeCount} err
                        </span>
                      )}
                      <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                        {hasQuestions ? `${topic.masteryPct}%` : 'soon'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-0.5 text-sm font-semibold text-ink leading-snug">
                    {topic.title}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-muted line-clamp-1">
                    {topic.subtitle}
                  </div>

                  {/* Mini mastery bar */}
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-border/80">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${hasQuestions ? topic.masteryPct : 0}%`,
                          backgroundColor: meta.accent,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-ink-faint tabular-nums">
                      {topic.totalQuestions} Q
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
