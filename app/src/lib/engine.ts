import { ALL_QUESTIONS, QUESTIONS_BY_SUBJECT } from '../data';
import { predictVsfsGrade, SUBJECTS } from '../data/subjects';
import {
  ActiveSessionConfig,
  ConfidenceLevel,
  ExamTierFilter,
  Question,
  QuestionOption,
  QuestionProgress,
  SubjectId,
  VsfsGrade,
} from '../types';

/**
 * Pure Fisher-Yates shuffle returning a new array.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffles answer options on every question render so learners never memorize letter positions.
 */
export function shuffleOptions(options: QuestionOption[]): QuestionOption[] {
  return shuffleArray(options);
}

/**
 * Days remaining until exam date (clamped to >= 0).
 */
export function daysUntilExam(examDateIso: string): number {
  if (!examDateIso) return 14;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(examDateIso + 'T00:00:00').getTime();
  if (Number.isNaN(target)) return 14;
  return Math.max(0, Math.round((target - today) / (1000 * 60 * 60 * 24)));
}

/**
 * Cepeda et al. (2008) exam-countdown-aware spacing interval in hours.
 * Shorter retention horizons compress ISI to ~20-30% of remaining days so cards stay fresh for exam day.
 */
export function computeNextReviewIso(
  consecutiveCorrect: number,
  isCorrect: boolean,
  examDateIso: string
): string {
  const now = Date.now();
  if (!isCorrect) {
    // Missed items return quickly (15 min soft cooldown for future sessions; also re-queued in active session)
    return new Date(now + 15 * 60 * 1000).toISOString();
  }

  const daysLeft = Math.max(1, daysUntilExam(examDateIso));
  const baseHours =
    consecutiveCorrect <= 1
      ? Math.min(24, Math.max(4, daysLeft * 24 * 0.15))
      : consecutiveCorrect === 2
      ? Math.min(72, Math.max(12, daysLeft * 24 * 0.25))
      : Math.min(168, Math.max(24, daysLeft * 24 * 0.35));

  return new Date(now + Math.round(baseHours * 60 * 60 * 1000)).toISOString();
}

/**
 * Anti-Memorization Auto-Swap:
 * For each conceptId, selects the lowest variantIndex (1 -> 2 -> 3) that has NOT yet reached
 * `swapThreshold` correct answers. If all variants are retired, picks the highest/least-recently-seen variant
 * so the concept remains reviewable if explicitly drilled.
 */
export function selectActiveVariantForConcept(
  variants: Question[],
  progressMap: Record<string, QuestionProgress>,
  swapThreshold: number
): { question: Question; allRetired: boolean; activeVariantNumber: number; totalVariants: number } {
  const sorted = [...variants].sort((a, b) => a.variantIndex - b.variantIndex);
  for (const variant of sorted) {
    const prog = progressMap[variant.id];
    const retired = prog ? prog.isRetired || prog.correctCount >= swapThreshold : false;
    if (!retired) {
      return {
        question: variant,
        allRetired: false,
        activeVariantNumber: variant.variantIndex,
        totalVariants: sorted.length,
      };
    }
  }
  // All variants retired: pick the least recently answered variant so user can still review if desired
  const leastRecent = [...sorted].sort((a, b) => {
    const ta = progressMap[a.id]?.lastAnsweredAt ? Date.parse(progressMap[a.id].lastAnsweredAt) : 0;
    const tb = progressMap[b.id]?.lastAnsweredAt ? Date.parse(progressMap[b.id].lastAnsweredAt) : 0;
    return ta - tb;
  })[0];

  return {
    question: leastRecent,
    allRetired: true,
    activeVariantNumber: leastRecent.variantIndex,
    totalVariants: sorted.length,
  };
}

/**
 * Applies the Exam Tier Filter (`balanced` ~78/22, `exam_direct`, `foundational_support`).
 */
export function filterByExamTier(questions: Question[], filter: ExamTierFilter): Question[] {
  if (filter === 'exam_direct') {
    const filtered = questions.filter((q) => q.examTier === 'exam_direct');
    return filtered.length > 0 ? filtered : questions;
  }
  if (filter === 'foundational_support') {
    const filtered = questions.filter((q) => q.examTier === 'foundational_support');
    return filtered.length > 0 ? filtered : questions;
  }

  // Balanced (~78% exam_direct, ~22% foundational_support)
  const direct = shuffleArray(questions.filter((q) => q.examTier === 'exam_direct'));
  const support = shuffleArray(questions.filter((q) => q.examTier === 'foundational_support'));
  if (direct.length === 0 || support.length === 0) {
    return shuffleArray(questions);
  }

  // Interleave ~3-4 direct questions for every 1 support question
  const result: Question[] = [];
  let di = 0;
  let si = 0;
  while (di < direct.length || si < support.length) {
    for (let k = 0; k < 3 && di < direct.length; k++) {
      result.push(direct[di++]);
    }
    if (si < support.length) {
      result.push(support[si++]);
    }
    if (di >= direct.length && si < support.length) {
      while (si < support.length) result.push(support[si++]);
    }
  }
  return result;
}

/**
 * Builds the question queue for any of the 4 study modes, honoring:
 * - Anti-memorization auto-swap (`v1 -> v2 -> v3`)
 * - Strictly within-subject Interleaved Discrimination (`confusionGroup`)
 * - Mistakes Lab Hypercorrection priority (high-confidence mistakes first)
 * - VŠFS Exam Mock counts (20 PL, 15 AC, 8 Midterm / 11 Final EC)
 */
export function buildSessionQueue(
  config: ActiveSessionConfig,
  progressMap: Record<string, QuestionProgress>,
  swapThreshold: number
): Question[] {
  const poolBase: Question[] =
    config.subject === 'all' ? ALL_QUESTIONS : QUESTIONS_BY_SUBJECT[config.subject];

  // Direct targeted question drill (e.g. clicking a specific card in Mistakes Pool)
  if (config.specificQuestionIds && config.specificQuestionIds.length > 0) {
    const idSet = new Set(config.specificQuestionIds);
    const exact = ALL_QUESTIONS.filter((q) => idSet.has(q.id));
    if (exact.length > 0) return exact;
  }

  // Filter by selected topics (if user checked specific lectures in the 12-topic tree)
  let topicFiltered = poolBase;
  if (config.selectedTopics.length > 0) {
    topicFiltered = poolBase.filter((q) => config.selectedTopics.includes(q.topicNumber));
    if (topicFiltered.length === 0) {
      topicFiltered = poolBase;
    }
  }

  // Official VŠFS Economics Exam rules (Petr Mach): Midterm = Topics 1..6, Final = Topics 1..11 (excludes Topic 12)
  if (config.mode === 'exam' && config.subject === 'economics' && config.selectedTopics.length === 0) {
    const maxTopic = config.examVariant === 'midterm' ? 6 : 11;
    const scoped = topicFiltered.filter((q) => q.topicNumber >= 1 && q.topicNumber <= maxTopic);
    if (scoped.length > 0) topicFiltered = scoped;
  }

  // Mode 2: Mistakes Lab (Hypercorrection prioritized)
  if (config.mode === 'mistakes') {
    const mistakeQuestions = topicFiltered.filter((q) => progressMap[q.id]?.inMistakePool);
    const sorted = [...mistakeQuestions].sort((a, b) => {
      const pa = progressMap[a.id];
      const pb = progressMap[b.id];
      const hcDiff = Number(Boolean(pb?.highConfidenceError)) - Number(Boolean(pa?.highConfidenceError));
      if (hcDiff !== 0) return hcDiff;
      return (pb?.wrongCount ?? 0) - (pa?.wrongCount ?? 0);
    });
    return sorted;
  }

  // Group by conceptId so anti-memorization auto-swap chooses the right active variant
  const conceptGroups = new Map<string, Question[]>();
  for (const q of topicFiltered) {
    const list = conceptGroups.get(q.conceptId) ?? [];
    list.push(q);
    conceptGroups.set(q.conceptId, list);
  }

  const activeConceptItems = Array.from(conceptGroups.values()).map((variants) =>
    selectActiveVariantForConcept(variants, progressMap, swapThreshold)
  );

  // Separate unretired vs all-retired concepts (prioritize active unretired ones)
  const unretiredQuestions = activeConceptItems.filter((x) => !x.allRetired).map((x) => x.question);
  const retiredQuestions = activeConceptItems.filter((x) => x.allRetired).map((x) => x.question);
  const candidatePool =
    unretiredQuestions.length > 0
      ? [...unretiredQuestions, ...retiredQuestions]
      : retiredQuestions;

  // Apply Exam Tier filter
  const tierFiltered = filterByExamTier(candidatePool, config.examTierFilter);

  // Mode 4: Interleaved Discrimination & Worked Cases (strictly within subject, alternating confusionGroups)
  if (config.mode === 'interleaved') {
    // Prioritize items with workedSteps or shared confusionGroups, and strictly alternate confusionGroups
    const byConfusion = new Map<string, Question[]>();
    for (const q of tierFiltered) {
      const key = q.confusionGroup || `topic-${q.topicNumber}`;
      const arr = byConfusion.get(key) ?? [];
      arr.push(q);
      byConfusion.set(key, arr);
    }

    // Sort buckets so workedSteps & larger confusionGroups appear prominently
    const buckets = Array.from(byConfusion.values()).map((arr) =>
      arr.sort((a, b) => Number(Boolean(b.workedSteps?.length)) - Number(Boolean(a.workedSteps?.length)))
    );
    const interleaved: Question[] = [];
    let remaining = true;
    while (remaining) {
      remaining = false;
      for (const bucket of buckets) {
        const next = bucket.shift();
        if (next) {
          interleaved.push(next);
          remaining = true;
        }
      }
    }
    return interleaved.slice(0, config.sessionSize ?? 15);
  }

  // Mode 3: Exam Simulator (VŠFS exact target length + stratified lecture coverage)
  if (config.mode === 'exam') {
    let targetCount = 15;
    if (config.subject === 'private-law') targetCount = 20;
    else if (config.subject === 'accounting') targetCount = 15;
    else if (config.subject === 'economics') {
      targetCount = config.examVariant === 'midterm' ? 8 : 11;
    }

    // Prefer exam_direct in Exam Simulator, supplement if needed
    const directFirst = [
      ...shuffleArray(tierFiltered.filter((q) => q.examTier === 'exam_direct')),
      ...shuffleArray(tierFiltered.filter((q) => q.examTier !== 'exam_direct')),
    ];

    // Stratified sampling: pick 1 question per available lecture first (e.g. 1 per Topic 1..11 in Economics Final)
    const byTopic = new Map<number, Question[]>();
    for (const q of directFirst) {
      const list = byTopic.get(q.topicNumber) ?? [];
      list.push(q);
      byTopic.set(q.topicNumber, list);
    }

    const picked: Question[] = [];
    const pickedIds = new Set<string>();
    const topicKeys = shuffleArray(Array.from(byTopic.keys()));

    for (const tKey of topicKeys) {
      if (picked.length >= targetCount) break;
      const candidate = byTopic.get(tKey)?.[0];
      if (candidate) {
        picked.push(candidate);
        pickedIds.add(candidate.id);
      }
    }

    for (const q of directFirst) {
      if (picked.length >= targetCount) break;
      if (!pickedIds.has(q.id)) {
        picked.push(q);
        pickedIds.add(q.id);
      }
    }

    return shuffleArray(picked);
  }

  // Mode 1: Smart Study — ALWAYS prioritize fresh unseen questions first, avoid repeating just-seen items,
  // and cap due/mistake reviews at max 2 per session (Mistakes Pool handles dedicated error drilling).
  const now = Date.now();
  const RECENT_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

  const unseen: Question[] = [];
  const dueOrMistake: Question[] = [];
  const inProgress: Question[] = [];
  const recentlySeenOrRetired: Question[] = [];

  for (const q of shuffleArray(tierFiltered)) {
    const p = progressMap[q.id];
    if (!p) {
      unseen.push(q);
      continue;
    }
    const lastMs = p.lastAnsweredAt ? Date.parse(p.lastAnsweredAt) : 0;
    const seenRecently = lastMs > 0 && now - lastMs < RECENT_COOLDOWN_MS;

    if (seenRecently || p.isRetired || p.correctCount >= swapThreshold) {
      recentlySeenOrRetired.push(q);
    } else if (p.inMistakePool || (p.nextReviewAt && Date.parse(p.nextReviewAt) <= now)) {
      dueOrMistake.push(q);
    } else {
      inProgress.push(q);
    }
  }

  // Sort recentlySeen oldest-first so even if all questions were seen, you get the least recent ones
  recentlySeenOrRetired.sort((a, b) => {
    const ta = progressMap[a.id]?.lastAnsweredAt ? Date.parse(progressMap[a.id].lastAnsweredAt) : 0;
    const tb = progressMap[b.id]?.lastAnsweredAt ? Date.parse(progressMap[b.id].lastAnsweredAt) : 0;
    return ta - tb;
  });

  const sessionQueue: Question[] = [
    ...dueOrMistake.slice(0, 2),
    ...unseen,
    ...inProgress,
    ...dueOrMistake.slice(2),
    ...recentlySeenOrRetired,
  ];

  return sessionQueue.slice(0, config.sessionSize ?? 12);
}

/**
 * Computes updated QuestionProgress IMMEDIATELY on answering a single question.
 */
export function computeUpdatedProgress(
  question: Question,
  prev: QuestionProgress | undefined,
  isCorrect: boolean,
  confidence: ConfidenceLevel | undefined,
  swapThreshold: number,
  examDateIso: string
): {
  updated: QuestionProgress;
  justRetired: boolean;
  justClearedMistake: boolean;
  isHypercorrectionError: boolean;
} {
  const nowIso = new Date().toISOString();
  const prevCorrect = prev?.correctCount ?? 0;
  const prevWrong = prev?.wrongCount ?? 0;
  const prevConsecutive = prev?.consecutiveCorrect ?? 0;
  const prevInMistakes = prev?.inMistakePool ?? false;
  const prevMistakeStreak = prev?.mistakeClearStreak ?? 0;
  const wasRetired = prev?.isRetired ?? false;

  const newCorrect = isCorrect ? prevCorrect + 1 : prevCorrect;
  const newWrong = isCorrect ? prevWrong : prevWrong + 1;
  const newConsecutive = isCorrect ? prevConsecutive + 1 : 0;

  // Mistakes Lab rule: wrong answer immediately enters Mistake Pool; exits ONLY after 2 consecutive correct hits
  let newInMistakes = prevInMistakes;
  let newMistakeStreak = prevMistakeStreak;
  let justClearedMistake = false;

  if (!isCorrect) {
    newInMistakes = true;
    newMistakeStreak = 0;
  } else if (prevInMistakes) {
    newMistakeStreak = prevMistakeStreak + 1;
    if (newMistakeStreak >= 2) {
      newInMistakes = false;
      justClearedMistake = true;
    }
  }

  const isHypercorrectionError = !isCorrect && confidence === 'sure';
  const highConfidenceError = !isCorrect
    ? isHypercorrectionError || Boolean(prev?.highConfidenceError)
    : newInMistakes
    ? Boolean(prev?.highConfidenceError)
    : false;

  const isRetired = wasRetired || newCorrect >= swapThreshold;
  const justRetired = !wasRetired && isRetired;

  const updated: QuestionProgress = {
    questionId: question.id,
    conceptId: question.conceptId,
    subject: question.subject,
    topicNumber: question.topicNumber,
    variantIndex: question.variantIndex,
    correctCount: newCorrect,
    wrongCount: newWrong,
    consecutiveCorrect: newConsecutive,
    inMistakePool: newInMistakes,
    mistakeClearStreak: newMistakeStreak,
    lastConfidence: confidence ?? prev?.lastConfidence,
    highConfidenceError,
    isRetired,
    nextReviewAt: computeNextReviewIso(newConsecutive, isCorrect, examDateIso),
    lastAnsweredAt: nowIso,
  };

  return { updated, justRetired, justClearedMistake, isHypercorrectionError };
}

export interface TopicReadiness {
  topicNumber: number;
  title: string;
  subtitle: string;
  totalQuestions: number;
  answeredQuestions: number;
  masteryPct: number;
  mistakeCount: number;
  retiredCount: number;
}

export const MIN_CALIBRATION_QUESTIONS = 15;

export interface SubjectReadiness {
  subject: SubjectId;
  totalQuestions: number;
  totalConcepts: number;
  answeredConcepts: number;
  answeredQuestionsCount: number;
  isCalibrated: boolean;
  calibrationTarget: number;
  masteryPct: number;
  accuracyRatio: number | null;
  predictedGrade: VsfsGrade;
  mistakeCount: number;
  highConfidenceMistakeCount: number;
  retiredVariantsCount: number;
  mutatedConceptsCount: number;
  topicStats: TopicReadiness[];
}

export function computeSubjectReadiness(
  subject: SubjectId,
  progressMap: Record<string, QuestionProgress>,
  swapThreshold: number
): SubjectReadiness {
  const questions = QUESTIONS_BY_SUBJECT[subject];
  const meta = SUBJECTS[subject];

  const concepts = new Map<string, Question[]>();
  for (const q of questions) {
    const arr = concepts.get(q.conceptId) ?? [];
    arr.push(q);
    concepts.set(q.conceptId, arr);
  }

  let answeredQuestionsCount = 0;
  let currentFormSum = 0;
  let mistakeCount = 0;
  let highConfidenceMistakeCount = 0;
  let retiredVariantsCount = 0;
  const touchedTopics = new Set<number>();

  for (const q of questions) {
    const p = progressMap[q.id];
    if (!p) continue;
    answeredQuestionsCount++;
    touchedTopics.add(q.topicNumber);

    if (p.inMistakePool) {
      mistakeCount++;
      if (p.highConfidenceError) highConfidenceMistakeCount++;
    }
    const retired = p.isRetired || p.correctCount >= swapThreshold;
    if (retired) {
      retiredVariantsCount++;
    }

    // Current-form question readiness (does NOT permanently punish Day-1 learning errors once cleared)
    let qForm = 0.5;
    if (p.inMistakePool) {
      qForm = p.highConfidenceError ? 0.15 : 0.3;
    } else if (retired) {
      qForm = 1.0;
    } else if (p.consecutiveCorrect >= 2) {
      qForm = 0.93;
    } else if (p.consecutiveCorrect === 1) {
      qForm = p.wrongCount > 0 ? 0.8 : 0.88;
    } else {
      const att = p.correctCount + p.wrongCount;
      qForm = att > 0 ? p.correctCount / att : 0.5;
    }
    currentFormSum += qForm;
  }

  let answeredConcepts = 0;
  let conceptMasterySum = 0;
  let mutatedConceptsCount = 0;

  for (const variants of concepts.values()) {
    const sorted = [...variants].sort((a, b) => a.variantIndex - b.variantIndex);
    const hasProgress = sorted.some((v) => Boolean(progressMap[v.id]));
    if (hasProgress) answeredConcepts++;

    // Did v1 retire so concept moved to mutated v2/v3?
    const v1 = sorted[0];
    const v1Prog = v1 ? progressMap[v1.id] : undefined;
    if (v1Prog && (v1Prog.isRetired || v1Prog.correctCount >= swapThreshold)) {
      mutatedConceptsCount++;
    }

    // Concept mastery score 0..1
    const bestScore = sorted.reduce((acc, v) => {
      const p = progressMap[v.id];
      if (!p) return acc;
      if (p.inMistakePool) return Math.max(acc, 0.25);
      const ratio = Math.min(1, p.correctCount / Math.max(1, swapThreshold));
      return Math.max(acc, ratio);
    }, 0);
    conceptMasterySum += bestScore;
  }

  const totalConcepts = concepts.size;
  const masteryPct = totalConcepts > 0 ? Math.round((conceptMasterySum / totalConcepts) * 100) : 0;
  const rawFormRatio =
    answeredQuestionsCount > 0 ? currentFormSum / answeredQuestionsCount : null;
  // Require at least MIN_CALIBRATION_QUESTIONS before predicting a letter grade on dashboards
  const isCalibrated = answeredQuestionsCount >= MIN_CALIBRATION_QUESTIONS;
  // Soft breadth factor if fewer than 4 lectures have been touched yet
  const breadthFactor = touchedTopics.size >= 4 ? 1.0 : 0.88;
  const calibratedRatio =
    isCalibrated && rawFormRatio !== null ? Math.min(1, rawFormRatio * breadthFactor) : null;
  const predictedGrade = predictVsfsGrade(subject, calibratedRatio);

  const topicStats: TopicReadiness[] = meta.topics.map((t) => {
    const tQuestions = questions.filter((q) => q.topicNumber === t.number);
    let tAnswered = 0;
    let tScoreSum = 0;
    let tMistakes = 0;
    let tRetired = 0;

    for (const q of tQuestions) {
      const p = progressMap[q.id];
      if (!p) continue;
      tAnswered++;
      if (p.inMistakePool) tMistakes++;
      if (p.isRetired || p.correctCount >= swapThreshold) tRetired++;
      const score = p.inMistakePool
        ? 0.2
        : Math.min(1, p.correctCount / Math.max(1, swapThreshold));
      tScoreSum += score;
    }

    return {
      topicNumber: t.number,
      title: t.title,
      subtitle: t.subtitle,
      totalQuestions: tQuestions.length,
      answeredQuestions: tAnswered,
      masteryPct: tQuestions.length > 0 ? Math.round((tScoreSum / tQuestions.length) * 100) : 0,
      mistakeCount: tMistakes,
      retiredCount: tRetired,
    };
  });

  return {
    subject,
    totalQuestions: questions.length,
    totalConcepts,
    answeredConcepts,
    answeredQuestionsCount,
    isCalibrated,
    calibrationTarget: MIN_CALIBRATION_QUESTIONS,
    masteryPct,
    accuracyRatio: rawFormRatio,
    predictedGrade,
    mistakeCount,
    highConfidenceMistakeCount,
    retiredVariantsCount,
    mutatedConceptsCount,
    topicStats,
  };
}

/**
 * Picks the top `limit` weakest lectures for "If Exam Were Tomorrow" gap-closing drills.
 * Prioritizes topics with active mistakes first, then lowest mastery percentage.
 */
export function getWeakestTopics(
  stats: SubjectReadiness,
  limit = 2
): { topics: TopicReadiness[]; gapQuestionsCount: number } {
  const candidates = stats.topicStats.filter((t) => t.totalQuestions > 0);
  const sorted = [...candidates].sort((a, b) => {
    // Active mistakes always bubble up first
    if ((b.mistakeCount > 0) !== (a.mistakeCount > 0)) {
      return Number(b.mistakeCount > 0) - Number(a.mistakeCount > 0);
    }
    if (b.mistakeCount !== a.mistakeCount) {
      return b.mistakeCount - a.mistakeCount;
    }
    if (a.masteryPct !== b.masteryPct) {
      return a.masteryPct - b.masteryPct;
    }
    if (a.answeredQuestions !== b.answeredQuestions) {
      return a.answeredQuestions - b.answeredQuestions;
    }
    return a.topicNumber - b.topicNumber;
  });

  const weakest = sorted.slice(0, limit);
  const gapQuestionsCount = weakest.reduce((sum, t) => {
    const remaining = Math.max(t.mistakeCount, t.totalQuestions - t.retiredCount);
    return sum + Math.max(1, remaining);
  }, 0);

  return { topics: weakest, gapQuestionsCount };
}
