# Changelog

## [1.0.0] — 2026-12-11

### Added
- **Own-Site Dual Scanner (`src/scanner/`):** Pure-JS defensive HTML parser with 1-based line metadata, polite multi-page own-site crawler (`robots.txt`, `sitemap.xml`, `llms.txt`, TTFB, CSR/SPA detection), HTTP `HEAD`/`GET` broken CTA link verifier, and recursive local codebase `file:line` indexer (`.html`, `.jsx`, `.tsx`, `.vue`, `.astro`, `.md`, `.mdx`).
- **6-Pillar Forensic Auditors (`src/auditors/`):** Weighted 100-point audit covering Conversion Funnel (`25`), Copy Quality (`25`, aligned 1:1 with `saimrohe11/cro-content-writer` + optional `--cro-writer-path` bridge), SEO & GEO (`15`), Performance/Mobile/Security (`10`), Accessibility & MarTech/UTM Attribution (`10`), and deterministic `< 5%` 5-gram originality guard.
- **Cross-Repo Fusion & Generators (`src/fusion/`, `src/generators/`):** Ingests `competitor-xray` JSON (`xray-report.json`, `battlecard.json`, `cro-handoff.json`), computes 12-dimension Win/Tie/Lose Matrix + Market White-Space, ranks P0–P3 via Hybrid CXL PXL + transparent Modeled Revenue estimates, and auto-generates `llms.txt`, `schema-patch.jsonld`, `meta-tags-patch.html`, `ab-test-roadmap.md`, `cro-rewrite-briefs.json`, and `github-issues.json`.
- **Executive Reporters & Regression Verifier (`src/reporters/`):** Self-contained obsidian & crimson interactive HTML dashboard with inline SVG charts + copy-to-clipboard patch previewer, Markdown Final Changes Report, and Before/After Verification Delta Reporter (`--fail-on-regression`).
- **Multi-Agent Support & Offline CI:** Canonical Agent Skill (`skills/growth-diff-engine/`) + Claude Code plugin, Google Antigravity rules & workflows (`/growth-audit`, `/growth-diff`, `/growth-patch`, `/growth-verify`), Cursor MDC rule, Codex `AGENTS.md`, 8-scenario eval suite, and offline `node:test` CI across Node 20 & 22.
