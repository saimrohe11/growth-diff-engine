/**
 * Pillar 3: SEO & GEO (AI-Search Readiness) Auditor (15 pts).
 * Checks <title> (30-60 chars), meta description (120-160 chars), canonical, OpenGraph,
 * Twitter Card, single H1 rule, image alt coverage %, JSON-LD @graph validity & schema richness,
 * robots.txt, sitemap.xml, and /llms.txt readiness.
 */

import {
  parseHtml,
  findByTag,
  getAttr,
  getTextContent,
  getRawText,
  resolveUrl
} from '../scanner/html-parser.mjs';

function extractJsonLdFromPage(root) {
  const schemas = [];
  const entityTypes = [];
  let parseErrors = 0;

  for (const script of findByTag(root, 'script')) {
    if ((getAttr(script, 'type') || '').toLowerCase() !== 'application/ld+json') continue;
    const raw = getRawText(script).trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      schemas.push(parsed);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
          ? parsed['@graph']
          : [parsed];
      for (const item of items) {
        if (item && typeof item === 'object' && item['@type']) {
          const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
          for (const t of types) {
            if (typeof t === 'string') entityTypes.push(t);
          }
        }
      }
    } catch {
      parseErrors += 1;
    }
  }

  return {
    blockCount: schemas.length,
    parseErrors,
    entityTypes: [...new Set(entityTypes)],
    schemas
  };
}

function inspectPageSeoGeo(page) {
  const root = page.root || parseHtml(page.html || '');
  const pageUrl = page.finalUrl || page.url;

  const titleEl = findByTag(root, 'title')[0];
  const title = titleEl ? getTextContent(titleEl).trim() : '';
  const titleLen = title.length;

  let metaDescription = '';
  const openGraph = {};
  const twitterCard = {};

  for (const meta of findByTag(root, 'meta')) {
    const name = (getAttr(meta, 'name') || '').toLowerCase();
    const prop = (getAttr(meta, 'property') || '').toLowerCase();
    const content = (getAttr(meta, 'content') || '').trim();
    if (name === 'description') metaDescription = content;
    if (prop.startsWith('og:')) openGraph[prop] = content;
    if (name.startsWith('twitter:') || prop.startsWith('twitter:')) twitterCard[name || prop] = content;
  }

  let canonicalUrl = null;
  for (const link of findByTag(root, 'link')) {
    const rel = (getAttr(link, 'rel') || '').toLowerCase().split(/\s+/);
    const href = getAttr(link, 'href');
    if (rel.includes('canonical') && href) {
      canonicalUrl = resolveUrl(href, pageUrl) || href;
      break;
    }
  }

  const h1Count = findByTag(root, 'h1').length;
  const images = findByTag(root, 'img');
  const imagesWithAlt = images.filter((img) => {
    const alt = getAttr(img, 'alt');
    return alt !== null && alt.trim().length > 0;
  }).length;
  const altCoveragePct = images.length > 0 ? Math.round((imagesWithAlt / images.length) * 100) : 100;

  const jsonLd = extractJsonLdFromPage(root);

  return {
    url: pageUrl,
    bucket: page.bucket,
    title,
    titleLen,
    metaDescription,
    metaDescLen: metaDescription.length,
    canonicalUrl,
    hasOgComplete: Boolean(openGraph['og:title'] && openGraph['og:description'] && openGraph['og:image']),
    openGraph,
    hasTwitterComplete: Boolean(twitterCard['twitter:card'] && (twitterCard['twitter:title'] || openGraph['og:title'])),
    twitterCard,
    h1Count,
    imageCount: images.length,
    imagesMissingAlt: images.length - imagesWithAlt,
    altCoveragePct,
    jsonLd
  };
}

/**
 * Audit SEO & GEO readiness across scanned pages (15 pts max).
 * @param {any} siteScan
 */
export function auditSeoGeo(siteScan) {
  const okPages = (siteScan.pages || []).filter((p) => p.ok);
  const inspected = okPages.map(inspectPageSeoGeo);
  const homepageSeo = inspected.find((p) => p.bucket === 'homepage') || inspected[0] || null;
  const homeUrl = homepageSeo?.url || siteScan.meta?.entryUrl || '';

  const allEntityTypes = [...new Set(inspected.flatMap((p) => p.jsonLd.entityTypes))];
  const parseErrorsTotal = inspected.reduce((s, p) => s + p.jsonLd.parseErrors, 0);
  const llmsTxtPresent = Boolean(siteScan.siteFiles?.llmsTxt?.present);
  const robotsPresent = Boolean(siteScan.siteFiles?.robots?.present);
  const sitemapPresent = Boolean(siteScan.siteFiles?.sitemap?.present);

  const avgAltCoveragePct =
    inspected.length > 0
      ? Math.round(inspected.reduce((s, p) => s + p.altCoveragePct, 0) / inspected.length)
      : 100;

  // Score out of 15 pts
  let points = 0;

  // 1. Title & Meta Description (3.5 pts)
  const titleOptimal = homepageSeo && homepageSeo.titleLen >= 30 && homepageSeo.titleLen <= 60;
  const descOptimal = homepageSeo && homepageSeo.metaDescLen >= 120 && homepageSeo.metaDescLen <= 160;
  if (titleOptimal) points += 1.75;
  else if (homepageSeo?.titleLen > 0) points += 0.75;
  if (descOptimal) points += 1.75;
  else if (homepageSeo?.metaDescLen > 0) points += 0.75;

  // 2. Canonical, OpenGraph, Twitter Card (2.5 pts)
  if (homepageSeo?.canonicalUrl) points += 1;
  if (homepageSeo?.hasOgComplete) points += 1;
  if (homepageSeo?.hasTwitterComplete) points += 0.5;

  // 3. Heading & Image Alt hygiene (2.5 pts)
  const singleH1All = inspected.length > 0 && inspected.every((p) => p.h1Count === 1);
  if (singleH1All) points += 1.25;
  else if (homepageSeo?.h1Count === 1) points += 0.5;
  points += Number(((avgAltCoveragePct / 100) * 1.25).toFixed(2));

  // 4. JSON-LD Schema Richness & Validity (3.5 pts)
  if (allEntityTypes.length > 0 && parseErrorsTotal === 0) {
    points += 1.5;
    if (allEntityTypes.length >= 2) points += 1;
    if (allEntityTypes.some((t) => /SoftwareApplication|Product|FAQPage/i.test(t))) points += 1;
  }

  // 5. Crawlable Manifests: robots.txt + sitemap.xml + llms.txt (3.0 pts)
  if (robotsPresent) points += 0.75;
  if (sitemapPresent) points += 0.75;
  if (llmsTxtPresent) points += 1.5;

  const score = Number(Math.max(0, Math.min(15, points)).toFixed(1));
  const findings = [];

  if (!llmsTxtPresent) {
    findings.push({
      id: 'missing-llms-txt',
      pillar: 'seo_geo',
      title: 'Deploy /llms.txt for AI-Search (ChatGPT / Perplexity / Gemini) discovery',
      severity: 'high',
      evidenceSnippet: `${siteScan.meta?.origin || ''}/llms.txt returned HTTP ${siteScan.siteFiles?.llmsTxt?.status || 404} or HTML fallback`,
      sourceUrl: `${siteScan.meta?.origin || ''}/llms.txt`,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Publish the auto-generated `generated-fixes/llms.txt` at your domain root summarizing pricing, core product capabilities, and key pages.',
      qaCheck: 'GET /llms.txt returns HTTP 200 OK with text/plain or text/markdown content.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (allEntityTypes.length === 0 || parseErrorsTotal > 0) {
    findings.push({
      id: 'missing-or-invalid-json-ld',
      pillar: 'seo_geo',
      title: parseErrorsTotal > 0 ? 'Fix malformed JSON-LD structured data' : 'Add rich JSON-LD @graph structured data (Organization, WebSite, Product/FAQ)',
      severity: 'high',
      evidenceSnippet: parseErrorsTotal > 0
        ? `${parseErrorsTotal} JSON-LD syntax error(s) detected`
        : '0 <script type="application/ld+json"> schemas detected across scanned pages.',
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Embed the auto-generated `generated-fixes/schema-patch.jsonld` block inside <head> with valid JSON-LD @graph entities.',
      qaCheck: 'JSON.parse succeeds on <script type="application/ld+json"> with >= 2 @graph entity types.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (!titleOptimal || !descOptimal || !homepageSeo?.canonicalUrl || !homepageSeo?.hasOgComplete || !homepageSeo?.hasTwitterComplete) {
    const gaps = [];
    if (!titleOptimal) gaps.push(`<title> is ${homepageSeo?.titleLen || 0} chars (target 30–60)`);
    if (!descOptimal) gaps.push(`meta description is ${homepageSeo?.metaDescLen || 0} chars (target 120–160)`);
    if (!homepageSeo?.canonicalUrl) gaps.push('missing <link rel="canonical">');
    if (!homepageSeo?.hasOgComplete) gaps.push('incomplete OpenGraph tags');
    if (!homepageSeo?.hasTwitterComplete) gaps.push('incomplete Twitter Card tags');

    findings.push({
      id: 'suboptimal-meta-and-social-tags',
      pillar: 'seo_geo',
      title: 'Fix missing/truncated Title, Meta Description, Canonical & OpenGraph tags',
      severity: 'medium',
      evidenceSnippet: gaps.join(' | '),
      sourceUrl: homeUrl,
      localElementHint: 'title',
      localTextHint: homepageSeo?.title || '',
      recommendedFix: 'Apply `generated-fixes/meta-tags-patch.html` inside <head> to enforce 30–60 char title, 120–160 char description, canonical, OG, and Twitter meta tags.',
      qaCheck: 'Title 30–60 chars, meta description 120–160 chars, canonical, OG, and Twitter tags all present.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  const h1Violations = inspected.filter((p) => p.h1Count !== 1);
  if (h1Violations.length > 0) {
    findings.push({
      id: 'h1-hierarchy-violation',
      pillar: 'seo_geo',
      title: `Enforce single <h1> rule (${h1Violations.length} page(s) violate <h1> count === 1)`,
      severity: 'medium',
      evidenceSnippet: h1Violations.map((p) => `${p.url}: ${p.h1Count} H1(s)`).join(', '),
      sourceUrl: h1Violations[0].url,
      localElementHint: 'h1',
      localTextHint: '',
      recommendedFix: 'Ensure each page renders exactly one primary <h1> tag and demote secondary section titles to <h2>.',
      qaCheck: 'Every page has h1Count === 1.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  const imgsMissingAlt = inspected.reduce((s, p) => s + p.imagesMissingAlt, 0);
  if (imgsMissingAlt > 0) {
    findings.push({
      id: 'missing-image-alt-attributes',
      pillar: 'seo_geo',
      title: `Add descriptive alt text to ${imgsMissingAlt} image(s) (coverage ${avgAltCoveragePct}%)`,
      severity: 'medium',
      evidenceSnippet: `${imgsMissingAlt} <img> element(s) missing non-empty alt attributes.`,
      sourceUrl: inspected.find((p) => p.imagesMissingAlt > 0)?.url || homeUrl,
      localElementHint: 'img',
      localTextHint: '',
      recommendedFix: 'Add concise, descriptive `alt="..."` attributes on product screenshots/illustrations and `alt=""` only for purely decorative icons.',
      qaCheck: '100% of content images include meaningful alt attributes.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (!sitemapPresent || !robotsPresent) {
    findings.push({
      id: 'missing-robots-or-sitemap',
      pillar: 'seo_geo',
      title: `Publish missing crawl directives (${!robotsPresent ? 'robots.txt' : ''}${!robotsPresent && !sitemapPresent ? ' & ' : ''}${!sitemapPresent ? 'sitemap.xml' : ''})`,
      severity: 'low',
      evidenceSnippet: `robots.txt: ${robotsPresent ? 'present' : 'missing'} | sitemap.xml: ${sitemapPresent ? 'present' : 'missing'}`,
      sourceUrl: `${siteScan.meta?.origin || ''}/sitemap.xml`,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Serve valid /robots.txt referencing Sitemap URL and valid XML /sitemap.xml indexing all public funnel pages.',
      qaCheck: 'Both /robots.txt and /sitemap.xml return HTTP 200 OK.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  return {
    pillar: 'seo_geo',
    label: 'Technical SEO & GEO (AI Search)',
    score,
    maxScore: 15,
    metrics: {
      homepageTitle: homepageSeo?.title || null,
      homepageTitleLen: homepageSeo?.titleLen || 0,
      homepageMetaDesc: homepageSeo?.metaDescription || null,
      homepageMetaDescLen: homepageSeo?.metaDescLen || 0,
      hasCanonical: Boolean(homepageSeo?.canonicalUrl),
      hasOgComplete: Boolean(homepageSeo?.hasOgComplete),
      hasTwitterComplete: Boolean(homepageSeo?.hasTwitterComplete),
      singleH1AllPages: singleH1All,
      avgAltCoveragePct,
      jsonLdEntityTypes: allEntityTypes,
      jsonLdParseErrors: parseErrorsTotal,
      llmsTxtPresent,
      robotsPresent,
      sitemapPresent
    },
    pages: inspected,
    findings
  };
}
