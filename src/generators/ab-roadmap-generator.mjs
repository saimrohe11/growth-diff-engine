/**
 * 30-Day CXL PXL A/B Testing Roadmap Generator.
 * Emits 5 PXL-ranked experiments with Hypothesis Grammar, Control vs. Variant specs,
 * Primary KPI, Guardrail KPI, and Effort estimate.
 */

/**
 * Generate 5 prioritized 30-day A/B experiments and Markdown roadmap.
 * @param {any} patchPlan
 */
export function generateAbTestRoadmap(patchPlan) {
  const convM = patchPlan.audits?.conversion?.metrics || {};
  const copyStats = patchPlan.audits?.copy?.stats || {};
  const whiteSpace = patchPlan.competitiveDiff?.whiteSpaceOpportunities || [];
  const leadRival = (patchPlan.competitiveDiff?.competitorsSummary || [])[0] || null;
  const topChanges = patchPlan.changes || [];

  const findPxl = (keyword, fallback) => {
    const match = topChanges.find((c) => c.id.includes(keyword));
    return match ? match.pxlScore : fallback;
  };

  const experiments = [
    {
      rank: 1,
      week: 'Week 1 (Days 1–7)',
      pxlScore: Math.max(80, findPxl('hero', 85)),
      target: 'Homepage — Above-the-Fold Hero H1 & Subheadline',
      hypothesis: `If we replace vague/slop hero phrasing ("${(convM.hero?.h1 || 'Current Headline').slice(0, 55)}") with a <= 12-word buyer-centric outcome + concrete mechanism headline, then homepage-to-signup CTR will increase because visitors pass the 5-second clarity test.`,
      control: convM.hero?.h1 || 'Current Hero H1 & subheadline',
      variant: 'Buyer-first <= 12-word outcome headline + 1-sentence mechanism proof + [INSERT: verified benchmark] (0 AI-slop clichés).',
      primaryKpi: 'Hero Primary CTA Click-Through Rate (%)',
      guardrailKpi: 'Bounce Rate & Qualified Signup Activation (%)',
      effort: 'Low'
    },
    {
      rank: 2,
      week: 'Week 1–2 (Days 5–14)',
      pxlScore: Math.max(70, findPxl('cta', 75)),
      target: 'Primary CTA Buttons + Click-Trigger Microcopy',
      hypothesis: `If we swap generic/high-friction CTA labels for outcome-specific action copy paired with risk-reversal microcopy ("No credit card • Cancel in 1 click"), then CTA click-to-form start rate will rise because click anxiety drops.`,
      control: (convM.ctas || []).map((c) => c.text).slice(0, 2).join(' / ') || 'Generic Submit / Learn More CTA',
      variant: '"Start Free 14-Day Trial ->" + inline microcopy: "Set up in 2 mins • No credit card required".',
      primaryKpi: 'Primary CTA Click-to-Form-Start Conversion (%)',
      guardrailKpi: 'Trial-to-Paid Conversion Rate (avoid low-intent click inflation)',
      effort: 'Low'
    },
    {
      rank: 3,
      week: 'Week 2–3 (Days 10–21)',
      pxlScore: Math.max(65, findPxl('form', 70)),
      target: 'Signup / Lead Capture Form',
      hypothesis: `If we reduce form friction from ${convM.maxFormFrictionIndex || 45}/100 to <= 2 visible fields (Work Email + Name) and defer phone/company fields to post-signup onboarding, then form completion rate will increase significantly.`,
      control: `${convM.formCount > 0 ? `Existing ${convM.forms?.[0]?.visibleFieldCount || 'multi'}-field form` : 'Current multi-step signup flow'}`,
      variant: '2-field Work Email + Name capture with hidden UTM attribution parameters and clear privacy line.',
      primaryKpi: 'Form Start-to-Submit Completion Rate (%)',
      guardrailKpi: 'Sales-Qualified Lead (SQL) Rate & Enrichment Match Rate',
      effort: 'Medium'
    },
    {
      rank: 4,
      week: 'Week 3 (Days 15–24)',
      pxlScore: Math.max(60, findPxl('risk-reversal', 68)),
      target: 'Pricing Cards & Guarantee Anchor',
      hypothesis: `If we surface ${whiteSpace[0]?.area || 'an explicit 30-day unconditional guarantee'} and transparent annual savings beside the recommended middle pricing tier, then pricing-page-to-checkout conversion will rise because switching risk is neutralized${leadRival ? ` vs. ${leadRival.domain}` : ''}.`,
      control: convM.hasTransparentPricing ? 'Current pricing cards without explicit guarantee callout' : 'Opaque / demo-gated pricing flow',
      variant: '3-tier transparent pricing matrix with highlighted middle tier, annual toggle, and 30-day guarantee badge.',
      primaryKpi: 'Pricing Page to Trial/Checkout Conversion (%)',
      guardrailKpi: '30-Day Refund Rate & Gross Margin per New Customer',
      effort: 'Medium'
    },
    {
      rank: 5,
      week: 'Week 4 (Days 22–30)',
      pxlScore: Math.max(50, findPxl('social-proof', 58)),
      target: 'Below-Hero Social Proof & Comparison Wedge',
      hypothesis: 'If we place attributed customer outcome quotes and compliance badges immediately beneath the hero CTA rather than burying proof at page bottom, then scroll-to-conversion velocity will increase.',
      control: 'Current unanchored or footer-buried social proof',
      variant: 'Above/near-fold logo strip + attributed metric testimonial card ([INSERT: verified customer quote]) + verified security badge.',
      primaryKpi: 'Overall Visitor-to-Conversion Rate (%)',
      guardrailKpi: 'Page LCP / Core Web Vitals (< 2.5s)',
      effort: 'Low'
    }
  ];

  const lines = [];
  lines.push('# 30-Day CXL PXL Prioritized A/B Testing Roadmap');
  lines.push('');
  lines.push(`> **Target Domain:** \`${patchPlan.target?.domain || 'brand'}\` | **Baseline Growth Score:** ${patchPlan.scorecard?.overallScore ?? 0}/100 | **Mode:** ${patchPlan.mode}`);
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const exp of experiments) {
    lines.push(`## Experiment #${exp.rank} (PXL ${exp.pxlScore}/100) — ${exp.week}`);
    lines.push('');
    lines.push(`- **Target Page & Element:** ${exp.target}`);
    lines.push(`- **Hypothesis:** ${exp.hypothesis}`);
    lines.push(`- **Control (A):** ${exp.control}`);
    lines.push(`- **Variant (B):** ${exp.variant}`);
    lines.push(`- **Primary KPI:** ${exp.primaryKpi}`);
    lines.push(`- **Guardrail KPI:** ${exp.guardrailKpi}`);
    lines.push(`- **Engineering Effort:** ${exp.effort}`);
    lines.push('');
  }

  return {
    experiments,
    markdown: lines.join('\n')
  };
}
