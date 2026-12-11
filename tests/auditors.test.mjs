import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseHtml, findByTag, getTextContent } from '../src/scanner/html-parser.mjs';
import { scanLocalRepo } from '../src/scanner/local-repo-scanner.mjs';
import { auditConversionFunnel } from '../src/auditors/conversion-funnel-auditor.mjs';
import { auditCopyQuality, analyzeCopyText } from '../src/auditors/copy-quality-auditor.mjs';
import { auditSeoGeo } from '../src/auditors/seo-geo-auditor.mjs';
import { auditPerfMobile } from '../src/auditors/perf-mobile-auditor.mjs';
import { auditA11yTracking } from '../src/auditors/a11y-tracking-auditor.mjs';
import { verifyCopyOriginality } from '../src/auditors/originality-guard.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

function loadFixtureScan(dirName, options = {}) {
  const dir = path.join(FIXTURES_DIR, dirName);
  const pages = [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));
  for (const f of files) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const slug = f === 'index.html' ? '/' : `/${f}`;
    const bucket = f === 'index.html' ? 'homepage' : f.replace(/\.html$/, '');
    pages.push({
      url: `https://pulseflow.example${slug}`,
      finalUrl: `https://pulseflow.example${slug}`,
      bucket,
      status: 200,
      ok: true,
      ttfbMs: options.ttfbMs ?? 120,
      headers: options.headers ?? {},
      payloadBytes: Buffer.byteLength(html),
      html,
      root: parseHtml(html)
    });
  }
  const hasLlms = fs.existsSync(path.join(dir, 'llms.txt'));
  const hasRobots = fs.existsSync(path.join(dir, 'robots.txt'));
  const hasSitemap = fs.existsSync(path.join(dir, 'sitemap.xml'));
  return {
    meta: { entryUrl: 'https://pulseflow.example/', origin: 'https://pulseflow.example', domain: 'pulseflow.example' },
    siteFiles: {
      robots: { present: hasRobots, status: hasRobots ? 200 : 404 },
      sitemap: { present: hasSitemap, status: hasSitemap ? 200 : 404 },
      llmsTxt: { present: hasLlms, status: hasLlms ? 200 : 404 }
    },
    pages,
    linkCheck: options.linkCheck || { checkedCount: 2, brokenCount: 0, brokenCtaLinks: [], brokenNavLinks: [] }
  };
}

test('html-parser parses elements, entities, and line numbers cleanly', () => {
  const html = '<html>\n<head><title>A &amp; B</title></head>\n<body>\n<h1>Hello</h1>\n</body>\n</html>';
  const root = parseHtml(html);
  const title = findByTag(root, 'title')[0];
  const h1 = findByTag(root, 'h1')[0];
  assert.equal(getTextContent(title), 'A & B');
  assert.equal(h1.line, 4);
});

test('local-repo-scanner indexes TSX & HTML elements with exact file:line coordinates', () => {
  const repo = scanLocalRepo(path.join(FIXTURES_DIR, 'mock-local-repo'));
  assert.ok(repo.filesScanned >= 4);
  const h1Hits = repo.findBestMatches('h1', 'Unleash Seamless');
  assert.equal(h1Hits[0].filePath, 'src/components/Hero.tsx');
  assert.equal(h1Hits[0].lineNumber, 6);

  const formHits = repo.findBestMatches('form', 'Submit');
  assert.equal(formHits[0].filePath, 'src/components/LeadForm.tsx');
  assert.equal(formHits[0].lineNumber, 6);

  const pricingHits = repo.findBestMatches('pricing', 'pricing');
  assert.equal(pricingHits[0].filePath, 'src/components/PricingSection.tsx');
  assert.equal(pricingHits[0].lineNumber, 5);
});

test('conversion-funnel-auditor catches broken CTA links, form friction, demo-gated pricing & low proof on before site', () => {
  const scan = loadFixtureScan('mock-own-site-before', {
    linkCheck: {
      checkedCount: 3,
      brokenCount: 1,
      brokenCtaLinks: [
        { url: 'https://pulseflow.example/start-trial', label: 'Get Started', sourcePage: 'https://pulseflow.example/', status: 404, health: 'broken', isCta: true }
      ],
      brokenNavLinks: []
    }
  });
  const res = auditConversionFunnel(scan);
  assert.ok(res.score < 10, `Expected low conversion score on flawed site, got ${res.score}`);
  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has('broken-cta-link-404'));
  assert.ok(ids.has('high-friction-form'));
  assert.ok(ids.has('missing-pricing-transparency'));
  assert.ok(ids.has('missing-risk-reversal'));
});

test('copy-quality-auditor catches AI-slop clichés, vendor-centric pronouns, and scores upgraded copy strongly', async () => {
  const sloppyRes = await auditCopyQuality(loadFixtureScan('mock-own-site-before'), { audience: 'b2b' });
  assert.ok(sloppyRes.slopHits.length >= 8, `Expected >=8 slop hits, got ${sloppyRes.slopHits.length}`);
  assert.ok(sloppyRes.croLintScore < 50, `Expected sloppy croLintScore < 50, got ${sloppyRes.croLintScore}`);

  const cleanRes = await auditCopyQuality(loadFixtureScan('mock-own-site-after'), { audience: 'b2b' });
  assert.equal(cleanRes.slopHits.length, 0);
  assert.ok(cleanRes.croLintScore >= 85, `Expected clean croLintScore >= 85, got ${cleanRes.croLintScore}`);

  // Verify analyzeCopyText audience calibration works deterministically
  const techAnalysis = analyzeCopyText(
    'You inspect telemetry payloads across distributed microservices to trim API latency by 42% in 10 minutes. Start Free 14-Day Trial with 30-day money-back guarantee.',
    { audience: 'technical', ctaLabels: ['Start Free 14-Day Trial'] }
  );
  assert.equal(techAnalysis.audience, 'technical');
  assert.ok(techAnalysis.score >= 80);
});

test('seo-geo-auditor detects missing llms.txt & JSON-LD before, and full compliance after', () => {
  const beforeSeo = auditSeoGeo(loadFixtureScan('mock-own-site-before'));
  assert.ok(beforeSeo.score < 6);
  const beforeIds = new Set(beforeSeo.findings.map((f) => f.id));
  assert.ok(beforeIds.has('missing-llms-txt'));
  assert.ok(beforeIds.has('missing-or-invalid-json-ld'));
  assert.ok(beforeIds.has('missing-image-alt-attributes'));

  const afterSeo = auditSeoGeo(loadFixtureScan('mock-own-site-after'));
  assert.ok(afterSeo.score >= 13.5, `Expected upgraded SEO/GEO >= 13.5/15, got ${afterSeo.score}`);
  assert.deepEqual(afterSeo.metrics.jsonLdEntityTypes.sort(), ['FAQPage', 'Organization', 'SoftwareApplication', 'WebSite']);
});

test('perf-mobile-auditor flags missing viewport, blocking scripts, CLS images & missing security headers', () => {
  const beforePerf = auditPerfMobile(loadFixtureScan('mock-own-site-before', { ttfbMs: 1400 }));
  assert.ok(beforePerf.score < 4);
  const ids = new Set(beforePerf.findings.map((f) => f.id));
  assert.ok(ids.has('missing-mobile-viewport'));
  assert.ok(ids.has('slow-ttfb-latency'));
  assert.ok(ids.has('render-blocking-head-scripts'));
  assert.ok(ids.has('unoptimized-image-cls-and-lazy'));
  assert.ok(ids.has('missing-security-headers'));

  const afterPerf = auditPerfMobile(
    loadFixtureScan('mock-own-site-after', {
      ttfbMs: 85,
      headers: {
        'strict-transport-security': 'max-age=31536000',
        'content-security-policy': "default-src 'self'",
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff'
      }
    })
  );
  assert.equal(afterPerf.score, 10);
});

test('a11y-tracking-auditor catches unlabeled inputs, skipped headings, missing analytics & UTM fields', () => {
  const beforeA11y = auditA11yTracking(loadFixtureScan('mock-own-site-before'));
  assert.ok(beforeA11y.score < 3);
  const ids = new Set(beforeA11y.findings.map((f) => f.id));
  assert.ok(ids.has('unlabeled-form-inputs'));
  assert.ok(ids.has('missing-html-lang'));
  assert.ok(ids.has('missing-core-analytics'));
  assert.ok(ids.has('missing-utm-attribution-fields'));

  const afterA11y = auditA11yTracking(loadFixtureScan('mock-own-site-after'));
  assert.equal(afterA11y.score, 10);
});

test('originality-guard enforces < 5% 5-gram overlap and catches copied 8-gram spans', () => {
  const rivalCorpus = [
    'Spot funnel drop-offs across your checkout pages and replay real user friction sessions without manual engineering sprints.'
  ];
  const uniqueDraft = 'Cut B2B signup drop-off by fixing dead CTA buttons and stripping long phone gates in 15 minutes.';
  const passRes = verifyCopyOriginality({ draftText: uniqueDraft, competitorTexts: rivalCorpus, maxOverlapPct: 5 });
  assert.equal(passRes.pass, true);
  assert.equal(passRes.eightGramMatchCount, 0);

  const copiedDraft = 'Our platform lets you spot funnel drop-offs across your checkout pages and replay real user friction sessions fast.';
  const failRes = verifyCopyOriginality({ draftText: copiedDraft, competitorTexts: rivalCorpus, maxOverlapPct: 5 });
  assert.equal(failRes.pass, false);
  assert.ok(failRes.eightGramMatchCount >= 1);
});
