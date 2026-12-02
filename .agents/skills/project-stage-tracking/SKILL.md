---
name: project-stage-tracking
description: >-
  Maintains accurate project progress tracking in PROJECT_STATUS.md, performs
  cross-document consistency audits across all project markdown files and disk
  artifacts, and produces concise stage briefings.
---

# Project Stage Tracking & Cross-Doc Consistency Audit

## Rules
1. Always inspect actual workspace artifacts (`материалы/`, `extracted/`, `data/questions/`, `app/`, `.agents/agents/`, `.agents/skills/`, `docs/`) before reporting status — never guess numbers from memory.
2. Keep `PROJECT_STATUS.md` strictly synchronized with reality after every milestone — update facts **in place** (replace outdated lines rather than appending verbose logs) so all root docs stay compact and easy to scan.

## Mandatory Cross-Doc Consistency Audit (Single Source of Truth)
After every significant milestone or plan change, cross-check ALL core project documents (`PROJECT_PLAN.md`, `PROJECT_STATUS.md`, `VIDEO_BRIEF_AND_LOG.md`, `AGENTS.md`, `AGENTS_ROSTER.md`) against actual files on disk:
- Exact exam date (`15 декабря 2026`) — zero stale date references.
- Exact agent count & skill count matching `.agents/agents/` and `.agents/skills/`.
- Exact file counts (`материалы/`, `extracted/`) and audited question counts (`data/questions/*.json`).
- Exact approved tech stack & UI mode count (`React + Vite + Tailwind + Supabase + GitHub Pages`, 6 screens, 4 UI modes).
- Fix any contradiction immediately so all documents tell one unified truth.

## Standard Briefing Format (for the user)
When the user asks "на каком мы этапе" / "status" / "where are we":
1. **Текущий этап** (1 sentence + overall progress).
2. **Что уже готово** (verified deliverables with real counts).
3. **Что в работе прямо сейчас** (active agents/waves).
4. **Блокеры / что нужно от пользователя** (explicit gates or inputs).
5. **Ближайший конкретный шаг** (1–3 actionable next steps).
