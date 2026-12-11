---
name: growth-diff-engine
description: Audits a brand's own live website and optional local source code repository across 6 pillars, fuses competitor-xray dossiers and cro-content-writer copy standards, generates a prioritized Final Changes Report (Markdown + interactive dark-mode HTML dashboard + JSON patch plan), auto-generates ready-to-deploy technical fixes and PXL A/B test roadmaps, and proves post-ship score gains via Before/After regression verification.
license: MIT
compatibility: Node.js v18+ (zero external runtime dependencies), Claude Code, Google Antigravity, Cursor, Windsurf, OpenAI Codex
metadata:
  version: 1.0.0
  author: saimrohe11
  suite: saimrohe11/cro-content-writer + saimrohe11/competitor-xray + saimrohe11/growth-diff-engine
---

# Growth Diff Engine — 6-Phase Own-Site Audit, Competitive Fusion & Verification Protocol

Diagnose your own website and codebase with forensic precision, synthesize `competitor-xray` blind spots and `cro-content-writer` anti-slop standards into a ranked **Final Changes Report**, ship ready-to-deploy patches safely, and verify measurable Before/After score improvements.

## Non-Negotiable Ground Rules

1. **Evidence Over Guesswork:** Every recommended change MUST cite an observed `sourceUrl` and verbatim `evidenceSnippet` (plus local `file:line` when `--local` is supplied). Never guess missing page metrics.
2. **Proof & Modeling Integrity:** Never fabricate testimonials, customer metrics, review ratings, or guaranteed ROI claims. Missing business proof MUST output explicit `[INSERT: verified proof]` slots. All financial upside figures MUST be labeled **Modeled Estimates** with visible formulas.
3. **Counter-Position, Never Clone:** Proposed counter-copy must preserve `< 5%` 5-gram overlap and `0` verbatim 8-gram matches against scraped competitor copy (`src/auditors/originality-guard.mjs`).
4. **Progressive Disclosure:** Keep context lean. Read **only 1–3 matching playbooks** from `references/` based on the highest-priority failing pillars.

---

## Phase 1: Scope Lock

Before running the CLI, confirm or infer four inputs from the user request:

1. **Own Live URL:** Target entry URL (e.g., `https://yourbrand.com`).
2. **Local Codebase Path (Optional):** Pass `--local ./path/to/web-app` to index exact `file:line` targets across `.html`, `.jsx`, `.tsx`, `.vue`, `.astro`, `.md`, and `.mdx` files.
3. **Competitor X-Ray Dossiers (Optional):** Pass one or more `--xray ./xray-report.json` (or `battlecard.json` / `cro-handoff.json`) files from `saimrohe11/competitor-xray`. Without `--xray`, the engine runs in `standalone` mode and redistributes the 15 competitive points proportionally across Conversion and Copy.
4. **Business KPIs for ROI Modeling (Optional):** `--traffic <monthly_sessions> --cvr <baseline_pct> --aov <usd_value>` plus `--audience b2c|b2b|technical`.

---

## Phase 2: Automated Forensic Execution

Run the zero-dependency Node.js v18+ CLI from repository root:

```bash
# 1. Own-site standalone audit + local file:line mapping
node bin/cli.mjs audit https://yourbrand.com --local ./web-app --out ./growth-output

# 2. Full competitive diff fusing own site + competitor-xray + ROI modeling
node bin/cli.mjs diff https://yourbrand.com \
  --xray ./competitor-xray.json \
  --local ./web-app \
  --traffic 15000 --cvr 1.8 --aov 95 \
  --out ./growth-output

# 3. Export sprint-ready GitHub issues from a saved patch-plan.json
node bin/cli.mjs issues ./growth-output/patch-plan.json --out ./growth-output/generated-fixes/github-issues.json

# 4. Verify Before vs. After score gains post-ship
node bin/cli.mjs verify \
  --before ./baseline/patch-plan.json \
  --after ./post-fix/patch-plan.json \
  --out ./verification-delta.md \
  --fail-on-regression
```

Inspect `growth-output/patch-plan.json`, `growth-output/final-changes-report.md`, `growth-output/final-changes-report.html`, and `growth-output/generated-fixes/*` before writing recommendations or patching code.

---

## Phase 3: Progressive Playbook Routing Table

Load **only** the 1–3 playbooks matching the failing pillars or immediate task:

| Detected Failing Pillar / Task | Load Playbook | Output Template |
| --- | --- | --- |
| Weak Conversion, Copy, SEO/GEO, Perf, or A11y baseline scores | [01-six-pillar-site-audit.md](references/01-six-pillar-site-audit.md) | [final-changes-report.md](templates/final-changes-report.md) |
| Rival beats you on 12-dimension Win/Tie/Lose matrix or MarTech stack | [02-competitive-gap-synthesis.md](references/02-competitive-gap-synthesis.md) | [final-changes-report.md](templates/final-changes-report.md) |
| Rewriting Hero, CTA, Value Prop, or Pricing via `cro-content-writer` | [03-cro-rewrite-orchestration.md](references/03-cro-rewrite-orchestration.md) | [change-ticket.md](templates/change-ticket.md) |
| Ranking P0–P3 fixes via PXL/ICE & defending Modeled ROI math | [04-pxl-priority-and-roi-math.md](references/04-pxl-priority-and-roi-math.md) | [final-changes-report.md](templates/final-changes-report.md) |
| Fixing `llms.txt`, JSON-LD `@graph`, meta tags, canonicals, or TTFB/CLS | [05-technical-seo-geo-patching.md](references/05-technical-seo-geo-patching.md) | [change-ticket.md](templates/change-ticket.md) |
| Closing GA4/GTM/pixel/UTM attribution gaps & WCAG 2.1 AA blockers | [06-tracking-and-a11y-fixes.md](references/06-tracking-and-a11y-fixes.md) | [change-ticket.md](templates/change-ticket.md) |
| Applying surgical code edits on a safe Git branch + verifying delta | [07-safe-patching-and-verify.md](references/07-safe-patching-and-verify.md) | [verification-delta-report.md](templates/verification-delta-report.md) |

---

## Phase 4: Cross-Repo Copy Synthesis & Originality Gate

When fixing weak copy (`copy.score < 18/25` or `ai-slop-cliches` flagged):

1. Inspect `generated-fixes/cro-rewrite-briefs.json` and Section 5 of `final-changes-report.md`.
2. Route each weak section (`Hero`, `Primary CTA`, `Value Prop`, `Social Proof`, `Pricing`) into `saimrohe11/cro-content-writer` using the exact generated prompt, preserving `[INSERT: verified proof]` slots.
3. Verify the rewritten copy scores `>= 80/100` in `cro-lint.mjs` (or pass `--cro-writer-path <dir>`) and stays `< 5%` 5-gram overlap / `0` 8-gram matches against all `xray-report.json` competitors via `originality-guard.mjs`.

---

## Phase 5: Surgical Patching & Final Changes Delivery

1. Present the executive deliverables first:
   - [final-changes-report.md](templates/final-changes-report.md) (Markdown summary + backlog)
   - `final-changes-report.html` (self-contained dark-mode interactive dashboard)
   - `generated-fixes/` (`llms.txt`, `schema-patch.jsonld`, `meta-tags-patch.html`, `ab-test-roadmap.md`, `github-issues.json`)
2. When the user approves code modifications on a `--local` repository:
   - Create a dedicated feature branch (e.g., `git checkout -b growth/pxl-p0-fixes`).
   - Patch **P0** and **P1** items first using exact `filePath:lineNumber` coordinates from `patch-plan.json`.
   - Validate JSON-LD with `JSON.parse()` and confirm zero broken CTA links remain.

---

## Phase 6: Post-Ship Verification Loop

Never claim a fix worked without running an objective delta scan:

1. Re-run `node bin/cli.mjs audit <url>` (or `diff <url> --xray ...`) against staging or updated production into `./post-fix/`.
2. Run `node bin/cli.mjs verify --before ./baseline/patch-plan.json --after ./post-fix/patch-plan.json --out ./verification-delta.md --fail-on-regression`.
3. Confirm:
   - Overall Growth Score improved with **0 newly introduced regressions**.
   - Every P0 revenue blocker (404 CTAs, missing viewport, unlabeled required fields) is listed under **Resolved Issues**.
   - Share the verified Before -> After score delta using [verification-delta-report.md](templates/verification-delta-report.md).
