import privateLawRaw from './private-law.json';
import accountingRaw from './accounting.json';
import economicsRaw from './economics.json';
import { GlossaryTerm, Question, SubjectId } from '../types';

export const PRIVATE_LAW_QUESTIONS = privateLawRaw as Question[];
export const ACCOUNTING_QUESTIONS = accountingRaw as Question[];
export const ECONOMICS_QUESTIONS = economicsRaw as Question[];

export const QUESTIONS_BY_SUBJECT: Record<SubjectId, Question[]> = {
  'private-law': PRIVATE_LAW_QUESTIONS,
  accounting: ACCOUNTING_QUESTIONS,
  economics: ECONOMICS_QUESTIONS,
};

export const ALL_QUESTIONS: Question[] = [
  ...PRIVATE_LAW_QUESTIONS,
  ...ACCOUNTING_QUESTIONS,
  ...ECONOMICS_QUESTIONS,
];

export const QUESTION_MAP: Record<string, Question> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q])
);

export interface AggregatedGlossaryEntry extends GlossaryTerm {
  termKey: string;
  subject: SubjectId;
  topicNumber: number;
  topic: string;
}

export function normalizeTermKey(term: string, subject: SubjectId): string {
  return `${subject}::${term.trim().toLowerCase()}`;
}

export function getCourseGlossary(): AggregatedGlossaryEntry[] {
  const seen = new Map<string, AggregatedGlossaryEntry>();
  for (const q of ALL_QUESTIONS) {
    for (const gt of q.glossaryTerms || []) {
      const key = normalizeTermKey(gt.term, q.subject);
      if (!seen.has(key)) {
        seen.set(key, {
          ...gt,
          termKey: key,
          subject: q.subject,
          topicNumber: q.topicNumber,
          topic: q.topic,
        });
      }
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.term.localeCompare(b.term));
}

export function getQuestionsByConcept(conceptId: string): Question[] {
  return ALL_QUESTIONS.filter((q) => q.conceptId === conceptId).sort(
    (a, b) => a.variantIndex - b.variantIndex
  );
}
