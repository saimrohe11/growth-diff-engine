<div align="center">

<img src="assets/banner.svg" alt="Growth Diff Engine — Own-Site Audit, Competitive Diff, and Auto-Patch" width="100%" />

<br /><br />

[![License: MIT](https://img.shields.io/badge/License-MIT-18181B?style=flat-square&labelColor=09090B&color=DC2626)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0_Runtime-18181B?style=flat-square&labelColor=09090B&color=27272A)](package.json)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B_ESM-18181B?style=flat-square&labelColor=09090B&color=27272A)](package.json)
[![Suite Pillar 3/3](https://img.shields.io/badge/Growth_Suite-Pillar_3_of_3-18181B?style=flat-square&labelColor=09090B&color=DC2626)](https://github.com/saimrohe11/competitor-xray)
[![Co-Works With cro-content-writer](https://img.shields.io/badge/Copy_Engine-cro--content--writer-18181B?style=flat-square&labelColor=09090B&color=27272A)](https://github.com/saimrohe11/cro-content-writer)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Support-DC2626?style=flat-square&logo=buy-me-a-coffee&logoColor=white)](https://buymeacoffee.com/saimrohe11)

<br />

**Audit your own website and local source code across 6 pillars, fuse [`competitor-xray`](https://github.com/saimrohe11/competitor-xray) dossiers and [`cro-content-writer`](https://github.com/saimrohe11/cro-content-writer) standards into a P0–P3 Final Changes Report + interactive dark-mode HTML dashboard, generate ready-to-deploy technical fixes, and prove Before/After gains with zero regressions — on pure Node.js v18+ with zero `npm install` dependencies.**

</div>

---

## Complete 3-Repo AI Growth Engineering Suite

**`growth-diff-engine`** is the third and final pillar uniting competitive intelligence (`competitor-xray`) and high-converting copy execution (`cro-content-writer`) with an objective **own-site audit, codebase `file:line` mapper, and post-ship verification loop**:

```mermaid
flowchart LR
    X["saimrohe11/competitor-xray (xray-report.json / battlecard.json)"] --> F["growth-diff-engine (audit / diff)"]
    O["Own Live Website URL + Broken Link Probe"] --> F
    R["Local Codebase (--local TSX / HTML / Astro / Vue)"] --> F
    C["saimrohe11/cro-content-writer (7-Metric Anti-Slop Standard)"] --> F

    F --> D["Final Changes Report (.md + Interactive Dark-Mode .html + patch-plan.json)"]
    F --> P["Ready-to-Deploy Fixes (llms.txt, JSON-LD, Meta HTML, A/B Roadmap, GitHub Issues)"]
    F --> W["Section CRO Rewrite Briefs (< 5% 5-gram overlap via originality-guard)"]

    P --> SHIP["Deploy on Feature Branch (file:line patches)"]
    W --> SHIP
    SHIP --> V["growth-diff-engine verify (--before vs --after --fail-on-regression)"]
    V --> PROOF["Verified Delta Proof Report (+66 pts, 0 Regressions)"]
```

---

## Real Verified Before vs. After Proof (Offline Mock Suite)

Running `node bin/cli.mjs diff` on our deliberately flawed SaaS fixture (`tests/fixtures/mock-own-site-before/`, paired with `mock-local-repo/` and `mock-competitor-xray.json`, assuming `12,000` visits, `1.6%` CVR, `$110` AOV) and verifying after applying fixes (`mock-own-site-after/`):

| Pillar | Before (`F`) | After (`S`) | Verified Delta | What Changed |
| --- | ---: | ---: | ---: | --- |
| **Conversion Funnel & Friction** | `6.5 / 25` | **`23.5 / 25`** | **`+17.0`** | Fixed 404 `/start-trial` CTA, cut 7-field phone form to 2 fields, added pricing + 30-day guarantee |
| **Copy Quality & Anti-Slop** | `9.8 / 25` | **`23.8 / 25`** | **`+14.0`** | Stripped 26 AI-slop clichés, flipped `you:we` ratio, anchored claims with concrete numbers |
| **Technical SEO & GEO** | `3.4 / 15` | **`15.0 / 15`** | **`+11.6`** | Deployed `/llms.txt`, `/sitemap.xml`, 4-entity JSON-LD `@graph`, canonical, OG/Twitter, 100% `alt` |
| **Performance, Mobile & Security** | `4.5 / 10` | **`10.0 / 10`** | **`+5.5`** | Added viewport meta, deferred `<head>` JS, set img `width`/`height` + `loading="lazy"`, hardened 4 headers |
| **Accessibility & Attribution** | `0.8 / 10` | **`10.0 / 10`** | **`+9.2`** | Added `<html lang="en">`, paired `<label for>` on all inputs, injected GA4 + Meta Pixel + Statsig + UTM inputs |
| **Competitive Positioning Delta** | `2.8 / 15` | **`11.9 / 15`** | **`+9.1`** | Flipped `0 WIN / 1 TIE / 11 LOSE` -> **`7 WIN / 4 TIE / 1 LOSE`** against `rivalpulse.example` |
| **Composite Growth Score** | **`28 / 100`** | **`94 / 100`** | **`+66 pts`** | **26/27 baseline issues resolved · 0 regressions** ([Inspect Delta Report](examples/sample-verification-delta.md)) |

> *Modeled Revenue Impact (Modeled Estimates for `12,000` visits × `1.6%` CVR × `$110` AOV):* Conservative (`+8%` rel. CVR) **`+$1,690/mo`**, Expected (`+18%` rel. CVR) **`+$3,802/mo`** (`+$45,619/yr`), Aggressive (`+30%` rel. CVR) **`+$6,336/mo`**. See [Sample Final Changes Report](examples/sample-final-changes-report.md).

---

## Quick Setup & Multi-Agent Installation

Requires **Node.js v18+** only (`dependencies`: none, zero `npm install` needed).

### Windows (PowerShell)

```powershell
git clone https://github.com/saimrohe11/growth-diff-engine.git
cd growth-diff-engine

# Validate skill budgets, schemas, examples & run full offline test suite
node scripts/validate-skill.mjs; if ($LASTEXITCODE -eq 0) { node --test tests/*.test.mjs }

# Install into your workspace or global AI coding agents
node bin/cli.mjs install --target all --scope project
```

### macOS & Linux

```bash
git clone https://github.com/saimrohe11/growth-diff-engine.git
cd growth-diff-engine

node scripts/validate-skill.mjs && node --test tests/*.test.mjs

# Install into project or global agent directories
./install.sh --target all --scope global
```

### Supported AI Coding Agents

| Platform | Integration Assets |
| --- | --- |
| **Claude Code** | Native `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` + `CLAUDE.md` + `.claude/skills/growth-diff-engine/` |
| **Google Antigravity** | Synced `.agent/skills/growth-diff-engine/`, always-on `.agent/rules/growth-change-governance.md`, slash commands `/growth-audit`, `/growth-diff`, `/growth-patch`, `/growth-verify` |
| **Cursor / Windsurf** | Always-on `.cursor/rules/growth-diff-engine.mdc` enforcing evidence-backed edits, `[INSERT: verified proof]` slots & `< 5%` overlap |
| **OpenAI Codex** | `AGENTS.md` + canonical Agent Skills Open Standard `skills/growth-diff-engine/SKILL.md` |

---

## CLI Reference

```bash
# 1. Standalone 6-pillar own-site audit + local codebase file:line index
node bin/cli.mjs audit https://yourbrand.com --local ./web-app --out ./growth-output

# 2. Full competitive diff fusing own site + competitor-xray + cro-content-writer + modeled ROI
node bin/cli.mjs diff https://yourbrand.com \
  --xray ../competitor-xray/xray-output/xray-report.json \
  --local ./web-app \
  --cro-writer-path ../cro-content-writer \
  --traffic 15000 --cvr 1.8 --aov 95 \
  --out ./growth-output

# 3. Export sprint-ready GitHub issue tickets from saved patch-plan.json
node bin/cli.mjs issues ./growth-output/patch-plan.json --out ./growth-output/generated-fixes/github-issues.json

# 4. Verify Before vs. After score gains & fail CI on any regression
node bin/cli.mjs verify \
  --before ./baseline/patch-plan.json \
  --after ./post-fix/patch-plan.json \
  --xray ../competitor-xray/xray-output/xray-report.json \
  --out ./verification-delta.md \
  --fail-on-regression

# 5. Validate frontmatter, 380-line budget, eval schemas, sanitized examples & adapter parity
node bin/cli.mjs validate
```

---

## Sample Generated Artifacts & Evaluation Suite

Every sample artifact below was produced by executing the real engine against our offline mock fixtures:
- **[Sample Final Changes Report (Markdown)](examples/sample-final-changes-report.md)**
- **[Interactive Dark-Mode Dashboard (HTML)](examples/sample-final-changes-report.html)** — Obsidian & Crimson UI with SVG radial gauge, 12-dimension chart, P0–P3 filters, and copyable patches
- **[Sample Verification Delta Proof](examples/sample-verification-delta.md)** — `28/100 (F)` -> `94/100 (S)` (`+66 pts`)
- **Ready-to-Deploy Generated Patches:** [`llms.txt`](examples/generated-fixes/llms.txt) · [`schema-patch.jsonld`](examples/generated-fixes/schema-patch.jsonld) · [`meta-tags-patch.html`](examples/generated-fixes/meta-tags-patch.html) · [`ab-test-roadmap.md`](examples/generated-fixes/ab-test-roadmap.md) · [`github-issues.json`](examples/generated-fixes/github-issues.json)
- **Evaluation Suite:** [0–100 Grading Rubric (8 Dimensions)](evals/rubric.json) · [8 End-to-End Benchmark Cases](evals/benchmark-cases.json) · [Architecture Overview](ARCHITECTURE.md)

---

## Troubleshooting

- **Local files not showing `file:line` references?** Pass `--local ./path/to/src` pointing to the directory containing `.html`, `.jsx`, `.tsx`, `.vue`, `.astro`, `.svelte`, or `.md`/`.mdx` templates (`node_modules`, `.git`, `.next`, `dist`, `build` are skipped automatically).
- **Competitor mode says `standalone`?** Supply one or more `--xray <path/to/xray-report.json>` paths (supports single dossiers, `battlecard.json`, and `cro-handoff.json`). In `standalone` mode, the 15 competitive points redistribute proportionally to Conversion (`32.5`) and Copy (`32.5`).
- **Sparse JavaScript SPA detected?** Ensure SSR/static pre-rendering or serve full HTML metadata in `<head>` so search bots and LLMs parse your H1, pricing, and JSON-LD without requiring headless hydration.

---

## Support This Open-Source Suite

If **`growth-diff-engine`** (alongside `competitor-xray` and `cro-content-writer`) helps your team ship faster conversion upgrades, consider supporting ongoing open-source tooling:

<a href="https://buymeacoffee.com/saimrohe20w">
  <img src="https://img.shields.io/badge/Buy_Me_a_Coffee-Support_Open_Source-DC2626?style=for-the-badge&logo=buy-me-a-coffee&logoColor=white" alt="Buy Me a Coffee" />
</a>

---

<div align="center">
Built under the <a href="LICENSE">MIT License</a> by <a href="https://github.com/saimrohe11">saimrohe11</a> · Pillar 3 of the 3-Repo AI Growth Suite (<a href="https://github.com/saimrohe11/cro-content-writer">cro-content-writer</a> + <a href="https://github.com/saimrohe11/competitor-xray">competitor-xray</a> + <strong>growth-diff-engine</strong>)
</div>
