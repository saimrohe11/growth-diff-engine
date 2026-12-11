# Playbook 01: Six-Pillar Own-Site Audit & Scoring Architecture

> **Source Modules:** `src/auditors/conversion-funnel-auditor.mjs`, `copy-quality-auditor.mjs`, `seo-geo-auditor.mjs`, `perf-mobile-auditor.mjs`, `a11y-tracking-auditor.mjs`, `src/fusion/change-plan-synthesizer.mjs`

Every audit evaluates a brand's own live site (plus optional local repository index) on a deterministic **0–100 scale** across six weighted conversion, persuasion, discovery, performance, and attribution pillars.

---

## 1. Pillar Weights & Mode Calibration

| Pillar | Competitive Mode Weight | Standalone Mode Weight | Core Failure Mode Caught |
| --- | ---: | ---: | --- |
| **1. Conversion Funnel & Friction** | `25.0` pts | `32.5` pts | Dead 404 CTAs, high-friction phone/company forms, opaque pricing |
| **2. Copy Quality & Anti-Slop** | `25.0` pts | `32.5` pts | AI-slop clichés, vendor-centric pronouns (`we/our`), dense FK grade |
| **3. Technical SEO & GEO** | `15.0` pts | `15.0` pts | Missing `/llms.txt`, missing JSON-LD `@graph`, truncated meta tags |
| **4. Performance, Mobile & Security** | `10.0` pts | `10.0` pts | Missing viewport meta, >1200ms TTFB, render-blocking scripts, CLS |
| **5. Accessibility & Attribution** | `10.0` pts | `10.0` pts | Unlabeled form inputs, missing GA4/PostHog, forms dropping UTMs |
| **6. Competitive Positioning Delta** | `15.0` pts | *Redistributed* | Blind spots where `competitor-xray` rivals outperform you |
| **Total** | **100 pts** | **100 pts** | Composite Growth Readiness Score (`S >= 90`, `A >= 80`, `B >= 70`, `C >= 60`, `F < 60`) |

---

## 2. Pillar 1: Conversion Funnel Math (25 pts)

### A. Above-the-Fold 5-Second Clarity (6 pts)
- **Hero `<h1>` Present:** `+2` pts
- **Concise Value Headline (`<= 14` words):** `+2` pts (headlines above 14 words increase cognitive load and bounce rate)
- **Immediate Mechanism Subheadline (`<p>` inside hero container):** `+1` pt
- **Visible Primary CTA Above the Fold:** `+1` pt

### B. CTA Hierarchy & Broken Link Health (7 pts)
- Base `+3` pts if `uniqueCtas.length > 0`, plus up to `+4` pts proportional to `lowFrictionCtaCount / uniqueCtas.length`.
- **Generic High-Friction Penalty:** `-2` pts if generic verbs (`"Submit"`, `"Learn More"`, `"Click Here"`, `"Sign Up"`) equal or exceed value-specific CTAs.
- **Competing Primary CTA Penalty:** `-1` pt if `> 2` competing primary CTA buttons appear in the hero block (paradox of choice).
- **Broken CTA Link Penalty (`P0` Revenue Leak):** `-4` pts per broken primary CTA (`404`, `410`, `5xx`, or aborted fetch) capped at `-6` pts.

### C. Form Friction Index (5 pts)
Every `<form>` element is scored via:
```text
Form Friction Index = min(100,
    min(50, visibleFields * 9)
  + min(20, requiredFields * 4)
  + (asksPhone ? 15 : 0)
  + (asksCompanyOrTeamSize ? 8 : 0)
  + (asksCreditCard ? 20 : 0)
  + (genericSubmitButton ? 8 : 0)
)
```
- `Index < 28` -> `5.0/5` pts
- `Index 28–44` -> `3.5/5` pts
- `Index 45–64` -> `2.0/5` pts (high friction finding)
- `Index >= 65` -> `0.5/5` pts (critical conversion blocker)

### D. Pricing & Risk Reversal (4 pts)
- Transparent numeric pricing tiers: `+2` pts (`0.5` if neither transparent nor explicitly demo-gated)
- Free trial / "No credit card required" cue: `+1` pt
- Explicit risk reversal (`30-day money-back guarantee`, `cancel anytime`, `uptime SLA`): `+1` pt

### E. Social Proof Density (3 pts)
- Customer logo strip (`>= 2` named logos) or review platform rating (G2/Trustpilot/Capterra): `+1` pt
- Attributed testimonial block (`>= 1` `<blockquote>` or quote card): `+1` pt
- Quantified customer proof claim or security/compliance badge (SOC 2, GDPR, HIPAA, ISO 27001): `+1` pt

---

## 3. Pillar 2: Copy Quality Scoring (25 pts)

Aligned 1:1 with `saimrohe11/cro-content-writer/scripts/cro-lint.mjs` (0–100 internal score scaled linearly by `0.25`):

1. **Readability & Cognitive Fluency (15/100):** Calibrated Flesch-Kincaid Grade targets (`b2c`: `5.0–8.5`, `b2b`: `7.0–10.5`, `technical`: `8.0–12.0`).
2. **AI-Slop & Cliché Purity (20/100):** Longest-match non-overlapping scan across **105+ banned phrases** (`unlock the power`, `unleash`, `synergy`, `seamless`, `next-level`, `revolutionize`, `game-changer`, etc.). Each hit deducts `3` pts.
3. **Customer-Centricity (`you:we`) (15/100):** Strips quoted testimonials and first-person button text, then requires `you/your` to beat `we/our` by at least `2.0:1`.
4. **Specificity & Proof Density (20/100):** Rewards concrete currencies, percentages, timeframes, certifications, and `[INSERT: ...]` placeholders; penalizes vague intensifiers (`fast`, `best`, `powerful`, `simple`, `smart`).
5. **Active Voice & Directness (10/100):** Penalizes passive `to be + past participle` constructions (`-1.5` each) and hedge words (`very`, `really`, `just`, `simply`, `-1.0` each).
6. **Scannability & Structural Rhythm (10/100):** Penalizes paragraphs `> 60` words (`-2.5`), average sentences `> 22` words (`-3`), and monotonous sentence lengths (`stdDev < 1.8`).
7. **CTA Clarity & Click Triggers (10/100):** Deducts for generic CTAs (`-4`) and absence of risk-reversal microcopy (`-2`).

---

## 4. Pillars 3, 4 & 5 Summary Thresholds

| Pillar | Full-Credit Targets | Immediate Escalation Trigger |
| --- | --- | --- |
| **SEO & GEO (15 pts)** | `<title>` 30–60c, `<meta description>` 120–160c, canonical, OG+Twitter, 1 `<h1>`, 100% `alt`, `>= 2` JSON-LD types, `robots.txt`, `sitemap.xml`, `/llms.txt` | Missing `/llms.txt`, 0 JSON-LD blocks, JSON syntax errors, multiple `<h1>`s |
| **Perf & Mobile (10 pts)** | Avg TTFB `<= 500ms`, `<meta name="viewport">`, 0 blocking head `<script>`, explicit img `width`/`height` + `loading="lazy"`, inline `<style>/<script> <= 45KB`, 4 security headers | Missing viewport (`critical`), TTFB `> 1200ms` (`critical`), blocking head scripts |
| **A11y & Tracking (10 pts)** | `<html lang>`, 100% form controls labeled, 0 empty buttons/links, 0 heading skips, GA4/PostHog present, hidden UTM fields on forms, ad pixel + A/B SDK active | Unlabeled inputs (`high`), 0 analytics (`critical`), forms lacking hidden UTM inputs (`high`) |

---

## 5. Interpreting Diagnostic Priority vs. Effort

When presenting baseline results before competitive diff:
- Fix **broken CTA links** and **missing analytics/viewport tags** immediately regardless of traffic size—they silently break 100% of affected user sessions.
- Never extrapolate unmeasured traffic or conversion gains when `--traffic`, `--cvr`, and `--aov` were not supplied.
