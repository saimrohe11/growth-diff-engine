/**
 * Competitor X-Ray JSON Ingestor & Normalizer.
 * Loads 1-5 competitor-xray JSON reports (single xray-report.json, battlecard.json, or cro-handoff.json)
 * and normalizes them into a clean comparative schema.
 */

import fs from 'node:fs';
import path from 'node:path';

function normalizeSingleXrayReport(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid competitor-xray JSON object.');
  }

  // Handle cro-handoff.json format gracefully
  if (raw.bridgeTarget === 'saimrohe11/cro-content-writer' && Array.isArray(raw.competitorClaims)) {
    return raw.competitorClaims.map((c) => ({
      domain: c.domain || 'competitor.example',
      origin: c.homepageUrl ? new URL(c.homepageUrl).origin : `https://${c.domain || 'competitor.example'}`,
      homepageUrl: c.homepageUrl || `https://${c.domain || 'competitor.example'}/`,
      scores: {
        copyStrengthScore: Number(c.copyStrengthScore ?? 55),
        conversionArchitectureScore: Number(c.conversionScore ?? 55),
        seoGeoReadinessScore: 60,
        vulnerabilityScore: Number(c.vulnerabilityScore ?? 50)
      },
      heroH1: c.heroH1 || null,
      heroSubheadline: c.heroSubheadline || null,
      heroPrimaryCta: c.primaryCta || null,
      copyMetrics: {
        avgFleschKincaid: 9.0,
        youWeRatio: 1.0,
        slopDensityPer1kWords: 0,
        topSlopPhrases: (raw.mustAvoidCliches || []).map((p) => ({ phrase: p, count: 1 })),
        faqCount: 0,
        corpusText: [c.heroH1, c.heroSubheadline, c.primaryCta].filter(Boolean).join('. ')
      },
      conversionMetrics: {
        ctaCount: c.primaryCta ? 1 : 0,
        lowFrictionCtaCount: 0,
        highFrictionCtaCount: 0,
        avgFormFrictionIndex: 30,
        maxFormFrictionIndex: 30
      },
      pricing: {
        hasTransparentPricing: Boolean(c.pricingSummary && !/opaque|demo-gated/i.test(c.pricingSummary)),
        isDemoGated: Boolean(c.pricingSummary && /opaque|demo-gated/i.test(c.pricingSummary)),
        minPrice: null,
        maxPrice: null,
        tiers: [],
        trials: [],
        guarantees: []
      },
      socialProof: {
        logosCount: 0,
        testimonialsCount: 0,
        metricsCount: 0,
        certifications: [],
        reviewPlatforms: []
      },
      martech: {
        detected: [],
        byCategory: {}
      },
      seoGeo: {
        llmsTxtPresent: false,
        sitemapPresent: true,
        jsonLdEntityTypes: [],
        avgTtfbMs: 400
      },
      exploitableWeaknesses: c.topWeaknesses || [],
      mustAvoidCliches: raw.mustAvoidCliches || []
    }));
  }

  // Handle battlecard.json format gracefully
  if (Array.isArray(raw.competitors) && raw.strategicVerdict) {
    return raw.competitors.map((c) => {
      const detectedTools = (raw.martechOverlap || [])
        .filter((t) => Array.isArray(t.usedByDomains) && t.usedByDomains.includes(c.domain))
        .map((t) => ({ id: t.id, name: t.name, category: t.category }));
      const byCategory = {};
      for (const tool of detectedTools) {
        if (!byCategory[tool.category]) byCategory[tool.category] = [];
        byCategory[tool.category].push(tool);
      }

      return {
        domain: c.domain,
        origin: c.origin || `https://${c.domain}`,
        homepageUrl: c.origin || `https://${c.domain}/`,
        scores: {
          copyStrengthScore: Number(c.scores?.copyStrengthScore ?? 55),
          conversionArchitectureScore: Number(c.scores?.conversionArchitectureScore ?? 55),
          seoGeoReadinessScore: Number(c.scores?.seoGeoReadinessScore ?? 60),
          vulnerabilityScore: Number(c.scores?.vulnerabilityScore ?? 50)
        },
        heroH1: c.heroH1 || null,
        heroSubheadline: c.heroSubheadline || null,
        heroPrimaryCta: c.heroPrimaryCta || null,
        copyMetrics: {
          avgFleschKincaid: Number(c.avgFleschKincaid ?? 9),
          youWeRatio: Number(c.youWeRatio ?? 1),
          slopDensityPer1kWords: Number(c.slopDensityPer1kWords ?? 0),
          topSlopPhrases: (raw.industryCliches || []).map((cl) => ({ phrase: cl.phrase, count: cl.totalHits || 1 })),
          faqCount: 0,
          corpusText: [c.heroH1, c.heroSubheadline, c.heroPrimaryCta].filter(Boolean).join('. ')
        },
        conversionMetrics: {
          ctaCount: 1,
          lowFrictionCtaCount: 0,
          highFrictionCtaCount: 0,
          avgFormFrictionIndex: Number(c.avgFormFrictionIndex ?? 0),
          maxFormFrictionIndex: Number(c.maxFormFrictionIndex ?? 0)
        },
        pricing: {
          hasTransparentPricing: Boolean(c.hasTransparentPricing),
          isDemoGated: Boolean(c.isDemoGated),
          minPrice: c.minPrice ?? null,
          maxPrice: c.maxPrice ?? null,
          tiers: [],
          trials: c.trials || [],
          guarantees: c.guarantees || []
        },
        socialProof: {
          logosCount: Number(c.logosCount ?? 0),
          testimonialsCount: Number(c.testimonialsCount ?? 0),
          metricsCount: Number(c.metricsCount ?? 0),
          certifications: c.certifications || [],
          reviewPlatforms: c.reviewPlatforms || []
        },
        martech: {
          detected: detectedTools,
          byCategory
        },
        seoGeo: {
          llmsTxtPresent: Boolean(c.llmsTxtPresent),
          sitemapPresent: true,
          jsonLdEntityTypes: c.jsonLdEntityTypes || [],
          avgTtfbMs: 400
        },
        exploitableWeaknesses: [],
        mustAvoidCliches: (raw.industryCliches || []).map((cl) => cl.phrase)
      };
    });
  }

  // Standard single xray-report.json format
  const domain = raw.meta?.domain || 'competitor.example';
  const detected = raw.martechIntelligence?.detected || [];
  const byCategory = raw.martechIntelligence?.byCategory || {};
  if (Object.keys(byCategory).length === 0 && detected.length > 0) {
    for (const t of detected) {
      if (!byCategory[t.category]) byCategory[t.category] = [];
      byCategory[t.category].push(t);
    }
  }

  return [
    {
      domain,
      origin: raw.meta?.origin || `https://${domain}`,
      homepageUrl: raw.positioning?.homepageUrl || `https://${domain}/`,
      scores: {
        copyStrengthScore: Number(raw.scores?.copyStrengthScore ?? 50),
        conversionArchitectureScore: Number(raw.scores?.conversionArchitectureScore ?? 50),
        seoGeoReadinessScore: Number(raw.scores?.seoGeoReadinessScore ?? 50),
        vulnerabilityScore: Number(raw.scores?.vulnerabilityScore ?? 50)
      },
      heroH1: raw.positioning?.heroH1 || null,
      heroSubheadline: raw.positioning?.heroSubheadline || null,
      heroPrimaryCta: raw.positioning?.heroPrimaryCta || null,
      copyMetrics: {
        avgFleschKincaid: Number(raw.copyIntelligence?.avgFleschKincaid ?? 0),
        youWeRatio: Number(raw.copyIntelligence?.youWeRatio ?? 0),
        slopDensityPer1kWords: Number(raw.copyIntelligence?.slopDensityPer1kWords ?? 0),
        topSlopPhrases: raw.copyIntelligence?.topSlopPhrases || [],
        faqCount: Number(raw.copyIntelligence?.faqCount ?? 0),
        corpusText: raw.copyIntelligence?.corpusText || [raw.positioning?.heroH1, raw.positioning?.heroSubheadline].filter(Boolean).join('. ')
      },
      conversionMetrics: {
        ctaCount: Number(raw.conversionIntelligence?.ctaCount ?? 0),
        lowFrictionCtaCount: Number(raw.conversionIntelligence?.lowFrictionCtaCount ?? 0),
        highFrictionCtaCount: Number(raw.conversionIntelligence?.highFrictionCtaCount ?? 0),
        avgFormFrictionIndex: Number(raw.conversionIntelligence?.avgFormFrictionIndex ?? 0),
        maxFormFrictionIndex: Number(raw.conversionIntelligence?.maxFormFrictionIndex ?? 0)
      },
      pricing: {
        hasTransparentPricing: Boolean(raw.pricingIntelligence?.hasTransparentPricing),
        isDemoGated: Boolean(raw.pricingIntelligence?.isDemoGated),
        minPrice: raw.pricingIntelligence?.minPrice ?? null,
        maxPrice: raw.pricingIntelligence?.maxPrice ?? null,
        tiers: raw.pricingIntelligence?.tiers || [],
        trials: raw.pricingIntelligence?.trials || [],
        guarantees: raw.pricingIntelligence?.guarantees || []
      },
      socialProof: {
        logosCount: (raw.socialProofIntelligence?.customerLogos || []).length,
        testimonialsCount: (raw.socialProofIntelligence?.testimonials || []).length,
        metricsCount: (raw.socialProofIntelligence?.numericMetrics || []).length,
        certifications: raw.socialProofIntelligence?.certifications || [],
        reviewPlatforms: raw.socialProofIntelligence?.reviewPlatforms || []
      },
      martech: {
        detected,
        byCategory
      },
      seoGeo: {
        llmsTxtPresent: Boolean(raw.seoGeoIntelligence?.llmsTxtPresent),
        sitemapPresent: Boolean(raw.seoGeoIntelligence?.sitemapPresent),
        jsonLdEntityTypes: raw.seoGeoIntelligence?.jsonLdEntityTypes || [],
        avgTtfbMs: Number(raw.meta?.avgTtfbMs ?? 450)
      },
      exploitableWeaknesses: raw.exploitableWeaknesses || [],
      mustAvoidCliches: (raw.copyIntelligence?.topSlopPhrases || []).map((s) => s.phrase)
    }
  ];
}

/**
 * Ingest 1-5 competitor X-Ray file paths or parsed report objects.
 * @param {Array<string|object>} inputs
 */
export function ingestXrayReports(inputs = []) {
  if (!Array.isArray(inputs) || inputs.length === 0) return [];
  const normalized = [];
  const seenDomains = new Set();

  for (const item of inputs) {
    let parsed;
    if (typeof item === 'string') {
      const abs = path.resolve(item);
      if (!fs.existsSync(abs)) {
        throw new Error(`Competitor X-Ray file not found: ${abs}`);
      }
      parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
    } else {
      parsed = item;
    }

    for (const comp of normalizeSingleXrayReport(parsed)) {
      if (!seenDomains.has(comp.domain)) {
        seenDomains.add(comp.domain);
        normalized.push(comp);
      }
      if (normalized.length >= 5) break;
    }
    if (normalized.length >= 5) break;
  }

  return normalized;
}
