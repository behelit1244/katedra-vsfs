import { SubjectId, SubjectMeta, VsfsGrade } from '../types';

export const SUBJECTS: Record<SubjectId, SubjectMeta> = {
  'private-law': {
    id: 'private-law',
    code: 'BA_PLw_1',
    name: 'Private Law 1',
    shortName: 'Private Law',
    professor: 'JUDr. Zuzana Štenglová, Ph.D.',
    accent: '#8B2635',
    accentHover: '#731E2B',
    softBgClass: 'bg-law-soft',
    badgeClass: 'bg-[#8B2635]/10 text-[#8B2635] dark:bg-[#8B2635]/25 dark:text-[#F4A7B2]',
    borderAccentClass: 'border-[#8B2635]/30',
    ringColor: '#8B2635',
    examFormatLabel: '20 MCQ · 30 min · A (19–20) → F (≤12)',
    examQuestionCount: 20,
    examDurationMinutes: 30,
    passingSummary: '20–19 = A · 18–17 = B · 16–15 = C · 14–13 = D · ≤12 = F',
    topics: [
      { number: 1, title: 'Introduction & Principles of Private Law', subtitle: 'Private vs. public law, substantive & procedural rules, Czech Civil Code' },
      { number: 2, title: 'Persons & Legal Status', subtitle: 'Legal personality, capacity to act, minors & guardianship' },
      { number: 3, title: 'Protection of Personality', subtitle: 'Dignity, honor, privacy, name & remedies for infringement' },
      { number: 4, title: 'Legal Entities & Representation', subtitle: 'Corporate bodies, Power of Attorney (PoA) & statutory representation' },
      { number: 5, title: 'Property & Legal Concept of Things', subtitle: 'Tangible vs. intangible things, movables, immovables & accessories' },
      { number: 6, title: 'Legal Facts, Acts & Events', subtitle: 'Juridical acts, form requirements, apparent vs. invalid acts' },
      { number: 7, title: 'Statute of Limitations & Preclusion', subtitle: 'Limitation periods (promlčení) vs. preclusion (prekluze)' },
      { number: 8, title: 'Property Rights, Possession & Detention', subtitle: 'Rights in rem, lawful vs. good-faith possession & detention' },
      { number: 9, title: 'Ownership & Acquisition of Ownership', subtitle: 'Original vs. derivative acquisition, transfer & usucaption' },
      { number: 10, title: 'Co-ownership', subtitle: 'Ideal shares, management decisions & joint marital property' },
      { number: 11, title: 'Limitation of Ownership', subtitle: 'Neighboring rights, immissions, necessity & expropriation' },
      { number: 12, title: 'Easements & Real Burdens', subtitle: 'Servitudes (věcná břemena), usufruct & real encumbrances' },
    ],
  },
  accounting: {
    id: 'accounting',
    code: 'BA_Ac_1',
    name: 'Accounting 1',
    shortName: 'Accounting',
    professor: 'Ing. Jana Kotěšovcová, Ph.D.',
    accent: '#146C53',
    accentHover: '#0F5742',
    softBgClass: 'bg-accounting-soft',
    badgeClass: 'bg-[#146C53]/10 text-[#146C53] dark:bg-[#146C53]/25 dark:text-[#7CE0C0]',
    borderAccentClass: 'border-[#146C53]/30',
    ringColor: '#146C53',
    examFormatLabel: '15 questions (Midterm/Final) · Pass ≥ 60%',
    examQuestionCount: 15,
    examDurationMinutes: 35,
    passingSummary: 'Midterm (20 pts) + Final (30 pts) + Coursework · Credit threshold ≥ 60%',
    topics: [
      { number: 1, title: 'Basic Accounting Terms', subtitle: 'Accounting equation, double-entry logic & core definitions' },
      { number: 2, title: 'Accounting Information System', subtitle: 'Books of prime entry, journals, ledgers & accounting cycle' },
      { number: 3, title: 'Accounting Principles', subtitle: 'Accruals, prudence, going concern, consistency & materiality' },
      { number: 4, title: 'Account & Its Function', subtitle: 'T-accounts, debit/credit rules, balancing & Trial Balance' },
      { number: 5, title: 'Balance Sheet', subtitle: 'Statement of Financial Position structure & classification' },
      { number: 6, title: 'Accounting Assets', subtitle: 'Non-current assets, depreciation, inventory & receivables' },
      { number: 7, title: 'Liabilities & Equity', subtitle: 'Payables, provisions, share capital & retained earnings' },
      { number: 8, title: 'Income Statement', subtitle: 'Profit & Loss statement, COGS, Gross Profit & Net Income' },
      { number: 9, title: 'Revenues', subtitle: 'Revenue recognition, trade vs. cash discounts & sales returns' },
      { number: 10, title: 'Costs & Expenses', subtitle: 'Cost classification, accruals, prepayments & matching principle' },
      { number: 11, title: 'Statement of Cash Flows', subtitle: 'Operating, investing & financing cash flows (direct vs. indirect)' },
      { number: 12, title: 'Fundamental Accounting Concepts', subtitle: 'Financial ratios (ROCE, liquidity, gearing) & error correction' },
    ],
  },
  economics: {
    id: 'economics',
    code: 'BA_EC_1',
    name: 'Economics 1',
    shortName: 'Economics',
    professor: 'Ing. Petr Mach, Ph.D.',
    accent: '#1D4ED8',
    accentHover: '#1A40B5',
    softBgClass: 'bg-economics-soft',
    badgeClass: 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#1D4ED8]/25 dark:text-[#93B8FF]',
    borderAccentClass: 'border-[#1D4ED8]/30',
    ringColor: '#1D4ED8',
    examFormatLabel: 'Midterm: 8 MCQ (30m, ≥5/8) · Final: 11 MCQ (45m, ≥6/11)',
    examQuestionCount: 11,
    examDurationMinutes: 45,
    passingSummary: 'Midterm ≥ 5/8 (Topics 1–6) · Final ≥ 6/11 (Topics 1–11) · A–F Scale',
    topics: [
      { number: 1, title: 'What Economics Is', subtitle: 'Scarcity, opportunity cost, positive vs. normative analysis' },
      { number: 2, title: 'Ownership', subtitle: 'Property rights, economic incentives & tragedy of the commons' },
      { number: 3, title: 'Comparative Advantage', subtitle: 'Specialization, PPF frontiers & gains from trade' },
      { number: 4, title: 'Utility', subtitle: 'Total vs. marginal utility, diminishing MU & water–diamond paradox' },
      { number: 5, title: 'Consumer Choice', subtitle: 'Indifference curves, budget constraint, MRS & optimum' },
      { number: 6, title: 'Demand and Supply', subtitle: 'Laws of demand/supply, curve shifts & price elasticity' },
      { number: 7, title: 'Market Equilibrium', subtitle: 'Equilibrium, price ceilings/floors, surplus & deadweight loss' },
      { number: 8, title: 'Production Function', subtitle: 'Diminishing returns, MC, ATC, AVC & economies of scale' },
      { number: 9, title: 'Factor Markets & Loans', subtitle: 'Labor & capital markets, MRP, interest rates & time preference' },
      { number: 10, title: 'Profit Maximisation', subtitle: 'MR = MC rule, shutdown point & economic vs. accounting profit' },
      { number: 11, title: 'Market Models', subtitle: 'Perfect competition, monopoly, monopolistic competition & oligopoly' },
      { number: 12, title: 'General Equilibrium Theory', subtitle: 'Walrasian equilibrium, Pareto efficiency & market failures' },
    ],
  },
};

export const SUBJECT_LIST: SubjectMeta[] = [
  SUBJECTS['private-law'],
  SUBJECTS['accounting'],
  SUBJECTS['economics'],
];

/**
 * Predicts VŠFS letter grade from accuracy ratio (0..1) using each course's exact official scale.
 */
export function predictVsfsGrade(subject: SubjectId, accuracyRatio: number | null): VsfsGrade {
  if (accuracyRatio === null || Number.isNaN(accuracyRatio)) return '—';

  if (subject === 'private-law') {
    // 20-question scale: 20-19 A (95%+), 18-17 B (85%+), 16-15 C (75%+), 14-13 D (65%+), <=12 F
    const scoreOutOf20 = Math.round(accuracyRatio * 20);
    if (scoreOutOf20 >= 19) return 'A';
    if (scoreOutOf20 >= 17) return 'B';
    if (scoreOutOf20 >= 15) return 'C';
    if (scoreOutOf20 >= 13) return 'D';
    return 'F';
  }

  if (subject === 'accounting') {
    // Credit threshold 60%, mapped to VŠFS A-F bands
    const pct = accuracyRatio * 100;
    if (pct >= 90) return 'A';
    if (pct >= 80) return 'B';
    if (pct >= 70) return 'C';
    if (pct >= 60) return 'D';
    return 'F';
  }

  // Economics: Final pass >= 6/11 (~54.5%), standard VŠFS A-F bands
  const pct = accuracyRatio * 100;
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 55) return 'D';
  return 'F';
}

export function getGradeBadgeStyle(grade: VsfsGrade): string {
  switch (grade) {
    case 'A':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'B':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'C':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'D':
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
    case 'F':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    default:
      return 'bg-paper-subtle text-ink-muted border-paper-border';
  }
}

export interface GradeVerdict {
  shortLabel: string;
  detail: string;
  isPassing: boolean;
}

export function getGradeVerdict(grade: VsfsGrade): GradeVerdict {
  switch (grade) {
    case 'A':
      return {
        shortLabel: 'Excellent (1)',
        detail: 'If the exam were tomorrow, you are on track for top marks.',
        isPassing: true,
      };
    case 'B':
      return {
        shortLabel: 'Very Good',
        detail: 'Solid pass — polish 1–2 weaker lectures to push into A territory.',
        isPassing: true,
      };
    case 'C':
      return {
        shortLabel: 'Good (2)',
        detail: 'Passing level, but closing your weaker topics below will add a safety margin.',
        isPassing: true,
      };
    case 'D':
      return {
        shortLabel: 'Borderline (3)',
        detail: 'Close to the pass threshold — drill your priority topics right now.',
        isPassing: true,
      };
    case 'F':
      return {
        shortLabel: 'Fail Risk',
        detail: 'If the exam were tomorrow, there is a high risk of retake. Start with weak topics.',
        isPassing: false,
      };
    default:
      return {
        shortLabel: 'Not Measured',
        detail: 'Answer 5–10 questions to generate your predicted VŠFS grade.',
        isPassing: false,
      };
  }
}
