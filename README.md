# Katedra · VŠFS Prep Studio

An evidence-based, responsive exam preparation web portal built for Year 1 courses at **VŠFS (University of Finance and Administration, Prague)** as part of the **Applied AI (AAI)** final project:

- **Private Law 1 (`BA_PLw_1`)**
- **Accounting 1 (`BA_Ac_1`)**
- **Economics 1 (`BA_EC_1`)**

## Key Features
- **Evidence-Based Study Engine**: Grounded in 33 peer-reviewed cognitive psychology meta-analyses (`docs/research/study-methods.md`) — combining Active Recall, Exam-Countdown Spaced Review, Within-Subject Interleaving, and Hypercorrection.
- **Anti-Memorization Question Variations**: Concept families automatically rotate to fresh variations (`v1 → v2 → v3`) after 3 correct answers, with shuffled answer options on every attempt.
- **Direct Numeric Problem Solving & Interactive Diagrams**: Calculation problems use direct numeric input with unit badges and tolerance checks; Microeconomics questions feature spoiler-free SVG diagrams that reveal shifts after submission.
- **Inline Partial Translation**: One-tap domain-accurate Russian translation popover (desktop) / bottom sheet (mobile) for legal, accounting, and economic terms without translating the entire exam interface.
- **Immediate Per-Answer Cloud Sync**: Built with **React + TypeScript + Vite + Tailwind CSS + Supabase (PostgreSQL)** so progress, Mistakes Pool, and saved glossary terms sync across desktop and mobile automatically.

## Local Development
```bash
cd app
npm install
npm run sync:questions
npm run dev
```
