/**
 * Master Change Plan Synthesizer.
 * Fuses all 6 auditors + competitive diff + local file:line index + PXL/ROI engine
 * into a unified, deduplicated patch-plan.json ready for reporters and verification.
 */

import { auditConversionFunnel } from '../auditors/conversion-funnel-auditor.mjs';
import { auditCopyQuality } from '../auditors/copy-quality-auditor.mjs';
import { auditSeoGeo } from '../auditors/seo-geo-auditor.mjs';
import { auditPerfMobile } from '../auditors/perf-mobile-auditor.mjs';
import { auditA11yTracking } from '../auditors/a11y-tracking-auditor.mjs';
import { computeCompetitiveDiff } from './competitive-diff-engine.mjs';
import { scoreFindingPxl, computeModeledRevenueImpact } from './priority-and-roi-engine.mjs';

export function computeLetterGrade(score) {
  if (score >= 90) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'F';
}

function deduplicateFindings(rawFindings) {
  const seen = new Map();
  const severityRank = { critical: 0, high: 1, medium: 2, low: 3 };

  for (const f of rawFindings) {
    const key = f.id;
    const prev = seen.get(key);
    if (!prev || (severityRank[f.severity] ?? 9) < (severityRank[prev.severity] ?? 9)) {
      seen.set(key, f);
    }
  }

  // Drop redundant competitive-gap-* wrappers when a primary auditor already emitted the exact root finding
  const primaryIds = new Set(Array.from(seen.keys()).filter((id) => !id.startsWith('competitive-gap-')));
  const overlapMap = {
    'competitive-gap-cta-health': (ids) => [...ids].some((id) => id.startsWith('broken-cta-link') || id === 'generic-high-friction-ctas'),
    'competitive-gap-form-friction': (ids) => ids.has('high-friction-form'),
    'competitive-gap-copy-quality': (ids) => ids.has('ai-slop-cliches') || ids.has('vendor-centric-pronoun-ratio'),
    'competitive-gap-pricing-transparency': (ids) => ids.has('missing-pricing-transparency'),
    'competitive-gap-risk-reversal': (ids) => ids.has('missing-risk-reversal')
  };

  for (const [compId, hasPrimary] of Object.entries(overlapMap)) {
    if (seen.has(compId) && hasPrimary(primaryIds)) {
      seen.delete(compId);
    }
  }

  return Array.from(seen.values());
}

/**
 * Synthesize complete audit & competitive diff into a master patch plan.
 * @param {{
 *   siteScan: any,
 *   localRepoIndex?: any,
 *   competitors?: any[],
 *   audience?: string,
 *   croWriterPath?: string,
 *   traffic?: number,
 *   cvr?: number,
 *   aov?: number
 * }} params
 */
export async function synthesizeChangePlan({
  siteScan,
  localRepoIndex = null,
  competitors = [],
  audience = 'b2b',
  croWriterPath = null,
  traffic = null,
  cvr = null,
  aov = null
}) {
  const conversionAudit = auditConversionFunnel(siteScan);
  const copyAudit = await auditCopyQuality(siteScan, { audience, croWriterPath });
  const seoGeoAudit = auditSeoGeo(siteScan);
  const perfAudit = auditPerfMobile(siteScan);
  const a11yTrackingAudit = auditA11yTracking(siteScan);

  const competitiveDiff = computeCompetitiveDiff({
    siteScan,
    conversionAudit,
    copyAudit,
    seoGeoAudit,
    perfAudit,
    a11yTrackingAudit,
    competitors
  });

  const isCompetitive = competitiveDiff.mode === 'competitive_diff';

  // Weight calibration:
  // Competitive mode: Conv 25 + Copy 25 + SEO 15 + Perf 10 + A11y/Track 10 + CompDiff 15 = 100
  // Standalone mode: redistribute 15 pts proportionally across Conv & Copy -> Conv 32.5 + Copy 32.5 + SEO 15 + Perf 10 + A11y/Track 10 = 100
  const convWeighted = isCompetitive
    ? conversionAudit.score
    : Number(((conversionAudit.score / 25) * 32.5).toFixed(1));
  const copyWeighted = isCompetitive
    ? copyAudit.score
    : Number(((copyAudit.score / 25) * 32.5).toFixed(1));
  const seoWeighted = seoGeoAudit.score;
  const perfWeighted = perfAudit.score;
  const a11yWeighted = a11yTrackingAudit.score;
  const compWeighted = isCompetitive ? competitiveDiff.score : 0;

  const overallScore = Math.min(
    100,
    Math.max(0, Math.round(convWeighted + copyWeighted + seoWeighted + perfWeighted + a11yWeighted + compWeighted))
  );
  const overallGrade = computeLetterGrade(overallScore);

  const pillarBreakdown = [
    {
      id: 'conversion',
      label: conversionAudit.label,
      rawScore: conversionAudit.score,
      rawMax: 25,
      weightedScore: convWeighted,
      weightedMax: isCompetitive ? 25 : 32.5
    },
    {
      id: 'copy',
      label: copyAudit.label,
      rawScore: copyAudit.score,
      rawMax: 25,
      weightedScore: copyWeighted,
      weightedMax: isCompetitive ? 25 : 32.5
    },
    {
      id: 'seo_geo',
      label: seoGeoAudit.label,
      rawScore: seoGeoAudit.score,
      rawMax: 15,
      weightedScore: seoWeighted,
      weightedMax: 15
    },
    {
      id: 'perf_mobile',
      label: perfAudit.label,
      rawScore: perfAudit.score,
      rawMax: 10,
      weightedScore: perfWeighted,
      weightedMax: 10
    },
    {
      id: 'a11y_tracking',
      label: a11yTrackingAudit.label,
      rawScore: a11yTrackingAudit.score,
      rawMax: 10,
      weightedScore: a11yWeighted,
      weightedMax: 10
    },
    {
      id: 'competitive',
      label: 'Competitive Positioning Delta',
      rawScore: isCompetitive ? competitiveDiff.score : null,
      rawMax: isCompetitive ? 15 : 0,
      weightedScore: isCompetitive ? compWeighted : null,
      weightedMax: isCompetitive ? 15 : 0,
      status: isCompetitive ? 'active' : 'standalone_redistributed'
    }
  ];

  // Combine & deduplicate findings
  const combinedRaw = [
    ...conversionAudit.findings,
    ...copyAudit.findings,
    ...seoGeoAudit.findings,
    ...perfAudit.findings,
    ...a11yTrackingAudit.findings,
    ...competitiveDiff.findings
  ];

  const deduped = deduplicateFindings(combinedRaw);

  // Score with PXL, attach local file:line hits & rival benchmarks
  const leadRival = competitors[0] || null;
  const prioritized = deduped
    .map((finding) => {
      const scored = scoreFindingPxl(finding, competitiveDiff);
      const localRefs =
        localRepoIndex && typeof localRepoIndex.findBestMatches === 'function'
          ? localRepoIndex.findBestMatches(finding.localElementHint || 'h1', finding.localTextHint || '', 2)
          : [];

      let rivalBenchmark = 'Standalone audit (no X-Ray file supplied)';
      if (leadRival) {
        if (finding.pillar === 'copy') {
          rivalBenchmark = `${leadRival.domain} Copy ${leadRival.scores.copyStrengthScore}/100 (you:we ${leadRival.copyMetrics.youWeRatio}:1)`;
        } else if (finding.id.includes('form')) {
          rivalBenchmark = `${leadRival.domain} Form Friction ${leadRival.conversionMetrics.maxFormFrictionIndex}/100`;
        } else if (finding.id.includes('pricing') || finding.id.includes('risk-reversal')) {
          rivalBenchmark = `${leadRival.domain} Transparent Pricing: ${leadRival.pricing.hasTransparentPricing ? 'Yes' : 'No'} | Guarantees: ${leadRival.pricing.guarantees.length}`;
        } else if (finding.id.includes('llms-txt') || finding.id.includes('json-ld')) {
          rivalBenchmark = `${leadRival.domain} llms.txt: ${leadRival.seoGeo.llmsTxtPresent ? 'Yes' : 'No'} | Schemas: ${leadRival.seoGeo.jsonLdEntityTypes.length}`;
        } else if (finding.pillar === 'competitive') {
          rivalBenchmark = finding.evidenceSnippet;
        } else {
          rivalBenchmark = `${leadRival.domain} Conv ${leadRival.scores.conversionArchitectureScore}/100 | SEO/GEO ${leadRival.scores.seoGeoReadinessScore}/100`;
        }
      }

      return {
        ...scored,
        localRefs,
        rivalBenchmark
      };
    })
    .sort((a, b) => {
      const tierOrder = { P0: 0, P1: 1, P2: 2, P3: 3 };
      const diffTier = (tierOrder[a.priority] ?? 9) - (tierOrder[b.priority] ?? 9);
      if (diffTier !== 0) return diffTier;
      return b.pxlScore - a.pxlScore;
    })
    .map((item, idx) => ({
      ticketId: `CHG-${String(idx + 1).padStart(2, '0')}`,
      ...item
    }));

  const roiModel = computeModeledRevenueImpact({ traffic, cvr, aov });

  const priorityCounts = {
    P0: prioritized.filter((c) => c.priority === 'P0').length,
    P1: prioritized.filter((c) => c.priority === 'P1').length,
    P2: prioritized.filter((c) => c.priority === 'P2').length,
    P3: prioritized.filter((c) => c.priority === 'P3').length
  };

  return {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    mode: competitiveDiff.mode,
    target: {
      entryUrl: siteScan.meta?.entryUrl || '',
      origin: siteScan.meta?.origin || '',
      domain: siteScan.meta?.domain || '',
      pagesCrawled: (siteScan.pages || []).length,
      pagesSucceeded: (siteScan.pages || []).filter((p) => p.ok).length,
      localRepoDir: localRepoIndex?.scannedDir || null,
      localFilesIndexed: localRepoIndex?.filesScanned || 0
    },
    scorecard: {
      overallScore,
      overallGrade,
      pillarBreakdown,
      priorityCounts,
      totalFindings: prioritized.length
    },
    roiModel,
    audits: {
      conversion: {
        score: conversionAudit.score,
        maxScore: 25,
        subscores: conversionAudit.subscores,
        metrics: conversionAudit.metrics
      },
      copy: {
        score: copyAudit.score,
        maxScore: 25,
        croLintScore: copyAudit.croLintScore,
        audience: copyAudit.audience,
        croWriterBridge: copyAudit.croWriterBridge,
        subscores: copyAudit.subscores,
        stats: copyAudit.stats,
        slopHits: copyAudit.slopHits,
        sections: copyAudit.sections
      },
      seoGeo: {
        score: seoGeoAudit.score,
        maxScore: 15,
        metrics: seoGeoAudit.metrics
      },
      perfMobile: {
        score: perfAudit.score,
        maxScore: 10,
        metrics: perfAudit.metrics
      },
      a11yTracking: {
        score: a11yTrackingAudit.score,
        maxScore: 10,
        subscores: a11yTrackingAudit.subscores,
        metrics: a11yTrackingAudit.metrics
      }
    },
    competitiveDiff: {
      ...competitiveDiff,
      competitorsSummary: competitors.map((c) => ({
        domain: c.domain,
        scores: c.scores,
        heroH1: c.heroH1,
        heroPrimaryCta: c.heroPrimaryCta
      }))
    },
    changes: prioritized
  };
}
