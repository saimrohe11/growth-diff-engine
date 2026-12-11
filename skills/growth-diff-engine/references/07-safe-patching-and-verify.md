# Playbook 07: Safe Local Repo Patching & Before/After Delta Verification

> **Source Modules:** `src/scanner/local-repo-scanner.mjs`, `src/reporters/verification-delta-reporter.mjs`, `bin/cli.mjs`

Never ship blind edits directly onto `main`. Use `growth-diff-engine`'s exact `file:line` index and Delta Verifier to ship surgical fixes safely and prove measurable lift with zero regressions.

---

## 1. Local Codebase `file:line` Mapping (`--local`)

Passing `--local ./path/to/web-app` indexes `.html`, `.htm`, `.jsx`, `.tsx`, `.vue`, `.astro`, `.md`, `.mdx`, and `.svelte` files (skipping `node_modules`, `.git`, `dist`, `.next`, `build`, `coverage`) across 8 element types:
- `h1` (`<h1>` and Markdown `#`)
- `title` (`<title>` and TSX/Astro metadata `title:`)
- `meta_description` (`<meta name="description">` and metadata `description:`)
- `cta_button` (`<button>`, `<Button>`, and CTA `<a>`/`<Link>` elements)
- `form` (`<form>`)
- `pricing` (`pricing` sections/tiers)
- `head` / `html` / `img` (missing `alt`, `width`, `height`)

Every finding inside `patch-plan.json` carries `localRefs: [{ elementType, textSnippet, filePath, lineNumber }]` so engineers jump straight to the exact component line.

---

## 2. Surgical Patching Protocol (5 Safety Steps)

1. **Snapshot Baseline First:** Save `./baseline/patch-plan.json` before editing any source file.
2. **Isolate on a Feature Branch:**
   ```bash
   git checkout -b growth/pxl-p0-p1-fixes
   ```
3. **Apply Changes in Priority Order (`P0` -> `P1` -> `P2`):**
   - **P0 First:** Fix broken CTA `href` destinations, add `<meta name="viewport">`, cut excessive form fields, and replace missing/broken hero H1 + generic CTAs.
   - **P1 Second:** Apply `generated-fixes/llms.txt`, `schema-patch.jsonld`, `meta-tags-patch.html`, `<label for="...">` associations, hidden UTM inputs, and `cro-content-writer` copy upgrades.
   - **P2 Third:** Defer blocking `<head>` scripts, add `width`/`height` + `loading="lazy"` on below-fold images, and configure security headers.
4. **Validate Syntax & Local Tests:**
   - Parse every edited JSON-LD block via `JSON.parse()`.
   - Run the target project's build/test suite (`npm run build` / `npm test`).
5. **Preserve Non-Overlapping Documentation:** Never overwrite unrelated comments or component logic outside the targeted `CHG-xx` ticket scope.

---

## 3. Running the Before/After Regression Verifier

After deploying fixes to staging, localhost preview, or production:

```bash
# Re-scan post-fix target site
node bin/cli.mjs audit http://localhost:3000 --out ./post-fix

# Compare baseline vs post-fix (+ optional --xray for competitive shift!)
node bin/cli.mjs verify \
  --before ./baseline/patch-plan.json \
  --after ./post-fix/patch-plan.json \
  --xray ./competitor-xray.json \
  --out ./verification-delta.md \
  --fail-on-regression
```

### Regression Gate Exit Rules (`--fail-on-regression`)
`verify` returns exit code **`1`** (blocking CI merge) if **any** of the following occur:
1. `overallDelta < 0` (overall score dropped)
2. `regressions.length > 0` (a new defect appeared that wasn't in baseline)
3. Any individual pillar regressed (`status === 'REGRESSED'`)

Only declare the growth sprint complete once `verification-delta.md` reports **`PASS (Zero regressions)`**, positive score delta across target pillars, and all baseline `P0` blockers listed under **Resolved Issues Proof List**.
