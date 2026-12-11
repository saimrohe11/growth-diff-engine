# Playbook 03: Cross-Repo CRO Rewrite Orchestration & Originality Guard

> **Source Modules:** `src/auditors/copy-quality-auditor.mjs`, `src/generators/cro-rewrite-brief-generator.mjs`, `src/auditors/originality-guard.mjs`

Audit numbers alone don't lift conversion—sharper words do. This playbook governs how weak page sections detected by `growth-diff-engine` flow cleanly into **`saimrohe11/cro-content-writer`** and pass deterministic verification before shipping.

---

## 1. The 3-Repo Handoff Loop

```text
competitor-xray (xray-report.json)  ──┐
                                      ├──> growth-diff-engine (diff)
Own Site + Local Code (--local)     ──┘        │
                                               ├──> cro-rewrite-briefs.json
                                               v
                                  saimrohe11/cro-content-writer
                                  (JTBD + Schwartz + Wireframe Copy)
                                               │
                     ┌─────────────────────────┴─────────────────────────┐
                     v                                                   v
         cro-lint.mjs (>= 80/100)                         originality-guard.mjs (< 5% 5-gram)
```

---

## 2. Section-by-Section Rewrite Specs

`cro-rewrite-brief-generator.mjs` produces five targeted briefs inside `generated-fixes/cro-rewrite-briefs.json` and Section 5 of `final-changes-report.md`:

| Section | Diagnostic Trigger | Target Standard When Rewriting |
| --- | --- | --- |
| **1. Hero (Above the Fold)** | Missing/long H1 (`>14` words), AI-slop hits, `you:we < 1.5` | `<= 12`-word outcome H1 + 1-sentence mechanism subhead + zero clichés |
| **2. Primary CTA & Microcopy** | Generic CTAs (`Submit`, `Learn More`), broken CTA link, 0 guarantees | Value verb + outcome + click-trigger (`"No credit card • Cancel in 1 click"`) |
| **3. Value Proposition** | Vague intensifiers (`fast`, `powerful`), passive verbs, FK `> 10.5` | 3 scannable Problem -> Mechanism -> Outcome blocks, `<= 16`-word avg sentence |
| **4. Social Proof & Trust** | `0` attributed quotes, `0` numeric claims, `0` compliance badges | Named customer quote + metric + `[INSERT: verified proof]` if data missing |
| **5. Pricing & Risk Reversal** | Opaque/demo-gated pricing or missing guarantee | Clear anchor tier + billing toggle + 30-day guarantee + FAQ objections |

---

## 3. Schwartz Market Sophistication Calibration

Match headline strategy to competitive density from `xray-report.json`:
- **Stage 1–2 (Low Rivalry):** Lead directly with the core functional benefit (`"Audit your funnel in 60 seconds"`).
- **Stage 3 (Crowded Feature Claims):** Lead with your **named mechanism** explaining *how* you remove rival friction (`"File:line conversion patches mapped straight to your React codebase"`).
- **Stage 4 (High Cliché / Skeptical Buyers):** Combine unique mechanism + hard operational numbers + explicit risk reversal (`"Cut signup drop-off by [INSERT: %] with a 2-field form and 30-day unconditional refund"`).

---

## 4. Using `--cro-writer-path` for Cross-Verification

When `saimrohe11/cro-content-writer` is cloned alongside `growth-diff-engine`, pass:

```bash
node bin/cli.mjs diff https://yourbrand.com \
  --xray ./xray-report.json \
  --cro-writer-path ../cro-content-writer \
  --out ./growth-output
```

The auditor imports `cro-content-writer/scripts/cro-lint.mjs` directly via `pathToFileURL`, logging `audits.copy.croWriterBridge.externalScore` alongside the built-in 7-metric scorer.

---

## 5. Mandatory Anti-Plagiarism & Anti-Hallucination Gates

Before pasting rewritten copy into production code:

1. **Zero Cliché Leakage:** Cross-check against both `BANNED_SLOP_ENTRIES` (105+ phrases) and `competitiveDiff.mustAvoidCliches` extracted from rivals.
2. **Originality Threshold (`originality-guard.mjs`):**
   - **5-Gram Overlap:** Must stay `<= 5.0%` against combined competitor prose.
   - **8-Gram Verbatim Spans:** Must equal `0` spans.
   - **Sentence Jaccard Similarity:** Flag any sentence `> 0.45`; reject `>= 0.70`.
3. **Proof Honesty:** Any unverified ROI stat, testimonial quote, customer count, or SLA MUST remain bracketed as `[INSERT: verified customer metric]` until the stakeholder provides real source proof.
