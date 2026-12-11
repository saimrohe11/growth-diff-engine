# Playbook 04: Hybrid CXL PXL Priority Scoring & Modeled ROI Math

> **Source Modules:** `src/fusion/priority-and-roi-engine.mjs`, `src/generators/ab-roadmap-generator.mjs`

Teams fail when they treat a missing footer Twitter meta tag with the same urgency as a `404` primary CTA button. This playbook defines our deterministic **Hybrid CXL PXL + ICE Scoring Rubric** and strict rules for transparent **Modeled Revenue Estimates**.

---

## 1. Hybrid CXL PXL Scoring Formula (0–100)

Every finding receives a deterministic 0–100 priority score summing five binary/tiered signals:

| PXL Factor | Weight | Deterministic Condition |
| --- | ---: | --- |
| **1. Above-the-Fold Visibility** | `+20` pts | Defect renders inside hero / viewport on initial load (`aboveFold === true`) |
| **2. Noticeable Within 5 Seconds** | `+15` pts | Directly alters first-impression clarity, headline, CTA, or load latency |
| **3. Direct Revenue / Conversion Blocker** | `+25` pts | Breaks checkout/signup path, blocks forms, hides pricing, or kills analytics |
| **4. Competitor Beats Us Here** | `+20` pts | Mapped competitive diff dimension is `LOSE` (rival actively outperforms you) |
| **5. Low Effort / Quick Win** | `+20` pts (`Low`), `+10` (`Med`), `+0` (`High`) | Copy tweak, `<head>` tag, or `label` fix (`Low`) vs. multi-page redesign (`High`) |
| **Total Possible** | **100 pts** | Deterministic across every run |

### Priority Bucket Assignment Rules

| Bucket | Label | Assignment Rule | Recommended SLA |
| --- | --- | --- | --- |
| **`P0`** | **Ship Today** | `severity === 'critical'` OR `pxlScore >= 80` | Deploy fix immediately (same day) |
| **`P1`** | **This Week** | `pxlScore >= 60` OR (`severity === 'high'` AND `pxlScore >= 45`) | Complete within current 7-day cycle |
| **`P2`** | **This Sprint** | `pxlScore >= 40` | Schedule in standard 2-week engineering sprint |
| **`P3`** | **30-Day A/B Test** | `pxlScore < 40` OR hypothesis-driven offer/layout test | Queue in `ab-test-roadmap.md` |

---

## 2. Modeled Revenue Impact Formulas *(Modeled Estimates)*

Financial projections ONLY run when the user explicitly supplies all three baseline inputs:
- `--traffic <T>`: Monthly website sessions (e.g., `15000`)
- `--cvr <C>`: Baseline conversion rate percentage (e.g., `1.8` = `1.8%`)
- `--aov <A>`: Average order value or first-year contract value in USD (e.g., `95`)

### Baseline Calculations
```text
Baseline Monthly Conversions = T * (C / 100)
Baseline Monthly Revenue     = Baseline Monthly Conversions * A
Baseline Annual Revenue      = Baseline Monthly Revenue * 12
```

### Three Lift Scenarios (Relative CVR Uplift)
| Scenario | Relative CVR Lift | Projected CVR Formula | Monthly Revenue Delta Formula |
| --- | ---: | --- | --- |
| **Conservative** | `+8%` | `C * 1.08` | `(T * (C * 1.08 / 100) * A) - Baseline Monthly Revenue` |
| **Expected** | `+18%` | `C * 1.18` | `(T * (C * 1.18 / 100) * A) - Baseline Monthly Revenue` |
| **Aggressive** | `+30%` | `C * 1.30` | `(T * (C * 1.30 / 100) * A) - Baseline Monthly Revenue` |

### Mandatory Integrity Rules
1. **Never fabricate baselines:** If `--traffic`, `--cvr`, or `--aov` are omitted, `roiModel` stays `null` and NO revenue claims appear in reports.
2. **Always label as *Modeled Estimates*:** Every Markdown table, HTML card, and executive summary MUST carry the visible formula and disclaimer stating these are directional projections, not guaranteed outcomes.

---

## 3. 30-Day CXL PXL A/B Roadmap Structure

Beyond immediate P0 bug fixes, `ab-roadmap-generator.mjs` generates 5 sequential experiments across Weeks 1–4:
- **Hypothesis Grammar:** *"If we [change], then [Primary KPI] will [direction] because [audit/rival evidence]."*
- **Guardrail Metric Requirement:** Every experiment MUST track a counter-metric (e.g., pairing Hero CTA CTR with Trial-to-Paid Activation, or Form Completion Rate with SQL Rate, or Guarantee Adoption with 30-Day Refund Rate) so local micro-gains never degrade downstream revenue quality.
