# CLAUDE.md — Growth Diff Engine Repository Guide

This repository provides a **zero-dependency Node.js v18+ own-site 6-pillar auditor, `competitor-xray` competitive diff fusion engine, auto-patch generator, interactive dark-mode HTML dashboard, PXL A/B roadmap builder, and Before/After regression verifier**.

## Core Architecture
- `skills/growth-diff-engine/`: Canonical Agent Skill (`SKILL.md` < 380 lines + 7 `references/` playbooks + 3 `templates/`).
- `src/scanner/`: Defensive pure-JS HTML parser, polite live-site crawler, broken CTA link verifier, and local codebase `file:line` mapper.
- `src/auditors/`: 6-pillar weighted diagnostic engine (Conversion 25, Copy 25 aligned with `cro-content-writer`, SEO/GEO 15, Perf/Mobile 10, A11y/Tracking 10) + n-gram originality guard.
- `src/fusion/`: `competitor-xray` JSON ingestor, 12-dimension Win/Tie/Lose competitive diff engine (15 pts), Hybrid CXL PXL + ROI modeler, and master `patch-plan.json` synthesizer.
- `src/generators/`: Ready-to-deploy `llms.txt`, JSON-LD `@graph`, meta tags HTML patch, `cro-content-writer` rewrite briefs, 30-day PXL A/B test roadmap, and sprint-ready `github-issues.json`.
- `src/reporters/`: Markdown Final Changes Report, self-contained interactive dark-mode HTML dashboard, Before/After Verification Delta Reporter, and terminal printer.

## Mandatory Commands After Editing
```bash
node scripts/sync-adapters.mjs
node scripts/validate-skill.mjs
node --test tests/*.test.mjs
```

## Non-Negotiables
- Zero external runtime dependencies in `src/`, `scripts/`, `bin/`, or `tests/`.
- Never fabricate metrics or testimonials; output `[INSERT: verified proof]` slots and label financial projections as Modeled Estimates.
- Verify `< 5%` 5-gram overlap against competitor copy on all counter-positioned copy proposals.
