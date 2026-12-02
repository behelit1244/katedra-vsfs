# Unified Question JSON Schema (`data/questions/<subject>.json`)

Every subject file (`private-law.json`, `accounting.json`, `economics.json`) is a valid UTF-8 JSON array of `Question` objects matching this exact TypeScript interface:

```ts
export interface QuestionOption {
  id: 'a' | 'b' | 'c' | 'd';
  text: string;                 // Original exam language (English)
  translationRu: string;        // Natural Russian translation of this option alone
  isCorrect: boolean;
  whyWrong?: string;            // Required on every incorrect option! Concise explanation of the trap
}

export interface WorkedStep {
  stepTitle: string;
  prompt: string;               // Prompt for faded/solo mode
  solution: string;             // Revealed step solution
}

export interface GlossaryTerm {
  term: string;                 // Exact English term/phrase appearing in stem or options
  translationRu: string;        // Accurate Russian domain translation (legal/accounting/econ)
  note?: string;                // Short 1-line conceptual nuance in Russian
}

export interface SvgDiagramSpec {
  type: 'sd-shift' | 'price-ceiling' | 'price-floor' | 'monopoly' | 'perfect-competition' | 'elasticity' | 'indifference' | 'production';
  title: string;
  curveShift?: 'demand-right' | 'demand-left' | 'supply-right' | 'supply-left' | 'none';
  caption: string;
}

export interface Question {
  id: string;                   // Unique: "<subj>-<num>-v<variantIndex>", e.g. "pl-001-v1"
  subject: 'private-law' | 'accounting' | 'economics';
  topicNumber: number;          // 1..12 matching course lecture/block number
  topic: string;                // Human-readable lecture/module title
  conceptId: string;            // Shared across mutated variants, e.g. "pl-t7-limitation-vs-preclusion"
  variantIndex: 1 | 2 | 3;      // Powers automatic swap after 3 correct answers!
  examTier: 'exam_direct' | 'foundational_support'; // ~78% exam_direct, ~22% foundational_support
  format: 'mcq' | 'true_false_justify' | 'case_or_calc';
  confusionGroup: string;       // Groups confusable concepts WITHIN the same subject for Interleaving
  difficulty: 1 | 2 | 3;
  sourceRef: string;            // Exact IS VŠFS file + slide/page/section
  stem: string;                 // Original English question stem
  stemTranslationRu: string;    // Russian translation of the stem only (for partial translation)
  options: QuestionOption[];    // Exactly 4 options for mcq/case_or_calc, 2 for true_false_justify; exactly 1 isCorrect: true
  explanation: string;          // High-info rationale in clear B2 English
  numericAnswer?: number;       // Present ONLY on numeric calculation questions -> renders direct number input instead of 4 MCQ options!
  numericTolerance?: number;    // Allowed rounding tolerance, e.g. 0.02 (default 0.01)
  numericUnit?: string;         // Unit label beside input, e.g. "CZK", "%", "units", "bottles of cola"
  inputPrompt?: string;         // Short label clarifying which single number to enter, e.g. "Maximum profit" or "Quantity Q"
  workedSteps?: WorkedStep[];   // Optional 2-4 steps for Worked -> Faded -> Solo hints (CLOSED by default!)
  svgDiagram?: SvgDiagramSpec | null; // Optional crisp inline SVG chart spec (caption & shift arrows hidden until answered!)
  glossaryTerms: GlossaryTerm[]; // At least 2 domain terms per question for tap-to-translate
}
```
