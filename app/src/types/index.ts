export type SubjectId = 'private-law' | 'accounting' | 'economics';

export interface QuestionOption {
  id: 'a' | 'b' | 'c' | 'd';
  text: string;
  translationRu: string;
  isCorrect: boolean;
  whyWrong?: string;
}

export interface WorkedStep {
  stepTitle: string;
  prompt: string;
  solution: string;
}

export interface GlossaryTerm {
  term: string;
  translationRu: string;
  note?: string;
}

export type SvgDiagramType =
  | 'sd-shift'
  | 'price-ceiling'
  | 'price-floor'
  | 'monopoly'
  | 'perfect-competition'
  | 'elasticity'
  | 'indifference'
  | 'production';

export type CurveShiftType =
  | 'demand-right'
  | 'demand-left'
  | 'supply-right'
  | 'supply-left'
  | 'none';

export interface SvgDiagramSpec {
  type: SvgDiagramType;
  title: string;
  curveShift?: CurveShiftType;
  caption: string;
}

export interface Question {
  id: string;
  subject: SubjectId;
  topicNumber: number;
  topic: string;
  conceptId: string;
  variantIndex: 1 | 2 | 3;
  examTier: 'exam_direct' | 'foundational_support';
  format: 'mcq' | 'true_false_justify' | 'case_or_calc';
  confusionGroup: string;
  difficulty: 1 | 2 | 3;
  sourceRef: string;
  stem: string;
  stemTranslationRu: string;
  options: QuestionOption[];
  explanation: string;
  numericAnswer?: number;
  numericTolerance?: number;
  numericUnit?: string;
  inputPrompt?: string;
  workedSteps?: WorkedStep[];
  svgDiagram?: SvgDiagramSpec | null;
  glossaryTerms: GlossaryTerm[];
}

export type StudyMode = 'smart' | 'mistakes' | 'exam' | 'interleaved';

export type ExamTierFilter = 'balanced' | 'exam_direct' | 'foundational_support';

export type ConfidenceLevel = 'guess' | 'unsure' | 'sure';

export type VsfsGrade = 'A' | 'B' | 'C' | 'D' | 'F' | '—';

export interface QuestionProgress {
  questionId: string;
  conceptId: string;
  subject: SubjectId;
  topicNumber: number;
  variantIndex: 1 | 2 | 3;
  correctCount: number;
  wrongCount: number;
  consecutiveCorrect: number;
  inMistakePool: boolean;
  mistakeClearStreak: number;
  lastConfidence?: ConfidenceLevel;
  highConfidenceError: boolean;
  isRetired: boolean;
  nextReviewAt?: string;
  lastAnsweredAt: string;
}

export interface StudySessionRecord {
  id: string;
  subject: SubjectId | 'all';
  mode: StudyMode;
  totalQuestions: number;
  correctAnswers: number;
  highConfidenceErrors: number;
  predictedGrade?: VsfsGrade;
  durationSeconds: number;
  completedAt: string;
}

export interface SavedTerm {
  termKey: string;
  term: string;
  translationRu: string;
  note?: string;
  subject: SubjectId;
  savedAt: string;
}

export type SessionSize = 5 | 12 | 25;

export interface UserSettings {
  theme: 'light' | 'dark';
  swapThreshold: number;
  defaultSessionSize: SessionSize;
  examDates: Record<SubjectId, string>;
  recallFirstDefault: boolean;
  highlightTermsDefault: boolean;
  displayName: string;
}

export interface StudyStreak {
  days: number;
  lastStudyDate: string | null;
}

export interface ActiveSessionConfig {
  subject: SubjectId | 'all';
  mode: StudyMode;
  examTierFilter: ExamTierFilter;
  selectedTopics: number[];
  examVariant?: 'standard' | 'midterm' | 'final';
  sessionSize?: SessionSize;
  specificQuestionIds?: string[];
  title: string;
}

export interface ExamQuestionDraft {
  selectedOptionId?: string;
  numericInput?: string;
  flagged?: boolean;
}

export interface SavedActiveSession {
  config: ActiveSessionConfig;
  questionIds: string[];
  currentIndex: number;
  secondsLeft: number;
  startedAtMs: number;
  savedAtIso: string;
  examDrafts?: Record<string, ExamQuestionDraft>;
}

export interface TopicInfo {
  number: number;
  title: string;
  subtitle: string;
}

export interface SubjectMeta {
  id: SubjectId;
  code: string;
  name: string;
  shortName: string;
  professor: string;
  accent: string;
  accentHover: string;
  softBgClass: string;
  badgeClass: string;
  borderAccentClass: string;
  ringColor: string;
  examFormatLabel: string;
  examQuestionCount: number;
  examDurationMinutes: number;
  passingSummary: string;
  topics: TopicInfo[];
}

export type AppScreen =
  | 'dashboard'
  | 'course-private-law'
  | 'course-accounting'
  | 'course-economics'
  | 'mistakes'
  | 'glossary'
  | 'profile';
