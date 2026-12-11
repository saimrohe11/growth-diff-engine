/**
 * Hybrid CXL PXL + ICE Priority Scorer (0-100) & Transparent Revenue Impact Modeler.
 * PXL Formula (100 pts max):
 *   - Above-the-fold visibility (+20)
 *   - Noticeable within 5 seconds (+15)
 *   - Direct conversion / revenue blocker (+25)
 *   - Competitor beats us on this dimension (+20)
 *   - Low engineering effort / quick win (+20)
 */

/**
 * Score a single finding with Hybrid CXL PXL + ICE rubric and assign P0-P3 priority tier.
 * @param {any} finding
 * @param {any} competitiveDiff
 */
export function scoreFindingPxl(finding, competitiveDiff) {
  const losingDimensionIds = new Set((competitiveDiff?.blindSpots || []).map((b) => b.id));

  let competitorBeatsUs = Boolean(finding.competitorBeatsUs);
  if (!competitorBeatsUs && losingDimensionIds.size > 0) {
    const id = finding.id || '';
    if (id.includes('hero') && losingDimensionIds.has('hero-clarity')) competitorBeatsUs = true;
    else if ((id.includes('slop') || id.includes('pronoun') || id.includes('reading') || id.includes('specificity')) && losingDimensionIds.has('copy-quality')) competitorBeatsUs = true;
    else if ((id.includes('cta') || id.includes('broken')) && losingDimensionIds.has('cta-health')) competitorBeatsUs = true;
    else if (id.includes('form') && losingDimensionIds.has('form-friction')) competitorBeatsUs = true;
    else if (id.includes('pricing') && losingDimensionIds.has('pricing-transparency')) competitorBeatsUs = true;
    else if (id.includes('guarantee') || id.includes('risk-reversal')) {
      if (losingDimensionIds.has('risk-reversal')) competitorBeatsUs = true;
    } else if (id.includes('llms-txt') && losingDimensionIds.has('geo-speed')) competitorBeatsUs = true;
    else if (id.includes('json-ld') && losingDimensionIds.has('seo-jsonld')) competitorBeatsUs = true;
    else if ((id.includes('analytics') || id.includes('pixel') || id.includes('experiment')) &&
      (losingDimensionIds.has('paid-ad-pixels') || losingDimensionIds.has('analytics-experimentation'))) {
      competitorBeatsUs = true;
    }
  }

  const aboveFold = finding.aboveFold ? 20 : 0;
  const fiveSecondNoticeable = finding.fiveSecondNoticeable ? 15 : 0;
  const revenueBlocker = finding.revenueBlocker ? 25 : 0;
  const competitorGap = competitorBeatsUs ? 20 : 0;
  const effortLevel = finding.effort || 'Medium';
  const quickWin = effortLevel === 'Low' ? 20 : effortLevel === 'Medium' ? 10 : 0;

  const pxlScore = Math.min(
    100,
    aboveFold + fiveSecondNoticeable + revenueBlocker + competitorGap + quickWin
  );

  let priority = 'P2';
  let bucketLabel = 'P2 (This Sprint)';
  const isTechnicalSprintPillar = ['seo_geo', 'perf_mobile', 'a11y_tracking'].includes(finding.pillar);
  if (finding.severity === 'critical' || pxlScore >= 75) {
    priority = 'P0';
    bucketLabel = 'P0 (Ship Today)';
  } else if (pxlScore >= 55 || (finding.severity === 'high' && pxlScore >= 40)) {
    priority = 'P1';
    bucketLabel = 'P1 (This Week)';
  } else if (pxlScore >= 35 || (isTechnicalSprintPillar && finding.id !== 'missing-experimentation-stack')) {
    priority = 'P2';
    bucketLabel = 'P2 (This Sprint)';
  } else {
    priority = 'P3';
    bucketLabel = 'P3 (30-Day A/B Test)';
  }

  return {
    ...finding,
    pxlScore,
    pxlBreakdown: {
      aboveFold,
      fiveSecondNoticeable,
      revenueBlocker,
      competitorGap,
      quickWin
    },
    priority,
    bucketLabel
  };
}

/**
 * Compute transparent Modeled Revenue Impact tiers from traffic, CVR %, and AOV.
 * Strictly labeled as Modeled Estimates with visible formulas.
 * @param {{ traffic?: number|null, cvr?: number|null, aov?: number|null }} metrics
 */
export function computeModeledRevenueImpact({ traffic, cvr, aov } = {}) {
  const t = Number(traffic);
  const c = Number(cvr);
  const a = Number(aov);

  if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(c) || c <= 0 || !Number.isFinite(a) || a <= 0) {
    return null;
  }

  const currentConversions = t * (c / 100);
  const currentMonthlyRevenue = currentConversions * a;
  const currentAnnualRevenue = currentMonthlyRevenue * 12;

  const makeTier = (name, relLiftPct) => {
    const projectedCvr = c * (1 + relLiftPct / 100);
    const projectedConversions = t * (projectedCvr / 100);
    const projectedMonthlyRevenue = projectedConversions * a;
    const monthlyLift = projectedMonthlyRevenue - currentMonthlyRevenue;
    const annualLift = monthlyLift * 12;

    return {
      tier: name,
      relativeLiftPct: relLiftPct,
      projectedCvrPct: Number(projectedCvr.toFixed(2)),
      projectedMonthlyConversions: Number(projectedConversions.toFixed(1)),
      monthlyRevenueDelta: Math.round(monthlyLift),
      annualRevenueDelta: Math.round(annualLift),
      formula: `(${t.toLocaleString('en-US')} visits × (${c}% × ${(1 + relLiftPct / 100).toFixed(2)}) × $${a}) − $${Math.round(currentMonthlyRevenue).toLocaleString('en-US')}`
    };
  };

  return {
    isModeledEstimate: true,
    disclaimer:
      'Modeled Estimates only: directional revenue projections calculated from supplied traffic, baseline CVR, and AOV using CXL PXL relative lift scenarios (+8% / +18% / +30%). Not guaranteed outcomes.',
    inputs: {
      monthlyTraffic: t,
      baselineCvrPct: c,
      aov: a
    },
    baseline: {
      monthlyConversions: Number(currentConversions.toFixed(1)),
      monthlyRevenue: Math.round(currentMonthlyRevenue),
      annualRevenue: Math.round(currentAnnualRevenue)
    },
    scenarios: [
      makeTier('Conservative (+8% rel. CVR)', 8),
      makeTier('Expected (+18% rel. CVR)', 18),
      makeTier('Aggressive (+30% rel. CVR)', 30)
    ]
  };
}
