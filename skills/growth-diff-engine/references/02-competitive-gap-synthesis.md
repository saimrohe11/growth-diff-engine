# Playbook 02: Competitive Gap Synthesis & Asymmetric Counter-Moves

> **Source Modules:** `src/fusion/xray-ingestor.mjs`, `src/fusion/competitive-diff-engine.mjs`

Competitive intelligence only matters when translated into changes on **your** pages that steal buyer preference without copying competitor prose. `growth-diff-engine` ingests 1–5 `competitor-xray` outputs (`xray-report.json`, `battlecard.json`, or `cro-handoff.json`) and computes a deterministic **12-Dimension Win / Tie / Lose Matrix** worth **15 points** of your total Growth Readiness Score.

---

## 1. Supported `competitor-xray` Input Formats

`ingestXrayReports()` normalizes all three official `saimrohe11/competitor-xray` JSON artifacts:

1. **`xray-report.json` (Single Rival Dossier):** Full 8-layer telemetry including `scores`, `positioning`, `copyIntelligence`, `conversionIntelligence`, `pricingIntelligence`, `socialProofIntelligence`, `martechIntelligence`, `seoGeoIntelligence`, and `exploitableWeaknesses`.
2. **`battlecard.json` (2–5 Rival Comparison):** Automatically unpacks `.competitors[]`, `.martechOverlap[]`, and `.industryCliches[]`.
3. **`cro-handoff.json` (Bridge Payload):** Maps `.competitorClaims[]` and `.mustAvoidCliches[]` when raw crawl JSON is unavailable.

---

## 2. The 12-Dimension Win / Tie / Lose Matrix

| # | Dimension | Your Site Metric | WIN Condition vs. Rival | Strategic Counter-Move on LOSE |
| ---: | --- | --- | --- | --- |
| 1 | **Hero Clarity & Specificity** | H1 length, subhead, primary CTA | Clarity index `>= +10` pts | Cut H1 to `<= 12` words naming buyer pain + mechanism |
| 2 | **Copy Quality (Anti-Slop)** | `croLintScore` (0–100) | Own copy `>= +5` pts | Strip all AI clichés; raise `concreteSignals` |
| 3 | **Customer-Centricity** | `you:we` pronoun ratio | Ratio `>= +0.25` higher | Flip vendor-centric openers into buyer outcomes |
| 4 | **CTA Clarity & Link Health** | Low-friction % & 0 dead links | `0` broken CTAs & `>= +10%` | Fix 404/5xx routes; replace `Submit` / `Learn More` |
| 5 | **Form Friction Index** | Max form friction (0–100) | Friction `<= -8` pts lower | Remove upfront phone/company fields (`<= 2` inputs) |
| 6 | **Pricing Transparency** | Numeric tiers vs. demo-gate | Transparent tiers vs. gated | Publish anchor tiers + annual savings toggle |
| 7 | **Risk Reversal & Guarantees** | Guarantees + trial cues | Strictly more risk reversal | Deploy 30-day money-back guarantee & SLA near CTAs |
| 8 | **Social Proof & Trust** | Logos, quotes, metrics, certs | Proof index `>= +2` pts | Add `[INSERT: verified customer proof]` + SOC 2 badge |
| 9 | **Paid Ad & Retargeting** | Active pixel count | Strictly more ad pixels | Deploy consent-gated ad tags on pricing/checkout URLs |
| 10 | **Analytics & Experimentation** | Analytics + 2x A/B tools | Higher maturity index | Install GA4/PostHog + UTM capture + A/B testing SDK |
| 11 | **Technical SEO & JSON-LD** | Entity depth + canonical + OG | Strictly deeper schema stack | Ship `@graph` (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`) |
| 12 | **GEO (`/llms.txt`) & TTFB** | `/llms.txt` + `<500ms` TTFB | Composite `>= +15` pts | Serve `/llms.txt` + edge HTML cache headers |

### Scoring Math (15 Points Max)
```text
Competitive Delta Score = round_1dp( ((Wins * 1.0 + Ties * 0.60 + Loses * 0.15) / 12) * 15 )
```
- **12 WINs** = `15.0 / 15` pts
- **6 WINs, 4 TIEs, 2 LOSEs** = `((6 + 2.4 + 0.3) / 12) * 15` = `10.9 / 15` pts

---

## 3. Extracting Three Strategic Outputs

### A. Blind Spots (`status === 'LOSE'`)
Any dimension where rivals demonstrably outperform you automatically elevates matching fixes in the Priority Engine (`+20` PXL points for `competitorBeatsUs`). Always quote both your metric and the lead rival's observed benchmark side by side.

### B. Unfair Advantages (`status === 'WIN'`)
Never bury strengths! When your site already wins on **Form Friction** (`0/100` vs. rival's `85/100` 6-field phone gate) or **Pricing Transparency** (`$49–$199/mo` vs. rival's `"Book a Demo"`), highlight that exact operational contrast directly in your Hero subheadline, `/compare` tables, and retargeting ads.

### C. Market White-Space (Unclaimed by ALL Players)
When **0% of inspected sites** (neither yours nor any competitor) offer:
1. **Unconditional Risk Reversal:** First brand to offer a 30-day money-back guarantee or zero-downtime migration SLA owns buyer safety.
2. **AI-Search First Mover (`/llms.txt`):** Deploying `/llms.txt` + structured `FAQPage` schema before incumbents captures ChatGPT, Perplexity, and Gemini recommendation share early.
3. **Experimentation Velocity:** When rivals run zero A/B tools (`Optimizely`, `VWO`, `Statsig`), executing a disciplined 30-day PXL sprint compounds conversion advantages week over week.
4. **Visible Compliance Badges:** Surfacing genuine `SOC 2`, `GDPR`, or `ISO 27001` posture near signup forms wins enterprise champions early.

---

## 4. MarTech Blind-Spot Interpretation Rules
- **Rival runs `Meta Pixel + LinkedIn Insight + Google Ads`, you run `0`:** They are running full-funnel retargeting on pricing visitors while your paid/organic bounces leak permanently.
- **Rival runs `HubSpot + Intercom + Clarity`, you run `0`:** They watch session drop-offs and rescue hesitant pricing visitors in real time.
- **Do not bloat blindly:** Only recommend ad pixels or chat tools matching your actual acquisition motion (e.g., LinkedIn Insight for B2B ABM, Meta/TikTok for consumer/PLG).
