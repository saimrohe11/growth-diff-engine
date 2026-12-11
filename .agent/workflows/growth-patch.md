---
description: Safely apply generated technical & copy patches to a local codebase using exact file:line targets
---

# /growth-patch Workflow

1. Verify `growth-output/patch-plan.json` exists and review `localRefs` (`filePath:lineNumber`) alongside `generated-fixes/*`.
2. Read `skills/growth-diff-engine/references/07-safe-patching-and-verify.md`, `05-technical-seo-geo-patching.md`, and `06-tracking-and-a11y-fixes.md`.
3. Create a dedicated Git feature branch before modifying files:
   ```bash
   git checkout -b growth/pxl-p0-p1-fixes
   ```
4. Apply **P0** fixes first (broken CTA links, hero clarity, form friction, viewport meta), followed by **P1** (`llms.txt`, `schema-patch.jsonld`, `meta-tags-patch.html`, `<label>` fixes, UTM hidden inputs, and `cro-content-writer` rewrites verified `< 5%` overlap).
5. Validate `schema-patch.jsonld` with `JSON.parse()` and run the target project's build/test checks before running `/growth-verify`.
