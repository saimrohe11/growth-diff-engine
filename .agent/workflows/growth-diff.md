---
description: Fuse own-site audit with competitor-xray reports and CRO standards into a Final Changes Report + HTML dashboard
---

# /growth-diff Workflow

1. Gather own-site URL, 1–5 `competitor-xray` JSON files (`xray-report.json` / `battlecard.json` / `cro-handoff.json`), optional `--local <dir>`, optional `--cro-writer-path <dir>`, and optional `--traffic --cvr --aov`.
2. Run the cross-repo diff engine:
   ```bash
   node bin/cli.mjs diff <url> --xray <xray-report.json> --local <dir> --out ./growth-output
   ```
3. Read `skills/growth-diff-engine/references/02-competitive-gap-synthesis.md` and `04-pxl-priority-and-roi-math.md`.
4. Deliver the 12-Dimension Win/Tie/Lose Matrix, Market White-Space, P0–P3 Final Changes Report (`.md` + `.html`), `cro-content-writer` rewrite briefs, and 30-day PXL A/B roadmap.
