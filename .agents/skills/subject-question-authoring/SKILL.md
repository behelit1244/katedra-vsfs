---
name: subject-question-authoring
description: >-
  Transforms raw university lectures, notes, and past exams into structured,
  exam-accurate question pools (200-250 per subject) with exam-direct and
  foundational tiers, anti-memorization mutated variants (for 3-correct-answer
  auto-swap), multi-mode support, and partial translation metadata.
---

# Subject Question Pool Authoring Standard

Use this skill when processing materials from `материалы/<subject>/` into structured question pools for the web app.

## Target Pool Size & Composition (Per Subject: 200–250 Questions)
Each subject (`private-law`, `accounting`, `economics`) targets **200–250 verified questions**, structured into two explicit tiers (`examTier`):

1. **`exam_direct` (~75–80% of pool, ~165–190 questions)**:
   - High-yield exam-realistic questions directly aligned with the real VŠFS exam format (`EXAM_FORMAT.md`).
   - Built as **Concept Variant Families (`conceptId`)**:
     - ~70–85 distinct core concepts covering EVERY lecture/chapter/seminar.
     - For the **most important fragments** of each topic, author **2–3 mutated variants** (`variantIndex: 1, 2, 3`) sharing the same `conceptId`!
     - Each variant changes the angle, numbers, fact pattern, exception, or distractors so when the user answers a question correctly **3 times**, the app automatically swaps it out for the next mutated variant — making surface memorization impossible!
2. **`foundational_support` (~20–25% of pool, ~40–55 questions)**:
   - Smaller, clearly tagged share of questions that verify solid knowledge of the course material indirectly (e.g., recognizing which formula/concept/principle is shown, mapping terminology, checking intuition before tackling exam traps).
   - Unlikely to appear verbatim on the exam, yet essential for building exam readiness.

## Grounding Rule
- Every question MUST be grounded in the actual university materials stored under `материалы/<subject>/`.
- Tag every question with `sourceRef` (filename + slide/page/section) so learners can verify the exact origin.
- Every generated pool MUST pass inspection by `question-qa-auditor`.

## Required Question Schema Fields
- `id`: unique string (e.g., `pl-001-v1`)
- `subject`: `"private-law" | "accounting" | "economics"`
- `topic`: lecture/chapter title
- `conceptId`: shared family ID for mutated variants (e.g., `pl-limitation-vs-preclusion`)
- `variantIndex`: `1 | 2 | 3` (powers automatic swap after 3 correct answers)
- `examTier`: `"exam_direct" | "foundational_support"`
- `format`: `"mcq" | "multi_select" | "true_false_justify" | "case_or_calc"`
- `confusionGroup`: tag grouping easily confused concepts *within* the same subject (for Interleaved Discrimination Drill)
- `difficulty`: `1 | 2 | 3`
- `sourceRef`: exact file + lecture/page/section reference
- `stem`: question text in original exam language (`en`)
- `options`: array of `{ id, text, isCorrect, whyWrong? }` (always shuffled at runtime)
- `explanation`: concise, high-information rationale (`whyCorrect` + key takeaway)
- `workedSteps` (optional, for `case_or_calc` Worked → Faded → Solo mode): array of step objects `{ stepTitle, prompt, solution }`
- `glossaryTerms`: array of `{ term, translationRu, note? }` for accurate inline partial translation
- `stemTranslationRu`: natural Russian translation of the stem (only shown on partial/clause request, never auto-shown)
