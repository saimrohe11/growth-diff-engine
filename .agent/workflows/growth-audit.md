---
description: Run a deep 6-pillar own-site audit across live URL and optional local source code repository
---

# /growth-audit Workflow

1. Confirm target live URL and optional `--local <repo-path>` plus `--audience b2c|b2b|technical` and optional `--traffic --cvr --aov`.
2. Execute the zero-dependency own-site audit:
   ```bash
   node bin/cli.mjs audit <url> --local <dir> --out ./growth-output
   ```
3. Inspect `growth-output/patch-plan.json`, `growth-output/final-changes-report.md`, and `growth-output/final-changes-report.html`.
4. Load `skills/growth-diff-engine/references/01-six-pillar-site-audit.md` and present P0/P1 findings with exact `file:line` targets and generated patches (`generated-fixes/*`).
