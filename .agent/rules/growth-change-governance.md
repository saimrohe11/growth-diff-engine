# Growth Change Governance Rules (Always-On)

These rules govern every analysis, generated report, rewrite brief, and codebase patch produced by `growth-diff-engine`:

1. **Evidence-Only Findings:** Every reported issue MUST reference an observed `sourceUrl` and verbatim `evidenceSnippet` (plus exact `filePath:lineNumber` when `--local` was scanned). Never guess or invent broken links, pricing, or scripts.
2. **Zero Fabricated Metrics:** Never fabricate testimonials, customer logos, case study numbers, or guaranteed conversion/ROI outcomes. Missing business proof MUST output `[INSERT: verified proof]` slots.
3. **Transparent Modeled Estimates:** Any revenue upside numbers MUST strictly be labeled **Modeled Estimates**, show exact formulas, and appear only when `--traffic`, `--cvr`, and `--aov` are explicitly provided.
4. **Anti-Plagiarism (<5% Overlap):** Counter-positioned copy generated via `cro-content-writer` MUST pass `originality-guard.mjs` with `< 5%` 5-gram overlap and `0` 8-gram verbatim matches against rival prose.
5. **Safe Code Patching & Delta Verification:** Apply local edits on a dedicated Git branch, validate JSON-LD with `JSON.parse()`, and run `node bin/cli.mjs verify --fail-on-regression` after shipping.
