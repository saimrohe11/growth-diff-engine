# Playbook 06: Attribution Stack Gap Closure & WCAG 2.1 AA Conversion Fixes

> **Source Module:** `src/auditors/a11y-tracking-auditor.mjs`

Silent conversion leaks happen in two places teams rarely inspect together: **broken attribution** (spending traffic without analytics or UTM capture) and **accessibility defects** (blocking keyboard, mobile, and screen-reader users at the form or CTA).

---

## 1. WCAG 2.1 AA Conversion Blockers (5 Points)

| Defect Caught | WCAG Rule | Conversion Impact | Exact HTML/JSX Fix |
| --- | --- | --- | --- |
| **Unlabeled Form Controls** | `1.3.1` / `3.3.2` | Password managers, mobile autofill & screen readers skip or misfill inputs (`placeholder` disappears on focus) | Pair `<label for="email">Work Email</label>` with `<input id="email" name="email" type="email">` or set `aria-label` |
| **Missing `<html lang>`** | `3.1.1` | Assistive tech mispronounces page copy & translation bars break | Set `<html lang="en">` on root document |
| **Empty Buttons / Icon Links** | `4.1.2` | Screen readers announce `"button"` with zero context; users abandon navigation | Provide visible button text or explicit `aria-label="Start free trial"` |
| **Skipped Heading Hierarchy** | `1.3.1` | `<h1>` jumping straight to `<h4>` breaks keyboard landmark navigation & SEO outline | Step headings sequentially (`H1` -> `H2` -> `H3`) and style sizes via CSS |

---

## 2. MarTech, Pixel & Attribution Stack (5 Points)

`a11y-tracking-auditor.mjs` inspects HTML, script URLs, and response headers across 30+ verified tool signatures:

### A. Core Analytics & Session Replay (Required Baseline)
- **Must have at least one:** Google Analytics 4 (`G-`), Google Tag Manager (`GTM-`), PostHog, Mixpanel, Amplitude, Plausible, or Segment.
- **Critical Failure (`missing-core-analytics`):** Zero analytics detected means A/B tests cannot measure primary KPIs or guardrails.
- **Recommended Event Taxonomy:** `page_view`, `cta_click` (with `cta_location` + `cta_label`), `pricing_tier_view`, `form_start`, `form_submit`, and `checkout_initiated`.

### B. Hidden UTM & Click-ID Form Capture (`missing-utm-attribution-fields`)
When paid or organic visitors land with `?utm_source=linkedin&utm_campaign=q4&gclid=...` and navigate to `/pricing` or `/signup` before submitting a `<form>`, standard forms drop attribution unless persisted:

```html
<!-- Add inside <form> to preserve multi-touch acquisition attribution -->
<input type="hidden" name="utm_source" id="utm_source" value="">
<input type="hidden" name="utm_medium" id="utm_medium" value="">
<input type="hidden" name="utm_campaign" id="utm_campaign" value="">
<input type="hidden" name="gclid" id="gclid" value="">
<input type="hidden" name="fbclid" id="fbclid" value="">
```

Persist query parameters on landing via `sessionStorage` and hydrate those hidden inputs immediately on form mount.

### C. Retargeting Pixels & Experimentation Readiness
- **Paid Ad Pixels:** Match active paid channels (`Meta Pixel`, `Google Ads AW-`, `LinkedIn Insight`, `TikTok`, `Bing UET`, `Reddit`) behind user consent checks so high-intent pricing/cart abandoners are recoverable.
- **A/B Testing SDK:** Before running `generated-fixes/ab-test-roadmap.md`, ensure `Statsig`, `PostHog Experiments`, `VWO`, `Optimizely`, or `LaunchDarkly` initializes cleanly without flicker.
