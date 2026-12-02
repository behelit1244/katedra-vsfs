---
name: edtech-ui-design
description: >-
  Guides the creation of a distinctive, non-template, responsive (desktop + mobile)
  exam preparation web application informed by curated EdTech and modern product
  benchmarks, including inline partial translation UX.
---

# Non-Template EdTech UI/UX & Architecture Skill

## Anti-Template Manifesto
- **NEVER** build a generic SaaS dashboard with bland purple gradients, cluttered sidebars, stock card grids, or cramped form tables.
- Design an **editorial, calm, high-focus study environment** with deliberate typography, crisp visual hierarchy, tactile micro-interactions, and distinct visual identities/accents for each of the 3 subjects:
  - **Private Law**: refined editorial ink / burgundy or slate-gold authority
  - **Accounting**: crisp ledger emerald / structured precision grid
  - **Economics**: vivid cobalt / terracotta analytical clarity
- Mobile-first ergonomics: every test flow must work comfortably one-handed on a phone (thumb-zone bottom action bar, large tap targets >= 44px, zero horizontal overflow) AND scale cleanly to a wide desktop study cockpit (keyboard shortcuts `1-4`, `Space`, `Enter`, split-view explanation/translation drawer).

## Visual Curated Benchmark Patterns to Synthesize (Насмотренность)
Before coding UI components, benchmark and adapt proven patterns (never copy blindly):
1. **Brilliant.org**: clean distraction-free canvas, progressive disclosure of hints/steps, visual clarity for quantitative & logical problems.
2. **Duolingo**: effortless session flow, clear progress bar, tactile answer feedback, forgiving streaks & micro-celebrations without childish clutter.
3. **Readwise / Anki / RemNote**: rapid active-recall cadence, confidence rating buttons, keyboard-first desktop flow, mastery heatmaps.
4. **Linear / Stripe / Notion**: crisp typography, generous whitespace, calm neutral surfaces, subtle borders, instant responsiveness.
5. **DeepL / LingQ / Kindle Lookup**: effortless **partial translation** — selecting/tapping a word or clause inside a question or answer opens a non-intrusive floating popover or bottom sheet showing domain-accurate translation + optional term save, without disrupting test focus or giving away the answer.

## Mandatory UX Flows to Design Well
1. **Home / Subject Hub**: immediate jump into "Smart Daily Review" or pick Private Law / Accounting / Economics with mastery ring & exam countdown.
2. **Test Runner (Multi-Mode)**: supports multiple evidence-based modes (Active Recall Flashcards, Timed Exam Simulation, Interleaved Mixed Drill, Mistake/Hypercorrection Recovery, Case/Calculation Step-by-Step).
3. **Inline Partial Translation**:
   - Tap/select any phrase or domain term in a question stem OR answer option -> instant contextual translation popover (desktop) / bottom sheet (mobile).
   - Toggle button to translate a single option or just the question stem, keeping original terms visible side-by-side so learners still learn the exam language.
4. **Post-Answer Review**: explains *why* the right answer is right AND *why* each wrong option is a trap, linking back to the source lecture/exam in `материалы/`.
5. **Responsive Verification**: verify layout and interactions at mobile (`390x844`) and desktop (`1440x900`) viewports.
