/**
 * 12-Dimension Competitive Diff Engine.
 * Builds a Win/Tie/Lose Matrix comparing Own Site vs. Competitor X-Ray Reports,
 * uncovers Blind Spots, Unfair Advantages, MarTech gaps, and Market White-Space,
 * and computes the Competitive Positioning Delta pillar score (0-15 pts).
 */

function avg(nums) {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function compareHigherBetter(ownVal, rivalVal, tieBand = 3) {
  if (ownVal >= rivalVal + tieBand) return 'WIN';
  if (ownVal <= rivalVal - tieBand) return 'LOSE';
  return 'TIE';
}

function compareLowerBetter(ownVal, rivalVal, tieBand = 5) {
  if (ownVal <= rivalVal - tieBand) return 'WIN';
  if (ownVal >= rivalVal + tieBand) return 'LOSE';
  return 'TIE';
}

/**
 * Compute 12-dimension competitive diff against 1-5 normalized competitor reports.
 * @param {{
 *   siteScan: any,
 *   conversionAudit: any,
 *   copyAudit: any,
 *   seoGeoAudit: any,
 *   perfAudit: any,
 *   a11yTrackingAudit: any,
 *   competitors: any[]
 * }} params
 */
export function computeCompetitiveDiff({
  siteScan,
  conversionAudit,
  copyAudit,
  seoGeoAudit,
  perfAudit,
  a11yTrackingAudit,
  competitors
}) {
  if (!Array.isArray(competitors) || competitors.length === 0) {
    return {
      mode: 'standalone',
      competitorCount: 0,
      competitorDomains: [],
      score: null,
      maxScore: 0,
      dimensions: [],
      summary: { wins: 0, ties: 0, loses: 0 },
      blindSpots: [],
      unfairAdvantages: [],
      whiteSpaceOpportunities: [],
      martechGapTools: [],
      mustAvoidCliches: [],
      findings: []
    };
  }

  const convM = conversionAudit.metrics;
  const copyStats = copyAudit.stats;
  const seoM = seoGeoAudit.metrics;
  const perfM = perfAudit.metrics;
  const trackM = a11yTrackingAudit.metrics;
  const homeUrl = siteScan.meta?.entryUrl || '';

  const rivalDomains = competitors.map((c) => c.domain);
  const leadRival = competitors[0];

  // Aggregate rival benchmarks
  const rivalAvgCopy = Math.round(avg(competitors.map((c) => c.scores.copyStrengthScore)));
  const ownCopy100 = copyAudit.croLintScore;

  const ownYouWe = copyStats.pronounRatio === 'infinity' ? 4.0 : Number(copyStats.pronounRatio || 0);
  const rivalAvgYouWe = Number(avg(competitors.map((c) => c.copyMetrics.youWeRatio || 0)).toFixed(2));

  const ownHeroClarity =
    (convM.hero.h1 ? 40 : 0) +
    (convM.hero.h1 && convM.hero.h1WordCount <= 14 ? 30 : 0) +
    (convM.hero.subheadline ? 20 : 0) +
    (convM.hero.primaryCtaText ? 10 : 0);
  const rivalAvgHeroClarity = Math.round(
    avg(
      competitors.map((c) => {
        const w = c.heroH1 ? c.heroH1.split(/\s+/).length : 0;
        return (c.heroH1 ? 40 : 0) + (c.heroH1 && w <= 14 ? 30 : 0) + (c.heroSubheadline ? 20 : 0) + (c.heroPrimaryCta ? 10 : 0);
      })
    )
  );

  const ownLowFrictionRatio =
    convM.ctaCount > 0 ? Math.round((convM.lowFrictionCtaCount / convM.ctaCount) * 100) - convM.brokenCtaCount * 40 : 0;
  const rivalAvgLowFrictionRatio = Math.round(
    avg(
      competitors.map((c) =>
        c.conversionMetrics.ctaCount > 0
          ? Math.round((c.conversionMetrics.lowFrictionCtaCount / c.conversionMetrics.ctaCount) * 100)
          : 40
      )
    )
  );

  const ownFormFriction = convM.formCount > 0 ? convM.maxFormFrictionIndex : 0;
  const rivalAvgFormFriction = Math.round(avg(competitors.map((c) => c.conversionMetrics.maxFormFrictionIndex || 0)));

  const ownPricingVal = convM.hasTransparentPricing ? 2 : convM.isDemoGated ? 0 : 1;
  const rivalBestPricingVal = Math.max(...competitors.map((c) => (c.pricing.hasTransparentPricing ? 2 : c.pricing.isDemoGated ? 0 : 1)));

  const ownGuaranteeCount = convM.guarantees.length + convM.trials.length;
  const rivalBestGuaranteeCount = Math.max(...competitors.map((c) => c.pricing.guarantees.length + c.pricing.trials.length));

  const ownProofIndex =
    convM.logos.length + convM.testimonialsCount * 2 + convM.numericClaims.length * 2 + convM.certifications.length * 2;
  const rivalAvgProofIndex = Math.round(
    avg(
      competitors.map(
        (c) =>
          c.socialProof.logosCount +
          c.socialProof.testimonialsCount * 2 +
          c.socialProof.metricsCount * 2 +
          c.socialProof.certifications.length * 2
      )
    )
  );

  const ownAdPixels = (trackM.martechByCategory['Paid Ad Pixels'] || []).length;
  const rivalMaxAdPixels = Math.max(
    ...competitors.map((c) => (c.martech.byCategory['Paid Ad Pixels'] || []).length)
  );

  const ownAnalyticsExp =
    (trackM.martechByCategory['Analytics & Session Replay'] || []).length +
    (trackM.martechByCategory['A/B Testing & Personalization'] || []).length * 2;
  const rivalMaxAnalyticsExp = Math.max(
    ...competitors.map(
      (c) =>
        (c.martech.byCategory['Analytics & Session Replay'] || []).length +
        (c.martech.byCategory['A/B Testing & Personalization'] || []).length * 2
    )
  );

  const ownSchemaDepth = seoM.jsonLdEntityTypes.length + (seoM.hasCanonical ? 1 : 0) + (seoM.hasOgComplete ? 1 : 0);
  const rivalMaxSchemaDepth = Math.max(
    ...competitors.map((c) => (c.seoGeo.jsonLdEntityTypes || []).length + 2)
  );

  const ownGeoSpeed = (seoM.llmsTxtPresent ? 50 : 0) + (perfM.avgTtfbMs <= 500 ? 50 : perfM.avgTtfbMs <= 1200 ? 25 : 0);
  const rivalAvgGeoSpeed = Math.round(
    avg(
      competitors.map(
        (c) => (c.seoGeo.llmsTxtPresent ? 50 : 0) + (c.seoGeo.avgTtfbMs <= 500 ? 50 : c.seoGeo.avgTtfbMs <= 1200 ? 25 : 0)
      )
    )
  );

  const dimensions = [
    {
      id: 'hero-clarity',
      dimension: '1. Hero Clarity & Specificity',
      ownValue: convM.hero.h1 ? `"${convM.hero.h1.slice(0, 48)}" (${convM.hero.h1WordCount}w)` : 'Missing H1',
      competitorBenchmark: leadRival.heroH1 ? `"${leadRival.heroH1.slice(0, 48)}"` : 'N/A',
      status: compareHigherBetter(ownHeroClarity, rivalAvgHeroClarity, 10),
      deltaSummary: `Clarity index ${ownHeroClarity}/100 vs rival avg ${rivalAvgHeroClarity}/100`,
      actionDirective: 'Lead H1 with buyer outcome + concrete mechanism in <= 12 words.'
    },
    {
      id: 'copy-quality',
      dimension: '2. Copy Quality (Anti-Slop & Fluency)',
      ownValue: `${ownCopy100}/100 (${copyStats.slopCount} clichés)`,
      competitorBenchmark: `${rivalAvgCopy}/100 avg across ${competitors.length} rival(s)`,
      status: compareHigherBetter(ownCopy100, rivalAvgCopy, 5),
      deltaSummary: `${ownCopy100 - rivalAvgCopy >= 0 ? '+' : ''}${ownCopy100 - rivalAvgCopy} pts vs rival copy avg`,
      actionDirective: 'Strip all AI-slop clichés and tighten FK grade below 10.5.'
    },
    {
      id: 'customer-centricity',
      dimension: '3. Customer-Centricity (you:we Ratio)',
      ownValue: copyStats.pronounRatio === 'infinity' ? 'Buyer-only (∞)' : `${copyStats.pronounRatio}:1`,
      competitorBenchmark: `${rivalAvgYouWe}:1 avg`,
      status: compareHigherBetter(ownYouWe, rivalAvgYouWe, 0.25),
      deltaSummary: `Own you:we ${ownYouWe}:1 vs rival ${rivalAvgYouWe}:1`,
      actionDirective: 'Flip brand-centric "we/our" sentences into buyer "you/your" outcomes.'
    },
    {
      id: 'cta-health',
      dimension: '4. CTA Action Clarity & Link Health',
      ownValue: `${convM.lowFrictionCtaCount}/${convM.ctaCount} value CTAs (${convM.brokenCtaCount} broken)`,
      competitorBenchmark: `${rivalAvgLowFrictionRatio}% low-friction value CTAs`,
      status:
        convM.brokenCtaCount > 0
          ? 'LOSE'
          : compareHigherBetter(ownLowFrictionRatio, rivalAvgLowFrictionRatio, 10),
      deltaSummary: convM.brokenCtaCount > 0 ? `${convM.brokenCtaCount} broken CTA link(s) leaking 100% clicks` : `Low-friction CTA share ${Math.max(0, ownLowFrictionRatio)}%`,
      actionDirective: 'Fix dead CTA links first and swap generic Submit/Learn More CTAs.'
    },
    {
      id: 'form-friction',
      dimension: '5. Form Friction Index (Lower Better)',
      ownValue: `${ownFormFriction}/100 (${convM.formCount} form(s))`,
      competitorBenchmark: `${rivalAvgFormFriction}/100 avg`,
      status: compareLowerBetter(ownFormFriction, rivalAvgFormFriction, 8),
      deltaSummary: ownFormFriction <= rivalAvgFormFriction ? 'Lower signup friction than rival' : `+${ownFormFriction - rivalAvgFormFriction} higher friction than rival`,
      actionDirective: 'Cut signup/lead capture to 1–2 fields with zero upfront phone gate.'
    },
    {
      id: 'pricing-transparency',
      dimension: '6. Pricing Transparency & Anchoring',
      ownValue: convM.hasTransparentPricing ? 'Transparent numeric tiers' : convM.isDemoGated ? 'Demo-gated / Opaque' : 'Unclear',
      competitorBenchmark: rivalBestPricingVal === 2 ? 'Transparent numeric tiers' : 'Opaque / Demo-gated',
      status: compareHigherBetter(ownPricingVal, rivalBestPricingVal, 1),
      deltaSummary: convM.hasTransparentPricing ? 'Transparent self-serve pricing' : 'Lacks clear published anchor pricing',
      actionDirective: 'Publish transparent monthly/annual tiers and highlight recommended plan.'
    },
    {
      id: 'risk-reversal',
      dimension: '7. Risk Reversal & Guarantees',
      ownValue: `${convM.guarantees.length} guarantee(s), ${convM.trials.length} trial cue(s)`,
      competitorBenchmark: `${rivalBestGuaranteeCount} max rival trial/guarantee signal(s)`,
      status: compareHigherBetter(ownGuaranteeCount, rivalBestGuaranteeCount, 1),
      deltaSummary: ownGuaranteeCount === 0 ? 'Zero explicit guarantee/trial risk reversal' : `${ownGuaranteeCount} risk-reversal signal(s)`,
      actionDirective: 'Place an unconditional 30-day guarantee + no-credit-card trial near CTAs.'
    },
    {
      id: 'social-proof',
      dimension: '8. Social Proof & Trust Signals',
      ownValue: `${convM.logos.length} logos, ${convM.testimonialsCount} quotes, ${convM.certifications.length} certs`,
      competitorBenchmark: `Proof index ${rivalAvgProofIndex} avg`,
      status: compareHigherBetter(ownProofIndex, rivalAvgProofIndex, 2),
      deltaSummary: `Proof index ${ownProofIndex} vs rival avg ${rivalAvgProofIndex}`,
      actionDirective: 'Anchor claims with attributed testimonials, G2/Capterra ratings & SOC 2 badges.'
    },
    {
      id: 'paid-ad-pixels',
      dimension: '9. Paid Ad & Retargeting Pixels',
      ownValue: `${ownAdPixels} pixel(s)`,
      competitorBenchmark: `${rivalMaxAdPixels} max pixel(s)`,
      status: compareHigherBetter(ownAdPixels, rivalMaxAdPixels, 1),
      deltaSummary: `${ownAdPixels} vs rival max ${rivalMaxAdPixels} ad pixels`,
      actionDirective: 'Deploy consent-gated ad pixels on pricing/funnel pages for retargeting.'
    },
    {
      id: 'analytics-experimentation',
      dimension: '10. Analytics, Replay & A/B Maturity',
      ownValue: `${(trackM.martechByCategory['Analytics & Session Replay'] || []).length} analytics, ${(trackM.martechByCategory['A/B Testing & Personalization'] || []).length} A/B tools`,
      competitorBenchmark: `Maturity index ${rivalMaxAnalyticsExp}`,
      status: compareHigherBetter(ownAnalyticsExp, rivalMaxAnalyticsExp, 1),
      deltaSummary: `Tracking maturity ${ownAnalyticsExp} vs rival ${rivalMaxAnalyticsExp}`,
      actionDirective: 'Pair GA4/PostHog + UTM hidden fields + A/B experimentation SDK.'
    },
    {
      id: 'seo-jsonld',
      dimension: '11. Technical SEO & JSON-LD Depth',
      ownValue: `${seoM.jsonLdEntityTypes.length} JSON-LD type(s) (${seoM.jsonLdEntityTypes.join(', ') || 'none'})`,
      competitorBenchmark: `${rivalMaxSchemaDepth - 2} JSON-LD type(s) on lead rival`,
      status: compareHigherBetter(ownSchemaDepth, rivalMaxSchemaDepth, 1),
      deltaSummary: `Schema & tag depth ${ownSchemaDepth} vs rival ${rivalMaxSchemaDepth}`,
      actionDirective: 'Ship full JSON-LD @graph (Organization, WebSite, SoftwareApplication, FAQPage).'
    },
    {
      id: 'geo-speed',
      dimension: '12. GEO (/llms.txt) & Speed (TTFB)',
      ownValue: `llms.txt: ${seoM.llmsTxtPresent ? 'YES' : 'NO'} | ${perfM.avgTtfbMs}ms`,
      competitorBenchmark: `${competitors.filter((c) => c.seoGeo.llmsTxtPresent).length}/${competitors.length} have /llms.txt`,
      status: compareHigherBetter(ownGeoSpeed, rivalAvgGeoSpeed, 15),
      deltaSummary: `GEO+Speed ${ownGeoSpeed}/100 vs rival ${rivalAvgGeoSpeed}/100`,
      actionDirective: 'Publish /llms.txt and keep HTML TTFB under 500ms.'
    }
  ];

  const wins = dimensions.filter((d) => d.status === 'WIN').length;
  const ties = dimensions.filter((d) => d.status === 'TIE').length;
  const loses = dimensions.filter((d) => d.status === 'LOSE').length;

  const rawPoints = ((wins * 1.0 + ties * 0.6 + loses * 0.15) / dimensions.length) * 15;
  const score = Number(Math.max(0, Math.min(15, rawPoints)).toFixed(1));

  // Blind spots (dimensions we lose)
  const blindSpots = dimensions.filter((d) => d.status === 'LOSE');
  const unfairAdvantages = dimensions.filter((d) => d.status === 'WIN');

  // MarTech gap detection
  const ownToolIds = new Set((trackM.martechDetected || []).map((t) => t.id));
  const rivalToolMap = new Map();
  for (const c of competitors) {
    for (const t of c.martech.detected || []) {
      if (!ownToolIds.has(t.id)) {
        if (!rivalToolMap.has(t.id)) {
          rivalToolMap.set(t.id, { id: t.id, name: t.name, category: t.category, usedBy: [] });
        }
        rivalToolMap.get(t.id).usedBy.push(c.domain);
      }
    }
  }
  const martechGapTools = Array.from(rivalToolMap.values()).sort((a, b) => b.usedBy.length - a.usedBy.length);

  // Market White-Space (neither us nor rivals currently win)
  const whiteSpaceOpportunities = [];
  if (convM.guarantees.length === 0 && competitors.every((c) => c.pricing.guarantees.length === 0)) {
    whiteSpaceOpportunities.push({
      area: 'Unclaimed Risk-Reversal Guarantee',
      status: '0% market adoption (Neither your site nor rivals guarantee outcomes)',
      opportunity: 'Launch a prominent 30-day unconditional guarantee + SLA to become the lowest-risk choice in the category.'
    });
  }
  if (!seoM.llmsTxtPresent && competitors.every((c) => !c.seoGeo.llmsTxtPresent)) {
    whiteSpaceOpportunities.push({
      area: 'First-Mover AI-Search / GEO (/llms.txt)',
      status: '0% market adoption',
      opportunity: 'Deploy /llms.txt + structured FAQPage JSON-LD first to win AI answer engine citations.'
    });
  }
  if ((trackM.martechByCategory['A/B Testing & Personalization'] || []).length === 0 &&
      competitors.every((c) => (c.martech.byCategory['A/B Testing & Personalization'] || []).length === 0)) {
    whiteSpaceOpportunities.push({
      area: 'Experimentation Velocity Wedge',
      status: 'Rivals run static pages without A/B testing instrumentation',
      opportunity: 'Execute the 30-day PXL A/B roadmap to compound conversion wins while rivals stay static.'
    });
  }
  if (convM.certifications.length === 0 && competitors.every((c) => c.socialProof.certifications.length === 0)) {
    whiteSpaceOpportunities.push({
      area: 'Visible Security & Compliance Trust Anchor',
      status: '0% visible SOC 2 / GDPR / ISO badges across market',
      opportunity: 'Surface genuine security certifications and privacy terms directly beside signup forms and pricing cards.'
    });
  }

  const mustAvoidCliches = [...new Set(competitors.flatMap((c) => c.mustAvoidCliches || []))];

  // Generate competitive diff findings for blind spots
  const findings = [];
  for (const bs of blindSpots) {
    if (['copy-quality', 'cta-health', 'form-friction', 'pricing-transparency', 'risk-reversal'].includes(bs.id)) {
      // Check if an existing primary auditor didn't already cover or add competitive urgency context
      findings.push({
        id: `competitive-gap-${bs.id}`,
        pillar: 'competitive',
        title: `Close Competitive Gap: ${bs.dimension.replace(/^\d+\.\s*/, '')}`,
        severity: bs.id === 'cta-health' || bs.id === 'form-friction' ? 'critical' : 'high',
        evidenceSnippet: `Own: ${bs.ownValue} | Rival Benchmark (${rivalDomains[0]}): ${bs.competitorBenchmark}`,
        sourceUrl: homeUrl,
        localElementHint: bs.id === 'form-friction' ? 'form' : bs.id === 'pricing-transparency' || bs.id === 'risk-reversal' ? 'pricing' : 'h1',
        localTextHint: '',
        recommendedFix: bs.actionDirective,
        qaCheck: `Dimension "${bs.dimension}" flips from LOSE to TIE or WIN against ${rivalDomains.join(', ')}.`,
        aboveFold: bs.id === 'hero-clarity' || bs.id === 'cta-health',
        fiveSecondNoticeable: bs.id === 'hero-clarity' || bs.id === 'copy-quality' || bs.id === 'cta-health',
        revenueBlocker: bs.id === 'cta-health' || bs.id === 'form-friction' || bs.id === 'pricing-transparency',
        competitorBeatsUs: true,
        effort: bs.id === 'pricing-transparency' ? 'Medium' : 'Low'
      });
    }
  }

  if (martechGapTools.length > 0) {
    findings.push({
      id: 'competitive-martech-blind-spot',
      pillar: 'competitive',
      title: `Close MarTech attribution & growth stack gap vs. ${rivalDomains[0]}`,
      severity: 'medium',
      evidenceSnippet: `Rival(s) run ${martechGapTools.slice(0, 5).map((t) => t.name).join(', ')} while missing on your site.`,
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: `Evaluate and deploy missing high-leverage instrumentation (${martechGapTools.slice(0, 3).map((t) => t.name).join(', ')}) aligned with your active channels.`,
      qaCheck: 'Core analytics, retargeting pixel(s), and experimentation scripts match or surpass rival visibility.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      competitorBeatsUs: true,
      effort: 'Low'
    });
  }

  return {
    mode: 'competitive_diff',
    competitorCount: competitors.length,
    competitorDomains: rivalDomains,
    score,
    maxScore: 15,
    dimensions,
    summary: { wins, ties, loses },
    blindSpots,
    unfairAdvantages,
    whiteSpaceOpportunities,
    martechGapTools,
    mustAvoidCliches,
    findings
  };
}
