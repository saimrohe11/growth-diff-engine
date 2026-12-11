---
description: Re-scan post-fix site against baseline patch-plan.json and produce a Verification Delta Proof Report
---

# /growth-verify Workflow

1. Ensure baseline `patch-plan.json` is saved before fixes (`./baseline/patch-plan.json`).
2. Re-scan the updated staging/local/live site into `./post-fix/`:
   ```bash
   node bin/cli.mjs audit <updated-url> --out ./post-fix
   ```
3. Run the regression verifier (including optional `--xray` if comparing competitive shift):
   ```bash
   node bin/cli.mjs verify --before ./baseline/patch-plan.json --after ./post-fix/patch-plan.json --out ./verification-delta.md --fail-on-regression
   ```
4. Confirm `PASS (Zero regressions)` and present resolved P0/P1 items and per-pillar score deltas from `verification-delta.md`.
