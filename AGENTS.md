# AGENTS.md — Universal Agent Instructions (Codex / Open Standards)

`growth-diff-engine` implements the **Agent Skills Open Standard** (`skills/growth-diff-engine/SKILL.md`) with zero external runtime dependencies on Node.js v18+.

## Quick Execution Map
- **Own-Site Audit:** `node bin/cli.mjs audit <url> --local <dir> --out ./growth-output`
- **Competitive Diff Fusion:** `node bin/cli.mjs diff <url> --xray <xray-report.json> --local <dir> --out ./growth-output`
- **Export Sprint Issues:** `node bin/cli.mjs issues ./growth-output/patch-plan.json --out ./growth-output/generated-fixes/github-issues.json`
- **Before/After Verify:** `node bin/cli.mjs verify --before ./baseline/patch-plan.json --after ./post-fix/patch-plan.json --fail-on-regression`
- **Validate & Test Repo:** `node scripts/validate-skill.mjs && node --test tests/*.test.mjs`

## Behavioral Constraints
1. Every finding must cite an observed `sourceUrl` and verbatim `evidenceSnippet` (plus `file:line` when `--local` is used).
2. Never fabricate customer proof or ROI promises—emit `[INSERT: verified proof]` slots and mark projections as Modeled Estimates with formulas.
3. Proposed counter-copy must pass `< 5%` 5-gram overlap and `0` 8-gram matches via `src/auditors/originality-guard.mjs`.
4. After modifying `skills/growth-diff-engine/`, sync `.agent/skills/growth-diff-engine/` with `node scripts/sync-adapters.mjs`.
