import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseHtml } from '../src/scanner/html-parser.mjs';
import { scanLocalRepo } from '../src/scanner/local-repo-scanner.mjs';
import { ingestXrayReports } from '../src/fusion/xray-ingestor.mjs';
import { synthesizeChangePlan } from '../src/fusion/change-plan-synthesizer.mjs';
import { computeModeledRevenueImpact } from '../src/fusion/priority-and-roi-engine.mjs';
import { generateTechnicalPatches } from '../src/generators/technical-patch-generator.mjs';
import { generateCroRewriteBriefs } from '../src/generators/cro-rewrite-brief-generator.mjs';
import { generateAbTestRoadmap } from '../src/generators/ab-roadmap-generator.mjs';
import { generateGithubIssues } from '../src/generators/github-issues-generator.mjs';
import { escapeHtml } from '../src/reporters/html-dashboard-report.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

function makeBeforeScan() {
  const dir = path.join(FIXTURES_DIR, 'mock-own-site-before');
  const indexHtml = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const pricingHtml = fs.readFileSync(path.join(dir, 'pricing.html'), 'utf8');
  return {
    meta: { entryUrl: 'https://pulseflow.example/', origin: 'https://pulseflow.example', domain: 'pulseflow.example' },
    siteFiles: {
      robots: { present: true, status: 200 },
      sitemap: { present: false, status: 404 },
      llmsTxt: { present: false, status: 404 }
    },
    pages: [
      { url: 'https://pulseflow.example/', finalUrl: 'https://pulseflow.example/', bucket: 'homepage', status: 200, ok: true, ttfbMs: 750, headers: {}, payloadBytes: 2400, html: indexHtml, root: parseHtml(indexHtml) },
      { url: 'https://pulseflow.example/pricing.html', finalUrl: 'https://pulseflow.example/pricing.html', bucket: 'pricing', status: 200, ok: true, ttfbMs: 720, headers: {}, payloadBytes: 600, html: pricingHtml, root: parseHtml(pricingHtml) }
    ],
    linkCheck: {
      checkedCount: 2,
      brokenCount: 1,
      brokenCtaLinks: [{ url: 'https://pulseflow.example/start-trial', label: 'Get Started', sourcePage: 'https://pulseflow.example/', status: 404, health: 'broken', isCta: true }],
      brokenNavLinks: []
    }
  };
}

test('xray-ingestor normalizes single xray-report.json, battlecard.json, and cro-handoff.json formats', () => {
  const single = ingestXrayReports([path.join(FIXTURES_DIR, 'mock-competitor-xray.json')]);
  assert.equal(single.length, 1);
  assert.equal(single[0].domain, 'rivalpulse.example');
  assert.equal(single[0].scores.copyStrengthScore, 68);

  const syntheticBattlecard = {
    strategicVerdict: { mostVulnerableDomain: 'a.example' },
    competitors: [
      { domain: 'a.example', scores: { copyStrengthScore: 50, conversionArchitectureScore: 45, seoGeoReadinessScore: 60, vulnerabilityScore: 55 }, pricingIntelligence: {}, trials: [], guarantees: [], certifications: [] },
      { domain: 'b.example', scores: { copyStrengthScore: 72, conversionArchitectureScore: 70, seoGeoReadinessScore: 75, vulnerabilityScore: 30 }, trials: [], guarantees: [], certifications: [] }
    ],
    martechOverlap: [],
    industryCliches: []
  };
  const bc = ingestXrayReports([syntheticBattlecard]);
  assert.equal(bc.length, 2);
  assert.equal(bc[1].domain, 'b.example');

  const syntheticHandoff = {
    bridgeTarget: 'saimrohe11/cro-content-writer',
    competitorClaims: [{ domain: 'c.example', heroH1: 'C Title', copyStrengthScore: 60, conversionScore: 55 }],
    mustAvoidCliches: ['seamless']
  };
  const handoff = ingestXrayReports([syntheticHandoff]);
  assert.equal(handoff.length, 1);
  assert.deepEqual(handoff[0].mustAvoidCliches, ['seamless']);
});

test('competitive diff mode vs standalone mode weight calibration & 12-dimension matrix', async () => {
  const siteScan = makeBeforeScan();
  const localRepo = scanLocalRepo(path.join(FIXTURES_DIR, 'mock-local-repo'));
  const competitors = ingestXrayReports([path.join(FIXTURES_DIR, 'mock-competitor-xray.json')]);

  const diffPlan = await synthesizeChangePlan({
    siteScan,
    localRepoIndex: localRepo,
    competitors,
    traffic: 12000,
    cvr: 1.6,
    aov: 110
  });

  assert.equal(diffPlan.mode, 'competitive_diff');
  assert.equal(diffPlan.competitiveDiff.dimensions.length, 12);
  assert.ok(diffPlan.competitiveDiff.summary.loses >= 6);
  assert.ok(diffPlan.competitiveDiff.whiteSpaceOpportunities.some((w) => w.area.includes('Guarantee')));
  assert.ok(diffPlan.changes[0].priority === 'P0');
  assert.ok(diffPlan.changes.some((c) => c.localRefs.length > 0));
  assert.ok(diffPlan.roiModel.isModeledEstimate === true);
  assert.match(diffPlan.roiModel.disclaimer, /Modeled Estimates/);

  const standalonePlan = await synthesizeChangePlan({ siteScan });
  assert.equal(standalonePlan.mode, 'standalone');
  const compPillar = standalonePlan.scorecard.pillarBreakdown.find((p) => p.id === 'competitive');
  assert.equal(compPillar.status, 'standalone_redistributed');
  const convPillar = standalonePlan.scorecard.pillarBreakdown.find((p) => p.id === 'conversion');
  assert.equal(convPillar.weightedMax, 32.5);
  assert.equal(standalonePlan.roiModel, null);
});

test('priority-and-roi-engine computes transparent Modeled Estimates or null when inputs missing', () => {
  assert.equal(computeModeledRevenueImpact({ traffic: 10000 }), null);
  const roi = computeModeledRevenueImpact({ traffic: 10000, cvr: 2.0, aov: 100 });
  assert.equal(roi.baseline.monthlyRevenue, 20000);
  assert.equal(roi.scenarios[0].monthlyRevenueDelta, 1600);
  assert.equal(roi.scenarios[1].monthlyRevenueDelta, 3600);
  assert.equal(roi.scenarios[2].monthlyRevenueDelta, 6000);
});

test('all 5 auto-generated fix artifacts & rewrite briefs are valid and XSS-safe', async () => {
  const siteScan = makeBeforeScan();
  const localRepo = scanLocalRepo(path.join(FIXTURES_DIR, 'mock-local-repo'));
  const competitors = ingestXrayReports([path.join(FIXTURES_DIR, 'mock-competitor-xray.json')]);
  const patchPlan = await synthesizeChangePlan({ siteScan, localRepoIndex: localRepo, competitors });

  const tech = generateTechnicalPatches(patchPlan, siteScan);
  assert.match(tech.llmsTxt, /^# PulseFlow/m);
  assert.match(tech.llmsTxt, /https:\/\/pulseflow\.example\/pricing\.html/);
  const parsedJsonLd = JSON.parse(tech.schemaJsonLd);
  assert.equal(parsedJsonLd['@context'], 'https://schema.org');
  assert.ok(Array.isArray(parsedJsonLd['@graph']) && parsedJsonLd['@graph'].length >= 3);
  assert.match(tech.metaTagsHtml, /<meta name="viewport"/);
  assert.match(tech.metaTagsHtml, /<link rel="canonical"/);

  const briefs = generateCroRewriteBriefs(patchPlan);
  assert.equal(briefs.length, 5);
  assert.ok(briefs[0].croContentWriterPrompt.includes('cro-content-writer'));

  const roadmap = generateAbTestRoadmap(patchPlan);
  assert.equal(roadmap.experiments.length, 5);
  assert.match(roadmap.markdown, /Experiment #1/);

  const issues = generateGithubIssues(patchPlan);
  assert.ok(issues.length >= 6);
  assert.ok(issues[0].labels.includes('priority:P0'));
  assert.ok(issues.some((i) => i.localFiles.length > 0));

  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});
