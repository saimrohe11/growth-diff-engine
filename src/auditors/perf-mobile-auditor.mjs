/**
 * Pillar 4: Performance, Core Web Vitals & Mobile Security Auditor (10 pts).
 * Audits TTFB latency, mobile viewport meta, render-blocking head scripts,
 * unoptimized <img> attributes (width/height CLS risk & below-the-fold lazy loading),
 * inline <style>/<script> payload bloat, and HTTP security headers.
 */

import {
  parseHtml,
  findByTag,
  getAttr,
  getRawText,
  hasAncestorTag
} from '../scanner/html-parser.mjs';

const SECURITY_HEADERS = [
  { key: 'strict-transport-security', label: 'Strict-Transport-Security (HSTS)' },
  { key: 'content-security-policy', label: 'Content-Security-Policy (CSP)' },
  { key: 'x-frame-options', label: 'X-Frame-Options' },
  { key: 'x-content-type-options', label: 'X-Content-Type-Options' }
];

function inspectPagePerf(page) {
  const root = page.root || parseHtml(page.html || '');
  const pageUrl = page.finalUrl || page.url;

  const metaViewport = findByTag(root, 'meta').some(
    (m) => (getAttr(m, 'name') || '').toLowerCase() === 'viewport' && /width\s*=\s*device-width/i.test(getAttr(m, 'content') || '')
  );

  // Render-blocking <script src="..."> inside <head> without defer/async/type="module"
  const blockingHeadScripts = [];
  for (const script of findByTag(root, 'script')) {
    const src = getAttr(script, 'src');
    if (!src) continue;
    const type = (getAttr(script, 'type') || '').toLowerCase();
    const hasDefer = getAttr(script, 'defer') !== null;
    const hasAsync = getAttr(script, 'async') !== null;
    if (hasAncestorTag(script, 'head') && !hasDefer && !hasAsync && type !== 'module') {
      blockingHeadScripts.push({ src, line: script.line || 1 });
    }
  }

  // Image CLS (missing width/height) and lazy-loading below-the-fold
  const imgs = findByTag(root, 'img');
  const imgsMissingDims = [];
  const imgsMissingLazy = [];
  imgs.forEach((img, idx) => {
    const src = getAttr(img, 'src') || `img#${idx + 1}`;
    const hasW = getAttr(img, 'width') !== null;
    const hasH = getAttr(img, 'height') !== null;
    if (!hasW || !hasH) {
      imgsMissingDims.push({ src, line: img.line || 1 });
    }
    const inHeader = hasAncestorTag(img, 'header');
    const belowFoldCandidate = idx >= 1 && !inHeader;
    const loading = (getAttr(img, 'loading') || '').toLowerCase();
    if (belowFoldCandidate && loading !== 'lazy') {
      imgsMissingLazy.push({ src, line: img.line || 1 });
    }
  });

  // Inline <style> / <script> bloat
  let inlineBytes = 0;
  for (const node of findByTag(root, ['style', 'script'])) {
    if (node.tag === 'script' && getAttr(node, 'src')) continue;
    if ((getAttr(node, 'type') || '').toLowerCase() === 'application/ld+json') continue;
    inlineBytes += Buffer.byteLength(getRawText(node), 'utf8');
  }

  const headers = page.headers || {};
  const presentSecurityHeaders = SECURITY_HEADERS.filter((h) => Boolean(headers[h.key])).map((h) => h.key);
  const missingSecurityHeaders = SECURITY_HEADERS.filter((h) => !headers[h.key]).map((h) => h.label);

  return {
    url: pageUrl,
    ttfbMs: page.ttfbMs || 0,
    payloadBytes: page.payloadBytes || 0,
    metaViewport,
    blockingHeadScripts,
    totalImages: imgs.length,
    imgsMissingDims,
    imgsMissingLazy,
    inlineBytes,
    presentSecurityHeaders,
    missingSecurityHeaders
  };
}

/**
 * Run Performance, Mobile & Security Headers Audit (10 pts max).
 * @param {any} siteScan
 */
export function auditPerfMobile(siteScan) {
  const okPages = (siteScan.pages || []).filter((p) => p.ok);
  const inspected = okPages.map(inspectPagePerf);
  const homePerf = inspected[0] || null;
  const homeUrl = homePerf?.url || siteScan.meta?.entryUrl || '';

  const avgTtfbMs =
    inspected.length > 0 ? Math.round(inspected.reduce((s, p) => s + p.ttfbMs, 0) / inspected.length) : 0;
  const maxTtfbMs = inspected.length > 0 ? Math.max(...inspected.map((p) => p.ttfbMs)) : 0;

  const hasViewportAll = inspected.length > 0 && inspected.every((p) => p.metaViewport);
  const totalBlockingScripts = inspected.reduce((s, p) => s + p.blockingHeadScripts.length, 0);
  const totalImgsMissingDims = inspected.reduce((s, p) => s + p.imgsMissingDims.length, 0);
  const totalImgsMissingLazy = inspected.reduce((s, p) => s + p.imgsMissingLazy.length, 0);
  const maxInlineBytes = inspected.length > 0 ? Math.max(...inspected.map((p) => p.inlineBytes)) : 0;
  const secHeaderCount = homePerf ? homePerf.presentSecurityHeaders.length : 0;

  // Score out of 10 pts
  let points = 0;

  // 1. TTFB (2.5 pts)
  if (avgTtfbMs <= 500) points += 2.5;
  else if (avgTtfbMs <= 1200) points += 1.5;
  else points += 0.25;

  // 2. Mobile Viewport (2.0 pts)
  if (hasViewportAll) points += 2.0;

  // 3. Render-blocking head scripts (2.0 pts)
  if (totalBlockingScripts === 0) points += 2.0;
  else points += Math.max(0, 2.0 - totalBlockingScripts * 0.75);

  // 4. Image CLS width/height & lazy-load (1.5 pts)
  if (totalImgsMissingDims === 0 && totalImgsMissingLazy === 0) points += 1.5;
  else if (totalImgsMissingDims === 0 || totalImgsMissingLazy === 0) points += 0.75;

  // 5. Inline payload + security headers (2.0 pts)
  if (maxInlineBytes <= 45000) points += 0.75;
  points += Number(((secHeaderCount / SECURITY_HEADERS.length) * 1.25).toFixed(2));

  const score = Number(Math.max(0, Math.min(10, points)).toFixed(1));
  const findings = [];

  if (!hasViewportAll) {
    const missingPage = inspected.find((p) => !p.metaViewport);
    findings.push({
      id: 'missing-mobile-viewport',
      pillar: 'perf_mobile',
      title: 'Add responsive <meta name="viewport"> tag for mobile conversion parity',
      severity: 'critical',
      evidenceSnippet: `<meta name="viewport" content="width=device-width, initial-scale=1"> missing on ${missingPage?.url || homeUrl}`,
      sourceUrl: missingPage?.url || homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Insert <meta name="viewport" content="width=device-width, initial-scale=1"> inside <head> across all layout templates.',
      qaCheck: 'Every HTML page serves <meta name="viewport" content="width=device-width, initial-scale=1">.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  if (avgTtfbMs > 500) {
    findings.push({
      id: 'slow-ttfb-latency',
      pillar: 'perf_mobile',
      title: `Reduce server TTFB from ${avgTtfbMs}ms to < 500ms`,
      severity: avgTtfbMs > 1200 ? 'critical' : 'high',
      evidenceSnippet: `Average TTFB: ${avgTtfbMs}ms (Max: ${maxTtfbMs}ms)`,
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Enable edge CDN HTML caching, stale-while-revalidate headers, or pre-rendered static landing pages.',
      qaCheck: 'Average server TTFB measures <= 500ms.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: avgTtfbMs > 1200,
      effort: 'Medium'
    });
  }

  if (totalBlockingScripts > 0) {
    const sample = inspected.find((p) => p.blockingHeadScripts.length > 0);
    findings.push({
      id: 'render-blocking-head-scripts',
      pillar: 'perf_mobile',
      title: `Defer ${totalBlockingScripts} render-blocking <script> tag(s) in <head>`,
      severity: 'high',
      evidenceSnippet: sample.blockingHeadScripts.slice(0, 3).map((s) => `<script src="${s.src}">`).join(', '),
      sourceUrl: sample.url,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Add `defer` or `async` (or `type="module"`) to non-critical scripts inside <head> so First Contentful Paint is unblocked.',
      qaCheck: 'Zero synchronous render-blocking <script src> tags inside <head>.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (totalImgsMissingDims > 0 || totalImgsMissingLazy > 0) {
    const sample = inspected.find((p) => p.imgsMissingDims.length > 0 || p.imgsMissingLazy.length > 0);
    findings.push({
      id: 'unoptimized-image-cls-and-lazy',
      pillar: 'perf_mobile',
      title: `Add explicit width/height (${totalImgsMissingDims} img) & loading="lazy" (${totalImgsMissingLazy} below-fold img)`,
      severity: 'medium',
      evidenceSnippet: `${totalImgsMissingDims} image(s) missing width/height (CLS risk); ${totalImgsMissingLazy} below-fold image(s) missing loading="lazy"`,
      sourceUrl: sample?.url || homeUrl,
      localElementHint: 'img',
      localTextHint: '',
      recommendedFix: 'Set explicit width/height attributes on all <img> tags to prevent layout shift and add loading="lazy" decoding="async" to below-the-fold images.',
      qaCheck: 'Every <img> declares width/height and below-fold images declare loading="lazy".',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (maxInlineBytes > 50000) {
    findings.push({
      id: 'inline-payload-bloat',
      pillar: 'perf_mobile',
      title: `Trim oversized inline CSS/JS payload (${Math.round(maxInlineBytes / 1024)} KB)`,
      severity: 'medium',
      evidenceSnippet: `Inline <style>/<script> size reached ${maxInlineBytes} bytes (threshold 50,000 bytes).`,
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Externalize non-critical CSS/JS bundles with cache-control headers instead of inlining large blocks into initial HTML.',
      qaCheck: 'Inline <style>/<script> bytes stay under 50 KB per page.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Medium'
    });
  }

  if (homePerf && homePerf.missingSecurityHeaders.length >= 2) {
    findings.push({
      id: 'missing-security-headers',
      pillar: 'perf_mobile',
      title: `Harden ${homePerf.missingSecurityHeaders.length} missing HTTP security response headers`,
      severity: 'medium',
      evidenceSnippet: `Missing: ${homePerf.missingSecurityHeaders.join(', ')}`,
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Configure CDN/reverse-proxy response headers for HSTS, Content-Security-Policy, X-Frame-Options: DENY, and X-Content-Type-Options: nosniff.',
      qaCheck: 'All 4 core HTTP security headers present on document responses.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  return {
    pillar: 'perf_mobile',
    label: 'Performance, Mobile & Security',
    score,
    maxScore: 10,
    metrics: {
      avgTtfbMs,
      maxTtfbMs,
      hasViewportAll,
      totalBlockingScripts,
      totalImgsMissingDims,
      totalImgsMissingLazy,
      maxInlineBytes,
      presentSecurityHeaders: homePerf?.presentSecurityHeaders || [],
      missingSecurityHeaders: homePerf?.missingSecurityHeaders || []
    },
    findings
  };
}
