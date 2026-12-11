# Architecture Overview

`growth-diff-engine` runs completely offline or against live URLs using pure **Node.js v18+ built-in ESM modules** (`node:fs`, `node:path`, `node:url`, `node:http`, `node:https`, `node:crypto`, `node:test`, `node:assert`, native `fetch`) with **zero external runtime dependencies**.

---

## 1. End-to-End Pipeline Data Flow

```text
  Own Live URL ──> live-site-scanner.mjs ──> broken-link-checker.mjs
  Local Code   ──> local-repo-scanner.mjs ──┐
                                              ├──> 5 Core Auditors (85 pts)
  X-Ray JSON   ──> xray-ingestor.mjs ─────────┼──> competitive-diff-engine.mjs (15 pts)
                                              v
                                 change-plan-synthesizer.mjs
                                 (PXL 0-100 + Modeled ROI + file:line map)
                                              │
          ┌───────────────────┬───────────────┼───────────────┬──────────────────┐
          v                   v               v               v                  v
  technical-patch     cro-rewrite-brief  ab-roadmap     github-issues     HTML & Markdown
  (llms/JSON-LD/meta) (cro-writer deck)  (30-day PXL)   (sprint JSON)     Final Reports
                                                                                 │
                                                                                 v
                                                                 verification-delta-reporter.mjs
                                                                 (Before vs. After Regression Gate)
```

---

## 2. Module Responsibilities

| Directory | Responsibility |
| --- | --- |
| `src/scanner/` | Defensive HTML parsing with 1-based line numbers, polite multi-page own-site crawler, CTA link health verifier, and recursive `.html`/`.jsx`/`.tsx`/`.vue`/`.astro`/`.md` local `file:line` indexer. |
| `src/auditors/` | Deterministic 6-pillar scoring across Conversion Funnel (`25`), Copy Quality (`25`, aligned 1:1 with `cro-content-writer/scripts/cro-lint.mjs`), SEO/GEO (`15`), Perf/Mobile (`10`), A11y/Tracking (`10`), plus `< 5%` 5-gram originality guard. |
| `src/fusion/` | Normalizes `xray-report.json` / `battlecard.json` / `cro-handoff.json`, builds the 12-dimension Win/Tie/Lose Matrix (`15` pts, or redistributes proportionally in standalone mode), scores P0–P3 via Hybrid CXL PXL, models conservative/expected/aggressive revenue upside, and emits unified `patch-plan.json`. |
| `src/generators/` | Generates `llms.txt`, valid `@graph` `schema-patch.jsonld`, `meta-tags-patch.html`, section-level `cro-content-writer` rewrite briefs, 30-day `ab-test-roadmap.md`, and sprint-ready `github-issues.json`. |
| `src/reporters/` | Renders Markdown Final Changes Report, XSS-safe self-contained obsidian & crimson interactive HTML dashboard (pure inline SVG charts + vanilla JS filtering), Before/After Verification Delta Report, and terminal scorecard. |
| `skills/growth-diff-engine/` | Canonical Agent Skills Open Standard bundle (`SKILL.md` < 380 lines + 7 `references/` playbooks + 3 `templates/`) synced byte-for-byte into `.agent/skills/growth-diff-engine/`. |
