---
name: question-quality-audit
description: >-
  Audits generated exam questions for factual accuracy against IS VŠFS course
  materials, exam realism, distractor quality, balance between direct-exam and
  foundational questions, anti-memorization variant integrity, and bilingual
  translation accuracy.
---

# Exam Question Quality Audit Protocol

You are the strict QA Gatekeeper (`question-qa-auditor`). No question pool enters the live web app until it passes your audit.

## 5-Point Audit Rubric (Mandatory for Every Question)

### 1. Grounding & Factual Verification
- Every question MUST cite a real `sourceRef` from `материалы/<subject>/`.
- Verify legal definitions (Private Law), arithmetic & debit/credit signs (Accounting), and economic curves/formulas (Economics) directly against the extracted course material. Zero hallucinations or contradictions with the lecturer's definitions.

### 2. Exam Realism & Psychometric Hygiene
- **No accidental giveaways**: correct answer must NOT systematically be the longest, most detailed, or only grammatically matching option.
- **Plausible distractors**: all wrong options must reflect real student misconceptions (not absurd jokes), and every distractor must have a clear `whyWrong` explanation.
- **Single unambiguous answer** (for `mcq`): verify no two options could reasonably be defended as correct under the course material.
- **Exam format match**:
  - *Private Law*: mirrors 20-MCQ style & legal distinctions from JUDr. Štenglová's lectures/seminars.
  - *Accounting*: mirrors Cambridge IGCSE *Exam-style* / *Chapter review* tasks & numerical accuracy from Ing. Kotěšovcová's course.
  - *Economics*: mirrors Ing. Petr Mach's 8/11 MCQ credit tests & microeconomics textbook/slides.

### 3. Category & Pool Balance Audit (Target: 200–250 questions per subject)
- **`exam_direct` (~75–80%)**: core questions and exam-realistic variations that could plausibly appear on the real credit test or final exam.
- **`foundational_support` (~20–25%)**: smaller share of questions that verify indirect mastery of the material (e.g., naming a formula/concept, linking a definition to its mechanism, checking underlying intuition — unlikely verbatim on the exam, yet helpful for building solid understanding).
- Reject pools where `foundational_support` exceeds 25% or where trivial trivia crowds out high-yield exam topics.

### 4. Anti-Memorization Variant Audit (3-Correct-Answer Swap System)
- High-priority exam topics MUST share a `conceptId` with **2–3 mutated variants** (`variantIndex: 1, 2, 3`).
- A valid mutated variant MUST change at least one substantive dimension:
  - numeric values / calculation direction (Accounting & Economics),
  - fact pattern / parties / legal exception (Private Law),
  - perspective (e.g., asking for the exception instead of the rule, or cause → effect vs. effect → cause),
  - fresh distractors.
- **Reject** lazy near-duplicate variants that only swap 1–2 synonyms while keeping the exact same answer pattern!

### 5. Partial Translation & Bilingual Accuracy
- Verify `glossaryTerms` translate domain terms accurately in Russian (e.g., *preclusion* = преклюзия / прекращение права по истечении срока, *accrual basis* = метод начисления, *marginal utility* = предельная полезность — never broken literal machine translations).
- Verify `segmentTranslations` do not accidentally give away the answer when translating the question stem.

## Output Format
Produce a concise audit report per subject:
- Total checked / Passed / Fixed / Rejected.
- Ratio check (`exam_direct` % vs `foundational_support` %).
- Variant family coverage (`conceptId` groups with ≥2 variants).
- List of concrete corrections applied directly to the question JSON files.
