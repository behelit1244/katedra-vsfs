import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Keyboard,
  Languages,
  Layers,
  ListChecks,
  Repeat,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getGradeBadgeStyle, getGradeVerdict, predictVsfsGrade, SUBJECTS } from '../data/subjects';
import { buildSessionQueue, shuffleOptions } from '../lib/engine';
import { InlineTranslatableText } from '../components/InlineTranslatableText';
import { EconomicsDiagram } from '../components/EconomicsDiagram';
import { WorkedStepsCard } from '../components/WorkedStepsCard';
import { ConfidenceLevel, Question, QuestionOption, VsfsGrade } from '../types';

interface AnsweredEntry {
  question: Question;
  selectedOptionId: string;
  typedNumericValue?: string;
  isCorrect: boolean;
  confidence?: ConfidenceLevel;
  isHypercorrectionError: boolean;
  justRetired: boolean;
}

function parseNumericAnswer(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  let normalized = trimmed;
  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      normalized = normalized.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  } else {
    normalized = normalized.replace(',', '.');
  }
  const cleaned = normalized.replace(/[^0-9.\-]/g, '');
  return parseFloat(cleaned);
}

function formatExpectedNumeric(question: Question): string {
  if (question.numericAnswer === undefined) return '';
  return question.numericUnit
    ? `${question.numericAnswer} ${question.numericUnit}`
    : String(question.numericAnswer);
}

export const StudyCockpitScreen: React.FC = () => {
  const {
    activeSession,
    startSession,
    exitSession,
    progressMap,
    settings,
    recordAnswer,
    flagQuestionForMistakes,
    recordCompletedSession,
  } = useApp();

  // Build initial queue once when entering session
  const [queue, setQueue] = useState<Question[]>(() => {
    if (!activeSession) return [];
    return buildSessionQueue(activeSession, progressMap, settings.swapThreshold);
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [numericInput, setNumericInput] = useState('');
  const [submittedNumericText, setSubmittedNumericText] = useState('');
  const [submittedNumericCorrect, setSubmittedNumericCorrect] = useState(false);
  const [fallbackToMcq, setFallbackToMcq] = useState(false);
  const [confidence, setConfidence] = useState<ConfidenceLevel | undefined>(undefined);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Toggles for inline partial translation, Recall-First veil, and Worked Steps (strictly optional -> false by default!)
  const [highlightTerms, setHighlightTerms] = useState(settings.highlightTermsDefault);
  const [showStemRu, setShowStemRu] = useState(false);
  const [revealedOptionRu, setRevealedOptionRu] = useState<Record<string, boolean>>({});
  const [recallVeilActive, setRecallVeilActive] = useState(
    activeSession?.mode === 'smart' && settings.recallFirstDefault
  );
  const [recallScratchpad, setRecallScratchpad] = useState('');
  const [recallRubricRevealed, setRecallRubricRevealed] = useState(false);
  const [showWorkedSteps, setShowWorkedSteps] = useState(false);

  // Re-queued notification for Successive Relearning
  const [requeuedNotice, setRequeuedNotice] = useState(false);

  // Track answered entries for end-of-session summary & Exam Mock delayed review
  const [answersLog, setAnswersLog] = useState<AnsweredEntry[]>([]);
  const [sessionFinished, setSessionFinished] = useState(false);

  // Timer (counts down in Exam Mock, tracks duration in all modes)
  const startedAtRef = useRef<number>(Date.now());
  const examLimitSeconds = useMemo(() => {
    if (!activeSession || activeSession.mode !== 'exam') return 0;
    if (activeSession.subject === 'economics') {
      return activeSession.examVariant === 'midterm' ? 30 * 60 : 45 * 60;
    }
    if (activeSession.subject === 'private-law') return 30 * 60;
    if (activeSession.subject === 'accounting') return 35 * 60;
    return 30 * 60;
  }, [activeSession]);

  const [secondsLeft, setSecondsLeft] = useState(examLimitSeconds);

  const isExamMode = activeSession?.mode === 'exam';
  const currentQuestion: Question | undefined = queue[currentIndex];

  const isNumericQuestion = currentQuestion?.numericAnswer !== undefined;
  const useNumericCard = isNumericQuestion && !fallbackToMcq;
  const parsedNumeric = useMemo(() => parseNumericAnswer(numericInput), [numericInput]);
  const hasValidNumeric = Number.isFinite(parsedNumeric);
  const canConfirmCurrent = useNumericCard ? hasValidNumeric : Boolean(selectedOptionId);

  // Fisher-Yates shuffle options fresh on every question index
  const shuffledOptions: QuestionOption[] = useMemo(() => {
    if (!currentQuestion) return [];
    return shuffleOptions(currentQuestion.options);
  }, [currentQuestion, currentIndex]);

  // Finish session helper
  const finishSession = useCallback(
    (finalLog: AnsweredEntry[]) => {
      if (!activeSession) return;
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const total = finalLog.length;
      const correct = finalLog.filter((a) => a.isCorrect).length;
      const hcErrors = finalLog.filter((a) => a.isHypercorrectionError).length;
      const predictedGrade: VsfsGrade | undefined =
        activeSession.subject !== 'all' && total > 0
          ? predictVsfsGrade(activeSession.subject, correct / total)
          : undefined;

      recordCompletedSession({
        id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        subject: activeSession.subject,
        mode: activeSession.mode,
        totalQuestions: total,
        correctAnswers: correct,
        highConfidenceErrors: hcErrors,
        predictedGrade,
        durationSeconds,
        completedAt: new Date().toISOString(),
      });
      setSessionFinished(true);
    },
    [activeSession, recordCompletedSession]
  );

  // Exam countdown timer
  useEffect(() => {
    if (!isExamMode || sessionFinished || queue.length === 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishSession(answersLog);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isExamMode, sessionFinished, queue.length, finishSession, answersLog]);

  // Reset per-question UI state when advancing (hints ALWAYS false by default!)
  const resetQuestionUi = useCallback(
    (nextMode?: string) => {
      setSelectedOptionId(null);
      setNumericInput('');
      setSubmittedNumericText('');
      setSubmittedNumericCorrect(false);
      setFallbackToMcq(false);
      setConfidence(undefined);
      setIsSubmitted(false);
      setShowStemRu(false);
      setRevealedOptionRu({});
      setRecallScratchpad('');
      setRecallRubricRevealed(false);
      setRequeuedNotice(false);
      setRecallVeilActive(nextMode === 'smart' && settings.recallFirstDefault);
      setShowWorkedSteps(false);
    },
    [settings.recallFirstDefault]
  );

  // Confirm / Submit single answer (supports both Direct Numeric Input and MCQ) — IMMEDIATELY PERSISTS!
  const handleConfirmAnswer = useCallback(() => {
    if (!currentQuestion || !activeSession) return;

    let isCorrect = false;
    let entrySelectedId = '';
    let entryTypedNumeric: string | undefined = undefined;

    if (useNumericCard) {
      if (!hasValidNumeric || currentQuestion.numericAnswer === undefined) return;
      const tolerance = currentQuestion.numericTolerance ?? 0.02;
      isCorrect = Math.abs(parsedNumeric - currentQuestion.numericAnswer) <= tolerance;
      entrySelectedId = 'numeric-input';
      entryTypedNumeric = numericInput.trim();
      setSubmittedNumericText(entryTypedNumeric);
      setSubmittedNumericCorrect(isCorrect);
    } else {
      if (!selectedOptionId) return;
      const chosenOpt = shuffledOptions.find((o) => o.id === selectedOptionId);
      isCorrect = Boolean(chosenOpt?.isCorrect);
      entrySelectedId = selectedOptionId;
    }

    // IMMEDIATE PER-ANSWER PERSISTENCE (even if user exits on Q1!)
    const outcome = recordAnswer(currentQuestion, isCorrect, confidence);

    const entry: AnsweredEntry = {
      question: currentQuestion,
      selectedOptionId: entrySelectedId,
      typedNumericValue: entryTypedNumeric,
      isCorrect,
      confidence,
      isHypercorrectionError: outcome.isHypercorrectionError,
      justRetired: outcome.justRetired,
    };

    const updatedLog = [...answersLog, entry];
    setAnswersLog(updatedLog);

    // In Exam Mock: delayed feedback -> advance right away without revealing answer yet
    if (isExamMode) {
      if (currentIndex + 1 >= queue.length) {
        finishSession(updatedLog);
      } else {
        setCurrentIndex((idx) => idx + 1);
        resetQuestionUi(activeSession.mode);
      }
      return;
    }

    // In Practice / Mistakes / Interleaved: immediate high-info review
    setIsSubmitted(true);

    // Successive Relearning: if answered wrong, re-append card to end of current session (cap +6 re-queues)
    if (!isCorrect && queue.length < 24) {
      setQueue((prev) => [...prev, currentQuestion]);
      setRequeuedNotice(true);
    }
  }, [
    currentQuestion,
    activeSession,
    isExamMode,
    confidence,
    useNumericCard,
    hasValidNumeric,
    parsedNumeric,
    numericInput,
    selectedOptionId,
    shuffledOptions,
    recordAnswer,
    answersLog,
    currentIndex,
    queue.length,
    finishSession,
    resetQuestionUi,
  ]);

  const handleRecallSelfGrade = useCallback(
    (verdict: 'matched' | 'partial' | 'missed') => {
      if (!currentQuestion || !activeSession) return;
      const isCorrect = verdict === 'matched';
      const correctOpt = currentQuestion.options.find((o) => o.isCorrect);
      const outcome = recordAnswer(
        currentQuestion,
        isCorrect,
        verdict === 'matched' ? 'sure' : 'unsure'
      );

      const expectedNumText =
        currentQuestion.numericAnswer !== undefined
          ? String(currentQuestion.numericAnswer)
          : undefined;

      setAnswersLog((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedOptionId: isCorrect ? correctOpt?.id ?? 'a' : 'recall-miss',
          typedNumericValue:
            currentQuestion.numericAnswer !== undefined
              ? isCorrect
                ? expectedNumText
                : 'Recall miss'
              : undefined,
          isCorrect,
          confidence: verdict === 'matched' ? 'sure' : 'unsure',
          isHypercorrectionError: outcome.isHypercorrectionError,
          justRetired: outcome.justRetired,
        },
      ]);

      setRecallVeilActive(false);
      setRecallRubricRevealed(false);
      setIsSubmitted(true);
      if (currentQuestion.numericAnswer !== undefined) {
        setSubmittedNumericText(isCorrect ? expectedNumText ?? '' : 'Recall miss');
        setSubmittedNumericCorrect(isCorrect);
      } else if (isCorrect && correctOpt) {
        setSelectedOptionId(correctOpt.id);
      }
      if (!isCorrect && queue.length < 24) {
        setQueue((prev) => [...prev, currentQuestion]);
        setRequeuedNotice(true);
      }
    },
    [currentQuestion, activeSession, recordAnswer, queue.length]
  );

  const handleNextQuestion = useCallback(() => {
    if (!activeSession) return;
    if (currentIndex + 1 >= queue.length) {
      finishSession(answersLog);
    } else {
      setCurrentIndex((idx) => idx + 1);
      resetQuestionUi(activeSession.mode);
    }
  }, [activeSession, currentIndex, queue.length, finishSession, answersLog, resetQuestionUi]);

  // Desktop keyboard shortcuts: 1-4 select option, Space/Enter confirm or next, T toggle term highlights
  useEffect(() => {
    if (sessionFinished || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable);

      if (isTypingField) {
        // Allow Enter when already submitted (e.g., if focus lingered on disabled input)
        if (isSubmitted && target.tagName === 'INPUT' && e.key === 'Enter') {
          e.preventDefault();
          handleNextQuestion();
        }
        return;
      }

      if (e.code === 'KeyT' || e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setHighlightTerms((v) => !v);
        return;
      }

      if (recallVeilActive) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setRecallVeilActive(false);
        }
        return;
      }

      if (!isSubmitted) {
        if (!useNumericCard) {
          const num = Number(e.key);
          if (num >= 1 && num <= shuffledOptions.length) {
            e.preventDefault();
            setSelectedOptionId(shuffledOptions[num - 1].id);
            return;
          }
        }
        if ((e.key === 'Enter' || e.key === ' ') && canConfirmCurrent) {
          e.preventDefault();
          handleConfirmAnswer();
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNextQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    sessionFinished,
    currentQuestion,
    recallVeilActive,
    isSubmitted,
    useNumericCard,
    shuffledOptions,
    canConfirmCurrent,
    handleConfirmAnswer,
    handleNextQuestion,
  ]);

  if (!activeSession) return null;

  // Empty Queue State
  if (queue.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-paper-border bg-paper-card p-8 shadow-editorial">
          <Sparkles className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="mt-4 font-editorial text-2xl font-medium text-ink">
            No questions match this filter
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Try clearing your lecture filter or selecting another study mode.
          </p>
          <button
            type="button"
            onClick={exitSession}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-paper"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Go Back</span>
          </button>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // END-OF-SESSION SUMMARY & EXAM MOCK DELAYED REVIEW (HYPERCORRECTION FIRST!)
  // ==========================================================================
  if (sessionFinished) {
    const total = answersLog.length;
    const correct = answersLog.filter((a) => a.isCorrect).length;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    const hcCount = answersLog.filter((a) => a.isHypercorrectionError).length;
    const grade: VsfsGrade =
      activeSession.subject !== 'all' && total > 0
        ? predictVsfsGrade(activeSession.subject, correct / total)
        : '—';
    const verdict = getGradeVerdict(grade);

    // Weakest 1-2 topics from this session (topics with at least 1 wrong answer)
    const topicMissMap = new Map<
      number,
      { topicNumber: number; title: string; wrong: number; total: number }
    >();
    for (const entry of answersLog) {
      const tNum = entry.question.topicNumber;
      const cur = topicMissMap.get(tNum) ?? {
        topicNumber: tNum,
        title: entry.question.topic,
        wrong: 0,
        total: 0,
      };
      cur.total += 1;
      if (!entry.isCorrect) cur.wrong += 1;
      topicMissMap.set(tNum, cur);
    }
    const weakSessionTopics = Array.from(topicMissMap.values())
      .filter((t) => t.wrong > 0)
      .sort((a, b) => b.wrong - a.wrong || a.wrong / a.total - b.wrong / b.total)
      .slice(0, 2);
    const weakSessionTopicNums = weakSessionTopics.map((t) => t.topicNumber);

    // Sort review items: High-Confidence Mistakes -> Other Mistakes -> Correct
    const sortedReview = [...answersLog].sort((a, b) => {
      const score = (x: AnsweredEntry) =>
        x.isHypercorrectionError ? 3 : !x.isCorrect ? 2 : 1;
      return score(b) - score(a);
    });

    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="rounded-2xl border border-paper-border bg-paper-card p-6 sm:p-8 shadow-editorial">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-faint">
                {isExamMode ? 'Exam Simulator Results · Delayed Debrief' : 'Session Complete'}
              </span>
              <h1 className="mt-1.5 font-editorial text-3xl font-medium text-ink">
                {activeSession.title}
              </h1>
              {grade !== '—' && (
                <p className="mt-1.5 text-xs sm:text-sm text-ink-muted">
                  <strong className="text-ink">{verdict.shortLabel}:</strong> {verdict.detail}
                </p>
              )}
            </div>
            {grade !== '—' && (
              <div className="text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                  VŠFS Forecast
                </div>
                <div
                  className={`mt-1 inline-flex h-12 w-12 items-center justify-center rounded-xl border font-mono text-xl font-bold ${getGradeBadgeStyle(
                    grade
                  )}`}
                >
                  {grade}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-paper-subtle p-3.5 text-center border border-paper-border/70">
              <div className="font-mono text-2xl font-semibold text-ink tabular-nums">
                {correct}/{total}
              </div>
              <div className="text-xs text-ink-muted mt-0.5">Correct ({accuracy}%)</div>
            </div>
            <div className="rounded-xl bg-paper-subtle p-3.5 text-center border border-paper-border/70">
              <div className="font-mono text-2xl font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                {hcCount}
              </div>
              <div className="text-xs text-ink-muted mt-0.5">High-Conf. Errors</div>
            </div>
            <div className="rounded-xl bg-paper-subtle p-3.5 text-center border border-paper-border/70">
              <div className="font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {answersLog.filter((a) => a.justRetired).length}
              </div>
              <div className="text-xs text-ink-muted mt-0.5">Newly Mastered</div>
            </div>
          </div>

          {/* Weak Topics Debrief + 1-Click Gap Closer */}
          {weakSessionTopics.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  If Exam Were Tomorrow — Review These First
                </div>
                <ul className="mt-1.5 space-y-1 text-xs sm:text-sm text-ink">
                  {weakSessionTopics.map((t) => (
                    <li key={t.topicNumber}>
                      <strong className="font-mono">Lecture {t.topicNumber}</strong> · {t.title}{' '}
                      <span className="font-mono text-xs text-rose-700 dark:text-rose-300">
                        ({t.wrong} missed of {t.total})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeSession.subject !== 'all') {
                    const subjMeta = SUBJECTS[activeSession.subject];
                    startSession({
                      subject: activeSession.subject,
                      mode: 'smart',
                      examTierFilter: 'balanced',
                      selectedTopics: weakSessionTopicNums,
                      title: `Close Gaps · ${subjMeta.shortName} (L${weakSessionTopicNums.join(', L')})`,
                    });
                  } else {
                    startSession({
                      subject: 'all',
                      mode: 'mistakes',
                      examTierFilter: 'balanced',
                      selectedTopics: [],
                      title: 'Drill Session Mistakes',
                    });
                  }
                }}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                <Target className="h-4 w-4" />
                <span>Close Gaps</span>
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={exitSession}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Studio</span>
            </button>
          </div>
        </div>

        {/* Detailed Review List (Hypercorrection sorted first!) */}
        <div className="space-y-3">
          <h2 className="font-editorial text-xl font-medium text-ink">
            Answer Debrief {hcCount > 0 ? '(High-Confidence Mistakes first!)' : ''}
          </h2>
          {sortedReview.map((item, idx) => {
            const correctOpt = item.question.options.find((o) => o.isCorrect);
            const selectedOpt = item.question.options.find((o) => o.id === item.selectedOptionId);
            const isNumericEntry = item.typedNumericValue !== undefined;
            const wrongTraps = item.question.options.filter((o) => !o.isCorrect && o.whyWrong);

            return (
              <div
                key={`${item.question.id}-${idx}`}
                className={`rounded-2xl border p-5 bg-paper-card ${
                  item.isHypercorrectionError
                    ? 'border-rose-500/50 ring-1 ring-rose-500/20'
                    : !item.isCorrect
                    ? 'border-amber-500/40'
                    : 'border-paper-border'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {item.isHypercorrectionError ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/15 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      High-Confidence Mistake! (Hypercorrection)
                    </span>
                  ) : item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <XCircle className="h-3.5 w-3.5" />
                      Added to Mistakes Pool
                    </span>
                  )}
                  <span className="text-xs text-ink-faint">
                    Lecture {item.question.topicNumber} · {item.question.topic}
                  </span>
                </div>

                <p className="font-editorial text-base font-medium text-ink leading-relaxed">
                  {item.question.stem}
                </p>

                {item.question.svgDiagram && (
                  <EconomicsDiagram spec={item.question.svgDiagram} revealed={true} />
                )}

                {isNumericEntry ? (
                  <>
                    <div
                      className={`mt-3 rounded-xl border p-3 text-xs ${
                        item.isCorrect
                          ? 'bg-emerald-500/10 border-emerald-500/25'
                          : 'bg-rose-500/10 border-rose-500/25'
                      }`}
                    >
                      <div
                        className={`font-mono font-semibold ${
                          item.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        Your answer: {item.typedNumericValue} · Correct answer:{' '}
                        {formatExpectedNumeric(item.question)}
                      </div>
                      <p className="mt-1.5 font-sans text-ink-muted leading-relaxed">
                        {item.question.explanation}
                      </p>
                    </div>

                    {wrongTraps.length > 0 && (
                      <div className="mt-2.5 rounded-xl border border-paper-border bg-paper-subtle/60 p-3 text-xs space-y-1.5">
                        <div className="font-semibold uppercase tracking-wider text-[11px] text-ink">
                          Common calculation traps to avoid
                        </div>
                        {wrongTraps.map((trap) => (
                          <div key={trap.id} className="text-ink-muted leading-relaxed">
                            <span className="font-mono font-semibold text-ink">{trap.text}:</span>{' '}
                            {trap.whyWrong}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {!item.isCorrect && selectedOpt && (
                      <div className="mt-3 rounded-xl bg-rose-500/10 border border-rose-500/25 p-3 text-xs">
                        <div className="font-semibold text-rose-700 dark:text-rose-300">
                          Your answer: {selectedOpt.text}
                        </div>
                        {selectedOpt.whyWrong && (
                          <p className="mt-1 text-ink-muted leading-relaxed">
                            Why this option is wrong: {selectedOpt.whyWrong}
                          </p>
                        )}
                      </div>
                    )}

                    {correctOpt && (
                      <div className="mt-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3 text-xs">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                          Correct answer: {correctOpt.text}
                        </div>
                        <p className="mt-1 text-ink-muted leading-relaxed">
                          {item.question.explanation}
                        </p>
                      </div>
                    )}
                  </>
                )}

                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Source: {item.question.sourceRef}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const subjectMeta = SUBJECTS[currentQuestion.subject];
  const currentProg = progressMap[currentQuestion.id];
  const currentCorrectCount = currentProg?.correctCount ?? 0;
  const swapMax = settings.swapThreshold;
  const progressPct = Math.round(((currentIndex + (isSubmitted ? 1 : 0)) / queue.length) * 100);
  const wrongTrapOptions = currentQuestion.options.filter((o) => !o.isCorrect && o.whyWrong);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-dvh flex flex-col bg-paper">
      {/* Distraction-Free Top Cockpit Bar */}
      <header className="sticky top-0 z-20 border-b border-paper-border bg-paper-card/95 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={exitSession}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-medium text-ink-muted hover:bg-paper-subtle hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Exit</span>
          </button>

          <div className="flex-1 max-w-xs sm:max-w-sm">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted mb-1 tabular-nums">
              <span className="truncate">{activeSession.title}</span>
              <span>
                {currentIndex + 1}/{queue.length}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-paper-border">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: subjectMeta.accent }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isExamMode && (
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums ${
                  secondsLeft < 180
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-paper-border bg-paper-subtle text-ink'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(secondsLeft)}
              </span>
            )}

            <button
              type="button"
              onClick={() => setHighlightTerms((v) => !v)}
              title="Toggle inline term highlights (shortcut: T)"
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                highlightTerms
                  ? 'border-amber-500/40 bg-amber-500/10 text-ink'
                  : 'border-paper-border bg-paper text-ink-faint'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Terms</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Question Canvas */}
      <div className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 pb-32 sm:pb-28">
        {/* Question Metadata Strip + Auto-Swap Pips */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${subjectMeta.badgeClass}`}
            >
              {subjectMeta.shortName} · Lecture {currentQuestion.topicNumber}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                currentQuestion.examTier === 'exam_direct'
                  ? 'bg-ink/10 text-ink'
                  : 'bg-paper-subtle text-ink-muted border border-paper-border'
              }`}
            >
              {currentQuestion.examTier === 'exam_direct' ? 'Exam' : 'Foundation'}
            </span>
            {currentQuestion.variantIndex > 1 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <Repeat className="h-3 w-3" />
                Fresh Variation
              </span>
            )}
          </div>

          {/* Mastery Progress Dots (● ● ○ 2/3) */}
          <div
            className="inline-flex items-center gap-2 rounded-full border border-paper-border bg-paper-card px-3 py-1"
            title={`Answer correctly ${swapMax} times to master this question and unlock a fresh variation`}
          >
            <span className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: swapMax }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2 w-2 rounded-full transition-colors ${
                    idx < Math.min(currentCorrectCount, swapMax)
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-paper-border'
                  }`}
                />
              ))}
            </span>
            <span className="font-mono text-[11px] text-ink-muted tabular-nums">
              {Math.min(currentCorrectCount, swapMax)}/{swapMax}
            </span>
          </div>
        </div>

        {/* Question Card */}
        <article className="rounded-2xl border border-paper-border bg-paper-card p-5 sm:p-7 shadow-editorial">
          <div className="flex items-start justify-between gap-3">
            <div className="text-xs font-medium text-ink-faint">{currentQuestion.topic}</div>
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Toggle partial RU translation of ONLY the question stem */}
              <button
                type="button"
                onClick={() => setShowStemRu((v) => !v)}
                className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                  showStemRu
                    ? 'border-ink bg-ink text-paper'
                    : 'border-paper-border bg-paper text-ink-muted hover:text-ink'
                }`}
                title="Translate fragment (RU)"
              >
                RU
              </button>

              {!isExamMode && (
                <button
                  type="button"
                  onClick={() => setRecallVeilActive((v) => !v)}
                  className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                    recallVeilActive
                      ? 'border-amber-500/40 bg-amber-500/15 text-ink'
                      : 'border-paper-border bg-paper text-ink-muted hover:text-ink'
                  }`}
                  title="Recall-First mode: try recalling the answer before revealing options"
                >
                  {recallVeilActive ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">Recall</span>
                </button>
              )}
            </div>
          </div>

          {/* Stem with LingQ/Kindle Inline Partial Translation */}
          <h2 className="mt-3 font-editorial text-xl sm:text-[23px] font-normal leading-[1.48] text-ink">
            <InlineTranslatableText
              text={currentQuestion.stem}
              glossaryTerms={currentQuestion.glossaryTerms}
              subject={currentQuestion.subject}
              highlightEnabled={highlightTerms}
            />
          </h2>

          {/* Fragment-only RU translation of stem */}
          {showStemRu && (
            <p className="mt-3 rounded-xl border border-paper-border bg-paper-subtle/70 px-3.5 py-2.5 text-sm leading-relaxed text-ink-muted animate-fade-scale">
              {currentQuestion.stemTranslationRu}
            </p>
          )}

          {/* Subtle hint for tap-to-translate */}
          {highlightTerms && currentQuestion.glossaryTerms.length > 0 && (
            <p className="mt-2.5 text-[11px] text-ink-faint">
              Tap any underlined term for domain translation ·{' '}
              <span className="font-mono font-semibold">RU</span> translates only that fragment
            </p>
          )}

          {/* Responsive Inline Economics SVG Diagram (spoilers & caption hidden until isSubmitted!) */}
          {currentQuestion.svgDiagram && (
            <EconomicsDiagram spec={currentQuestion.svgDiagram} revealed={isSubmitted} />
          )}

          {/* Strictly Optional Step-by-Step Hint (hidden completely in Exam Simulator!) */}
          {!isExamMode &&
            currentQuestion.workedSteps &&
            currentQuestion.workedSteps.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowWorkedSteps((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-paper-border bg-paper-subtle/70 px-3.5 py-2 text-xs font-medium text-ink hover:bg-paper-subtle transition-colors"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {showWorkedSteps ? 'Hide Step-by-Step Hint' : 'Show Step-by-Step Hint'}
                  </span>
                </button>
                {showWorkedSteps && (
                  <WorkedStepsCard
                    question={currentQuestion}
                    steps={currentQuestion.workedSteps}
                    onFlagMistake={flagQuestionForMistakes}
                  />
                )}
              </div>
            )}

          {/* Recall-First Veil (Optional open scratchpad — NEVER graded by exact string!) */}
          {recallVeilActive && !isSubmitted ? (
            <div className="mt-6 rounded-xl border border-dashed border-paper-border bg-paper-subtle/60 p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-amber-600" />
                <span>Recall first → try retrieving the answer before showing options</span>
              </div>
              <textarea
                rows={2}
                value={recallScratchpad}
                onChange={(e) => setRecallScratchpad(e.target.value)}
                placeholder="Optional scratchpad — jot down the key rule, formula, or conclusion (graded by meaning, not exact wording)..."
                className="w-full rounded-xl border border-paper-border bg-paper-card px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none"
              />

              {!recallRubricRevealed ? (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRecallVeilActive(false)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
                  >
                    <Eye className="h-4 w-4" />
                    <span>
                      {useNumericCard
                        ? 'Recall first → Open numeric input'
                        : 'Recall first → Show options'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecallRubricRevealed(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-paper-border bg-paper-card px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper-subtle"
                  >
                    <span>Self-grade by meaning without options</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-paper-border bg-paper-card p-4 animate-fade-scale">
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Model Answer &amp; Key Points
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {currentQuestion.numericAnswer !== undefined
                      ? formatExpectedNumeric(currentQuestion)
                      : currentQuestion.options.find((o) => o.isCorrect)?.text}
                  </p>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {currentQuestion.explanation}
                  </p>
                  <div className="pt-2 border-t border-paper-border">
                    <p className="text-[11px] text-ink-faint mb-2">
                      Grade your recall by meaning (no strict exact-word matching):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleRecallSelfGrade('matched')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Matched in meaning (Correct)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecallSelfGrade('partial')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/25"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Partially right (Review again)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecallSelfGrade('missed')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-500/25"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Didn&apos;t know (Send to Mistakes)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : useNumericCard ? (
            /* Direct Numeric Solution Card for Calculation Questions */
            <div
              className={`mt-6 rounded-xl border p-4 sm:p-5 transition-all ${
                !isSubmitted
                  ? 'border-paper-border bg-paper-subtle/45'
                  : submittedNumericCorrect
                  ? 'border-emerald-600/60 bg-emerald-500/10 ring-1 ring-emerald-500/20'
                  : 'border-rose-600/60 bg-rose-500/10 ring-1 ring-rose-500/20'
              }`}
            >
              <label
                htmlFor="numeric-calc-input"
                className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink"
              >
                <Calculator className="h-4 w-4 text-ink-muted" />
                <span>{currentQuestion.inputPrompt || 'Your calculated answer'}</span>
              </label>

              <div className="mt-2.5 flex items-center gap-2.5">
                <input
                  id="numeric-calc-input"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={isSubmitted}
                  value={numericInput}
                  onChange={(e) => setNumericInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isSubmitted && hasValidNumeric) {
                      e.preventDefault();
                      handleConfirmAnswer();
                    }
                  }}
                  placeholder="Type number (e.g. 25 or -1.5)..."
                  className="min-h-[48px] w-full flex-1 rounded-xl border border-paper-border bg-paper-card px-4 py-2.5 font-mono text-base sm:text-lg font-semibold text-ink placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-ink-faint focus:border-ink focus:outline-none disabled:opacity-80"
                />
                {currentQuestion.numericUnit && (
                  <span className="inline-flex min-h-[48px] shrink-0 items-center rounded-xl border border-paper-border bg-paper-card px-3.5 py-2 font-mono text-xs sm:text-sm font-semibold text-ink-muted">
                    {currentQuestion.numericUnit}
                  </span>
                )}
              </div>

              {!isSubmitted && !isExamMode && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-ink-faint">
                    Supports decimals (<code className="font-mono">.</code> or{' '}
                    <code className="font-mono">,</code>) and negative values
                  </span>
                  <button
                    type="button"
                    onClick={() => setFallbackToMcq(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-ink-muted hover:bg-paper-card hover:text-ink transition-colors"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                    <span>Need help? Show 4 multiple-choice options</span>
                  </button>
                </div>
              )}

              {isSubmitted && (
                <div className="mt-3.5 flex items-start gap-2.5 rounded-xl bg-paper-card/90 border border-paper-border px-3.5 py-2.5 text-xs sm:text-sm">
                  {submittedNumericCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="font-mono font-semibold text-ink">
                    Your answer: {submittedNumericText} · Correct answer:{' '}
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {formatExpectedNumeric(currentQuestion)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Answer Options (Fisher-Yates Shuffled) */
            <div className="mt-6 space-y-2.5">
              {shuffledOptions.map((opt, idx) => {
                const isSelected = selectedOptionId === opt.id;
                const optRuVisible = Boolean(revealedOptionRu[opt.id]);

                let cardStyle =
                  'border-paper-border bg-paper hover:border-ink-faint/70 hover:bg-paper-subtle/40';
                if (!isSubmitted && isSelected) {
                  cardStyle = 'border-ink bg-paper-subtle ring-1 ring-ink/20';
                } else if (isSubmitted) {
                  if (opt.isCorrect) {
                    cardStyle =
                      'border-emerald-600/60 bg-emerald-500/10 ring-1 ring-emerald-500/20';
                  } else if (isSelected && !opt.isCorrect) {
                    cardStyle = 'border-rose-600/60 bg-rose-500/10 ring-1 ring-rose-500/20';
                  } else {
                    cardStyle = 'border-paper-border/70 bg-paper opacity-80';
                  }
                }

                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      if (!isSubmitted) setSelectedOptionId(opt.id);
                    }}
                    role="button"
                    tabIndex={isSubmitted ? -1 : 0}
                    onKeyDown={(e) => {
                      if (!isSubmitted && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setSelectedOptionId(opt.id);
                      }
                    }}
                    className={`rounded-xl border p-4 transition-all ${
                      isSubmitted ? 'cursor-default' : 'cursor-pointer active:scale-[0.995]'
                    } ${cardStyle}`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold ${
                          isSubmitted && opt.isCorrect
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : isSubmitted && isSelected && !opt.isCorrect
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : isSelected
                            ? 'border-ink bg-ink text-paper'
                            : 'border-paper-border bg-paper-card text-ink-muted'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="text-sm sm:text-[15px] leading-relaxed text-ink">
                          <InlineTranslatableText
                            text={opt.text}
                            glossaryTerms={currentQuestion.glossaryTerms}
                            subject={currentQuestion.subject}
                            highlightEnabled={highlightTerms}
                            stopOptionClick
                          />
                        </div>

                        {/* Partial RU translation of ONLY this option */}
                        {optRuVisible && (
                          <p className="mt-2 rounded-lg bg-paper-card/80 border border-paper-border/80 px-2.5 py-1.5 text-xs leading-relaxed text-ink-muted animate-fade-scale">
                            {opt.translationRu}
                          </p>
                        )}

                        {/* High-info whyWrong rationale under EVERY incorrect option after submit */}
                        {isSubmitted && !opt.isCorrect && opt.whyWrong && (
                          <div className="mt-2.5 rounded-lg bg-paper-card/90 border border-paper-border px-3 py-2 text-xs leading-relaxed text-ink-muted">
                            <span className="font-semibold text-rose-700 dark:text-rose-300">
                              Why wrong:{' '}
                            </span>
                            {opt.whyWrong}
                          </div>
                        )}
                      </div>

                      {/* Per-option RU toggle button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRevealedOptionRu((prev) => ({
                            ...prev,
                            [opt.id]: !prev[opt.id],
                          }));
                        }}
                        className={`shrink-0 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                          optRuVisible
                            ? 'border-ink bg-ink text-paper'
                            : 'border-paper-border bg-paper-card text-ink-faint hover:text-ink'
                        }`}
                        title="Translate fragment (RU)"
                      >
                        RU
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 1-Tap Optional Confidence Rating (Practice modes only; hidden in Exam Simulator for clean realism) */}
          {!isExamMode && !recallVeilActive && !isSubmitted && canConfirmCurrent && (
            <div className="mt-5 pt-4 border-t border-paper-border animate-fade-scale">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-medium text-ink-muted">
                  How confident are you?{' '}
                  <span className="text-ink-faint">(optional · Hypercorrection tracking)</span>
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'guess', label: 'Guessed' },
                      { id: 'unsure', label: 'Unsure' },
                      { id: 'sure', label: 'Confident' },
                    ] as const
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setConfidence(lvl.id)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                        confidence === lvl.id
                          ? 'border-ink bg-ink text-paper'
                          : 'border-paper-border bg-paper text-ink hover:bg-paper-subtle'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* High-Information Post-Answer Rationale */}
          {isSubmitted && (
            <div className="mt-6 rounded-xl border border-paper-border bg-paper-subtle/75 p-4 sm:p-5 space-y-3 animate-fade-scale">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink">
                  {useNumericCard
                    ? 'Step-by-Step Rationale & Common Traps'
                    : 'Explanation & Why Other Options Are Wrong'}
                </span>
                {requeuedNotice && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <RotateCcw className="h-3 w-3" />
                    Re-queued for end of session &amp; saved to Mistakes Pool
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-ink">{currentQuestion.explanation}</p>

              {/* Common calculation traps breakdown when answered via Direct Numeric Input */}
              {useNumericCard && wrongTrapOptions.length > 0 && (
                <div className="rounded-xl border border-paper-border bg-paper-card p-3.5 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    Common calculation traps to avoid
                  </div>
                  <div className="space-y-1.5">
                    {wrongTrapOptions.map((trap) => (
                      <div key={trap.id} className="text-xs leading-relaxed text-ink-muted">
                        <span className="font-mono font-semibold text-ink">{trap.text}:</span>{' '}
                        {trap.whyWrong}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-paper-border/80 flex items-center gap-1.5 text-xs text-ink-muted">
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Source: {currentQuestion.sourceRef}</span>
              </div>
            </div>
          )}
        </article>

        {/* Desktop Keyboard Hint */}
        <div className="hidden md:flex items-center justify-center gap-4 mt-4 text-[11px] text-ink-faint">
          <span className="inline-flex items-center gap-1">
            <Keyboard className="h-3.5 w-3.5" />
            Shortcuts:
          </span>
          {!useNumericCard && (
            <span>
              <kbd className="rounded border border-paper-border bg-paper-card px-1.5 py-0.5 font-mono">
                1–4
              </kbd>{' '}
              select
            </span>
          )}
          <span>
            <kbd className="rounded border border-paper-border bg-paper-card px-1.5 py-0.5 font-mono">
              Enter
            </kbd>{' '}
            continue
          </span>
          <span>
            <kbd className="rounded border border-paper-border bg-paper-card px-1.5 py-0.5 font-mono">
              T
            </kbd>{' '}
            terms
          </span>
        </div>
      </div>

      {/* Thumb-Zone Sticky Bottom Action Bar */}
      {!recallVeilActive && (
        <div className="fixed bottom-0 inset-x-0 z-20 border-t border-paper-border bg-paper-card/95 backdrop-blur-md pb-safe">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            {!isSubmitted ? (
              <button
                type="button"
                disabled={!canConfirmCurrent}
                onClick={handleConfirmAnswer}
                style={
                  canConfirmCurrent
                    ? { backgroundColor: subjectMeta.accent }
                    : undefined
                }
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all ${
                  canConfirmCurrent
                    ? 'text-white hover:opacity-90 active:scale-[0.99]'
                    : 'bg-paper-subtle text-ink-faint cursor-not-allowed'
                }`}
              >
                <span>
                  {isExamMode
                    ? !canConfirmCurrent
                      ? useNumericCard
                        ? 'Enter your numeric answer'
                        : 'Select an answer'
                      : currentIndex + 1 === queue.length
                      ? 'Finish Exam & Open Debrief'
                      : 'Next Question'
                    : canConfirmCurrent
                    ? 'Check Answer'
                    : useNumericCard
                    ? 'Enter your numeric answer'
                    : 'Select an answer'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-paper hover:opacity-90 active:scale-[0.99] transition-all"
              >
                <span>
                  {currentIndex + 1 >= queue.length ? 'Finish Session' : 'Next Question'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
