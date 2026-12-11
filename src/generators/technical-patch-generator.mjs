/**
 * Technical Patch Generator.
 * Auto-generates ready-to-deploy:
 *   1) llms.txt (AI-Search / GEO discovery manifest grounded in crawled pages)
 *   2) schema-patch.jsonld (Valid JSON-LD @graph: Organization, WebSite, SoftwareApplication/Product, FAQPage)
 *   3) meta-tags-patch.html (30-60 char title, 120-160 char description, canonical, OG, Twitter, viewport)
 */

import { BANNED_SLOP_ENTRIES } from '../auditors/copy-quality-auditor.mjs';

function hasBannedSlop(text) {
  if (!text) return false;
  return BANNED_SLOP_ENTRIES.some((entry) => {
    const rx = new RegExp(entry.pattern.source, 'i');
    return rx.test(text);
  });
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function deriveBrandName(patchPlan) {
  const rawTitle = patchPlan.audits?.seoGeo?.metrics?.homepageTitle || '';
  if (rawTitle) {
    const cleaned = rawTitle.split(/\s*[|—–:-]\s*/)[0].trim();
    if (cleaned.length >= 2 && cleaned.length <= 36) return cleaned;
  }
  const domain = patchPlan.target?.domain || 'Brand';
  const base = domain.replace(/^www\./, '').split('.')[0] || 'Brand';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function fitTitle(brand, h1) {
  const cleanH1 = h1 && !hasBannedSlop(h1) ? h1 : '';
  const candidate =
    cleanH1 && cleanH1.length >= 16 && cleanH1.length <= 48
      ? `${brand} — ${cleanH1}`
      : `${brand} | Outcome-First Software & Workflow Platform`;
  if (candidate.length <= 60 && candidate.length >= 30) return candidate;
  if (candidate.length > 60) {
    const trimmed = candidate.slice(0, 57).replace(/\s+\S*$/, '');
    return trimmed.length >= 30 ? trimmed : candidate.slice(0, 60);
  }
  return `${brand} — Verified Workflow Automation Platform`.slice(0, 60);
}

function fitDescription(brand, subheadline, convMetrics) {
  const usableSubhead = subheadline && subheadline.length >= 50 && !hasBannedSlop(subheadline) ? subheadline : '';
  if (!usableSubhead) {
    const trialPart = convMetrics?.trials?.length > 0 ? ` ${convMetrics.trials[0]}.` : '';
    const candidate = `${brand} helps your team find funnel leaks, simplify signup forms, and ship verified conversion fixes with transparent plans.${trialPart}`;
    if (candidate.length <= 160 && candidate.length >= 120) return candidate;
    if (candidate.length > 160) {
      return `${candidate.slice(0, 156).replace(/[,.\s]+\S*$/, '')}.`;
    }
    return candidate.padEnd(120, ' ').trim();
  }

  let full = usableSubhead.replace(/\s+/g, ' ').trim();
  if (full.length < 120 && convMetrics?.trials?.length > 0) {
    full = `${full.replace(/[.!?]*$/, '.')} ${convMetrics.trials[0]}.`;
  }
  if (full.length > 160) {
    full = `${full.slice(0, 156).replace(/[,;\s]+\S*$/, '')}.`;
  }
  return full;
}

/**
 * Generate ready-to-deploy llms.txt, schema-patch.jsonld, and meta-tags-patch.html.
 * @param {any} patchPlan
 * @param {any} siteScan
 */
export function generateTechnicalPatches(patchPlan, siteScan) {
  const origin = patchPlan.target?.origin || 'https://example.com';
  const entryUrl = patchPlan.target?.entryUrl || `${origin}/`;
  const brand = deriveBrandName(patchPlan);
  const convM = patchPlan.audits?.conversion?.metrics || {};
  const seoM = patchPlan.audits?.seoGeo?.metrics || {};
  const okPages = (siteScan?.pages || []).filter((p) => p.ok);

  // 1. llms.txt (spec-compliant Markdown summary of actual crawled pages)
  const llmsLines = [];
  llmsLines.push(`# ${brand}`);
  llmsLines.push('');
  const cleanSubhead = convM.hero?.subheadline && !hasBannedSlop(convM.hero.subheadline)
    ? convM.hero.subheadline
    : '[INSERT: 1-sentence concrete product summary explaining what you do, for whom, and primary measurable outcome]';
  llmsLines.push(`> ${cleanSubhead}`);
  llmsLines.push('');
  llmsLines.push('## Core Pages');
  llmsLines.push('');

  const pageEntries = okPages.length > 0
    ? okPages.map((p) => ({
        title: p.bucket === 'homepage' ? 'Homepage' : p.bucket.charAt(0).toUpperCase() + p.bucket.slice(1),
        url: p.finalUrl || p.url
      }))
    : [{ title: 'Homepage', url: entryUrl }];

  for (const page of pageEntries) {
    llmsLines.push(`- [${page.title}](${page.url})`);
  }
  llmsLines.push('');

  if (convM.hasTransparentPricing || convM.tiers?.length > 0 || convM.priceAmounts?.length > 0) {
    llmsLines.push('## Pricing & Offer Summary');
    llmsLines.push('');
    if (convM.tiers?.length > 0) {
      llmsLines.push(`- Tiers detected: ${convM.tiers.map((t) => t.name).join(', ')}`);
    }
    if (convM.priceAmounts?.length > 0) {
      llmsLines.push(`- Observed price points: $${Math.min(...convM.priceAmounts)} – $${Math.max(...convM.priceAmounts)}`);
    }
    if (convM.trials?.length > 0) {
      llmsLines.push(`- Trials: ${convM.trials.join(', ')}`);
    }
    if (convM.guarantees?.length > 0) {
      llmsLines.push(`- Guarantees: ${convM.guarantees.join(', ')}`);
    }
    llmsLines.push('');
  }

  llmsLines.push('## Verified Facts & Support');
  llmsLines.push('');
  llmsLines.push(`- Canonical Origin: ${origin}`);
  llmsLines.push(`- Certifications Detected: ${convM.certifications?.length > 0 ? convM.certifications.join(', ') : '[INSERT: SOC 2 / GDPR / ISO compliance status if applicable]'}`);
  llmsLines.push('- Support Contact: [INSERT: verified support email or documentation URL]');
  llmsLines.push('');

  const llmsTxt = llmsLines.join('\n');

  // 2. schema-patch.jsonld (strict valid JSON-LD @graph)
  const graph = [
    {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: brand,
      url: origin,
      sameAs: ['[INSERT: official LinkedIn URL]', '[INSERT: official X or GitHub URL]']
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: origin,
      name: brand,
      publisher: { '@id': `${origin}/#organization` }
    }
  ];

  const appNode = {
    '@type': 'SoftwareApplication',
    '@id': `${origin}/#product`,
    name: brand,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: entryUrl,
    publisher: { '@id': `${origin}/#organization` }
  };

  if (convM.priceAmounts?.length > 0) {
    appNode.offers = {
      '@type': 'Offer',
      price: String(Math.min(...convM.priceAmounts)),
      priceCurrency: 'USD',
      url: okPages.find((p) => p.bucket === 'pricing')?.finalUrl || entryUrl
    };
  }
  graph.push(appNode);

  graph.push({
    '@type': 'FAQPage',
    '@id': `${origin}/#faq`,
    mainEntity: [
      {
        '@type': 'Question',
        name: `How quickly can teams set up ${brand}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: '[INSERT: verified onboarding time and setup steps without unverified guarantees]'
        }
      },
      {
        '@type': 'Question',
        name: `What is ${brand}'s cancellation or refund policy?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: convM.guarantees?.length > 0
            ? convM.guarantees.join('; ')
            : '[INSERT: verified refund guarantee or cancellation terms]'
        }
      }
    ]
  });

  const schemaObj = {
    '@context': 'https://schema.org',
    '@graph': graph
  };
  const schemaJsonLd = JSON.stringify(schemaObj, null, 2);

  // 3. meta-tags-patch.html
  const cleanTitle = fitTitle(
    brand,
    seoM.homepageTitle && seoM.homepageTitleLen >= 30 && seoM.homepageTitleLen <= 60
      ? seoM.homepageTitle
      : convM.hero?.h1
  );
  const cleanDesc = fitDescription(brand, convM.hero?.subheadline, convM);
  const ogImage = `${origin}/og-image.png`;

  const metaLines = [
    `<!-- Auto-generated by growth-diff-engine for ${escapeHtmlAttr(origin)} -->`,
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtmlAttr(cleanTitle)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(cleanDesc)}">`,
    `<link rel="canonical" href="${escapeHtmlAttr(entryUrl)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:url" content="${escapeHtmlAttr(entryUrl)}">`,
    `<meta property="og:title" content="${escapeHtmlAttr(cleanTitle)}">`,
    `<meta property="og:description" content="${escapeHtmlAttr(cleanDesc)}">`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeHtmlAttr(cleanTitle)}">`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(cleanDesc)}">`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImage)}">`,
    '<script type="application/ld+json">',
    schemaJsonLd,
    '</script>'
  ];

  return {
    llmsTxt,
    schemaJsonLd,
    metaTagsHtml: metaLines.join('\n')
  };
}
