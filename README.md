# Katedra · VŠFS Prep Studio

**Live Web Portal (Desktop & Mobile):** https://behelit1244.github.io/katedra-vsfs/

An evidence-based, responsive exam preparation web portal (100% English UI with inline Russian domain-term translation) built for Year 1 courses at **VŠFS (University of Finance and Administration, Prague)** as part of the **Applied AI (AAI)** final project:

- **Private Law 1 (`BA_PLw_1`)** — **216** verified questions (`18` per lecture across Lectures 1–12)
- **Accounting 1 (`BA_Ac_1`)** — **216** verified questions (`18` per lecture across Lectures 1–12, including **32** calculation tasks)
- **Economics 1 (`BA_EC_1`)** — **216** verified questions (`18` per lecture across Lectures 1–12, including **57** calculation tasks & **38** inline SVG diagrams)

## Question Bank & Architecture Highlights
- **648 QA-Audited Questions**: Grounded directly in **74** official VŠFS course files (`77.8%` exam-direct / `22.2%` foundational support), audited for statutory/numerical accuracy and psychometric option-length balance (`21.5%–21.7%` longest-correct rate).
- **Evidence-Based Study Engine**: Grounded in **33** peer-reviewed cognitive psychology meta-analyses (`docs/research/study-methods.md`) — combining Active Recall, Exam-Countdown Spaced Review, Within-Subject Interleaving, and Hypercorrection.
- **Anti-Memorization Question Variations**: **232** multi-variant concept families (**579** questions) automatically rotate `v1 → v2 → v3` after 3 correct answers, with Fisher–Yates option shuffling on every attempt.
- **Contextual Calculator, T-Account & Microeconomics Diagrams**: **89** quantitative problems feature direct numeric input with built-in scratchpad calculator / T-account; **38** Microeconomics questions include spoiler-free inline SVG diagrams that reveal curve shifts on submit.
- **Inline Partial Translation & 856-Term Glossary**: One-tap domain-accurate Russian translation popover (desktop) / bottom sheet (mobile) across **856** unique exam terms (`1,458` contextual entries) without translating the exam UI.
- **Cloud Sync + Offline Backup**: Built with **React + TypeScript + Vite + Tailwind CSS + Supabase (PostgreSQL)** with immediate local persistence, batch cloud sync across desktop and mobile, and `.json` offline backup/restore.

## Local Development & Build
```bash
cd app
npm install
npm run sync:questions
npm run dev
# Production bundle (GitHub Pages ready):
npm run build
```
