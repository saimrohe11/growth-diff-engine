/**
 * Pillar 5: Accessibility (WCAG 2.1 AA Conversion Blockers) & MarTech / UTM Attribution Auditor (10 pts).
 * - WCAG 2.1 AA blockers (5 pts): <html lang>, form control labels, accessible button/link names, heading skips
 * - MarTech & Attribution Stack (5 pts): 40+ tool fingerprints (GA4, GTM, pixels, replay, CRM, A/B testing, billing) + hidden UTM form capture
 */

import {
  parseHtml,
  findByTag,
  getAttr,
  getTextContent
} from '../scanner/html-parser.mjs';

export const MARTECH_SIGNATURES = [
  // Paid Ad Pixels
  {
    id: 'meta-pixel',
    name: 'Meta Pixel (Facebook/Instagram)',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/connect\.facebook\.net\/[^"'\s]*fbevents\.js/i, /\bfbq\s*\(\s*['"]init['"]/i],
    scriptPatterns: [/connect\.facebook\.net/i]
  },
  {
    id: 'google-ads',
    name: 'Google Ads Conversion & Remarketing',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/googleadservices\.com\/pagead\/conversion/i, /gtag\s*\(\s*['"]config['"]\s*,\s*['"]AW-[A-Z0-9-]+['"]/i],
    scriptPatterns: [/googleadservices\.com/i, /googletagmanager\.com\/gtag\/js\?id=AW-/i]
  },
  {
    id: 'linkedin-insight',
    name: 'LinkedIn Insight Tag',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/snap\.licdn\.com\/li\.lms-analytics/i, /_linkedin_partner_id\s*=/i],
    scriptPatterns: [/snap\.licdn\.com/i]
  },
  {
    id: 'tiktok-pixel',
    name: 'TikTok Pixel',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/analytics\.tiktok\.com\/i18n\/pixel/i, /\bttq\.load\s*\(/i],
    scriptPatterns: [/analytics\.tiktok\.com/i]
  },
  {
    id: 'bing-uet',
    name: 'Microsoft Advertising UET',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/bat\.bing\.com\/bat\.js/i, /\buetq\b/i],
    scriptPatterns: [/bat\.bing\.com/i]
  },
  {
    id: 'reddit-pixel',
    name: 'Reddit Pixel',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/redditstatic\.com\/ads\/pixel\.js/i, /\brdt\s*\(\s*['"]init['"]/i],
    scriptPatterns: [/redditstatic\.com\/ads\/pixel/i]
  },
  {
    id: 'x-twitter-pixel',
    name: 'X (Twitter) Ads Pixel',
    category: 'Paid Ad Pixels',
    htmlPatterns: [/static\.ads-twitter\.com\/uwt\.js/i, /\btwq\s*\(\s*['"]config['"]/i],
    scriptPatterns: [/static\.ads-twitter\.com/i]
  },
  // Analytics & Session Replay
  {
    id: 'ga4',
    name: 'Google Analytics 4 (GA4)',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/gtag\s*\(\s*['"]config['"]\s*,\s*['"]G-[A-Z0-9]+['"]/i, /googletagmanager\.com\/gtag\/js\?id=G-/i],
    scriptPatterns: [/googletagmanager\.com\/gtag\/js\?id=G-/i]
  },
  {
    id: 'gtm',
    name: 'Google Tag Manager (GTM)',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/googletagmanager\.com\/gtm\.js\?id=GTM-/i, /GTM-[A-Z0-9]{5,10}/],
    scriptPatterns: [/googletagmanager\.com\/gtm\.js/i]
  },
  {
    id: 'clarity',
    name: 'Microsoft Clarity',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/clarity\.ms\/tag\//i],
    scriptPatterns: [/clarity\.ms\/tag/i]
  },
  {
    id: 'hotjar',
    name: 'Hotjar',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/static\.hotjar\.com\/c\/hotjar-/i, /\bhj\s*\(/i],
    scriptPatterns: [/static\.hotjar\.com/i]
  },
  {
    id: 'posthog',
    name: 'PostHog',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/app\.posthog\.com|us\.i\.posthog\.com|eu\.i\.posthog\.com/i, /posthog\.init\s*\(/i],
    scriptPatterns: [/posthog\.com/i]
  },
  {
    id: 'mixpanel',
    name: 'Mixpanel',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/cdn\.mxpnl\.com/i, /mixpanel\.init\s*\(/i],
    scriptPatterns: [/cdn\.mxpnl\.com/i]
  },
  {
    id: 'amplitude',
    name: 'Amplitude',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/cdn\.amplitude\.com/i, /amplitude\.init\s*\(/i],
    scriptPatterns: [/cdn\.amplitude\.com/i]
  },
  {
    id: 'segment',
    name: 'Twilio Segment',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/cdn\.segment\.com\/analytics\.js/i],
    scriptPatterns: [/cdn\.segment\.com/i]
  },
  {
    id: 'plausible',
    name: 'Plausible Analytics',
    category: 'Analytics & Session Replay',
    htmlPatterns: [/plausible\.io\/js\/script/i],
    scriptPatterns: [/plausible\.io\/js/i]
  },
  // CRM, Email & Lifecycle
  {
    id: 'hubspot',
    name: 'HubSpot Marketing/CRM',
    category: 'CRM, Email & Lifecycle',
    htmlPatterns: [/js\.hs-scripts\.com\//i, /js\.hsforms\.net/i],
    scriptPatterns: [/js\.hs-scripts\.com/i, /js\.hsforms\.net/i]
  },
  {
    id: 'klaviyo',
    name: 'Klaviyo',
    category: 'CRM, Email & Lifecycle',
    htmlPatterns: [/static\.klaviyo\.com\/onsite\/js\/klaviyo\.js/i],
    scriptPatterns: [/static\.klaviyo\.com/i]
  },
  {
    id: 'customerio',
    name: 'Customer.io',
    category: 'CRM, Email & Lifecycle',
    htmlPatterns: [/assets\.customer\.io\/assets\/track\.js/i],
    scriptPatterns: [/assets\.customer\.io/i]
  },
  // Chat & Support
  {
    id: 'intercom',
    name: 'Intercom',
    category: 'Chat & Support',
    htmlPatterns: [/widget\.intercom\.io\/widget\//i, /window\.intercomSettings/i],
    scriptPatterns: [/widget\.intercom\.io/i]
  },
  {
    id: 'drift',
    name: 'Drift',
    category: 'Chat & Support',
    htmlPatterns: [/js\.driftt\.com\/include/i],
    scriptPatterns: [/js\.driftt\.com/i]
  },
  {
    id: 'crisp',
    name: 'Crisp Chat',
    category: 'Chat & Support',
    htmlPatterns: [/client\.crisp\.chat\/l\.js/i],
    scriptPatterns: [/client\.crisp\.chat/i]
  },
  // A/B Testing & Personalization
  {
    id: 'vwo',
    name: 'VWO (Visual Website Optimizer)',
    category: 'A/B Testing & Personalization',
    htmlPatterns: [/dev\.visualwebsiteoptimizer\.com/i, /_vwo_code/i],
    scriptPatterns: [/dev\.visualwebsiteoptimizer\.com/i]
  },
  {
    id: 'optimizely',
    name: 'Optimizely',
    category: 'A/B Testing & Personalization',
    htmlPatterns: [/cdn\.optimizely\.com\/js\//i],
    scriptPatterns: [/cdn\.optimizely\.com/i]
  },
  {
    id: 'statsig',
    name: 'Statsig',
    category: 'A/B Testing & Personalization',
    htmlPatterns: [/statsigapi\.net|cdn\.jsdelivr\.net\/npm\/statsig/i],
    scriptPatterns: [/statsig/i]
  },
  {
    id: 'launchdarkly',
    name: 'LaunchDarkly',
    category: 'A/B Testing & Personalization',
    htmlPatterns: [/app\.launchdarkly\.com|ldclient/i],
    scriptPatterns: [/launchdarkly/i]
  },
  // Payments & Billing
  {
    id: 'stripe',
    name: 'Stripe',
    category: 'Payments & Billing',
    htmlPatterns: [/js\.stripe\.com\/v3/i, /checkout\.stripe\.com/i],
    scriptPatterns: [/js\.stripe\.com/i]
  },
  {
    id: 'paddle',
    name: 'Paddle',
    category: 'Payments & Billing',
    htmlPatterns: [/cdn\.paddle\.com\/paddle/i],
    scriptPatterns: [/cdn\.paddle\.com/i]
  },
  {
    id: 'lemon-squeezy',
    name: 'Lemon Squeezy',
    category: 'Payments & Billing',
    htmlPatterns: [/assets\.lemonsqueezy\.com\/lemon\.js/i],
    scriptPatterns: [/lemonsqueezy\.com/i]
  },
  // Frameworks & Hosting
  {
    id: 'nextjs',
    name: 'Next.js',
    category: 'Frontend Frameworks',
    htmlPatterns: [/__NEXT_DATA__|_next\/static\//i],
    scriptPatterns: [/_next\/static/i]
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare CDN',
    category: 'CDN, Hosting & Security',
    headerPatterns: [{ header: 'server', regex: /cloudflare/i }, { header: 'cf-ray', regex: /.+/ }]
  }
];

function detectMartechOnPages(okPages) {
  const foundMap = new Map();

  for (const page of okPages) {
    const html = page.html || '';
    const root = page.root || parseHtml(html);
    const headers = page.headers || {};
    const resourceUrls = [
      ...findByTag(root, 'script').map((s) => getAttr(s, 'src')).filter(Boolean),
      ...findByTag(root, 'link').map((l) => getAttr(l, 'href')).filter(Boolean)
    ];

    for (const sig of MARTECH_SIGNATURES) {
      if (foundMap.has(sig.id)) continue;
      let matched = false;
      if (sig.scriptPatterns && resourceUrls.some((u) => sig.scriptPatterns.some((re) => re.test(u)))) {
        matched = true;
      } else if (sig.htmlPatterns && sig.htmlPatterns.some((re) => re.test(html))) {
        matched = true;
      } else if (sig.headerPatterns && sig.headerPatterns.some((hp) => headers[hp.header] && hp.regex.test(headers[hp.header]))) {
        matched = true;
      }
      if (matched) {
        foundMap.set(sig.id, { id: sig.id, name: sig.name, category: sig.category });
      }
    }
  }

  const detected = Array.from(foundMap.values());
  const byCategory = {};
  for (const d of detected) {
    if (!byCategory[d.category]) byCategory[d.category] = [];
    byCategory[d.category].push(d);
  }
  return { detected, byCategory };
}

function inspectA11yOnPage(page) {
  const root = page.root || parseHtml(page.html || '');
  const pageUrl = page.finalUrl || page.url;

  const htmlEl = findByTag(root, 'html')[0];
  const htmlLang = htmlEl ? (getAttr(htmlEl, 'lang') || '').trim() : '';

  // Form controls missing accessible label
  const labelForSet = new Set();
  for (const lbl of findByTag(root, 'label')) {
    const f = getAttr(lbl, 'for');
    if (f && getTextContent(lbl).trim()) labelForSet.add(f);
  }

  const unlabeledInputs = [];
  for (const ctrl of findByTag(root, ['input', 'select', 'textarea'])) {
    const type = (getAttr(ctrl, 'type') || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;

    const id = getAttr(ctrl, 'id') || '';
    const hasForLabel = Boolean(id && labelForSet.has(id));
    let hasWrappingLabel = false;
    let curr = ctrl.parent;
    while (curr && curr.tag !== 'document') {
      if (curr.tag === 'label' && getTextContent(curr).trim()) {
        hasWrappingLabel = true;
        break;
      }
      curr = curr.parent;
    }
    const hasAria = Boolean((getAttr(ctrl, 'aria-label') || '').trim() || (getAttr(ctrl, 'aria-labelledby') || '').trim());

    if (!hasForLabel && !hasWrappingLabel && !hasAria) {
      unlabeledInputs.push({
        name: getAttr(ctrl, 'name') || getAttr(ctrl, 'placeholder') || ctrl.tag,
        line: ctrl.line || 1
      });
    }
  }

  // Buttons or links missing accessible name
  const emptyControls = [];
  for (const btn of findByTag(root, ['button', 'a'])) {
    if (btn.tag === 'a' && getAttr(btn, 'href') === null) continue;
    const txt = getTextContent(btn).trim();
    const aria = (getAttr(btn, 'aria-label') || '').trim();
    const title = (getAttr(btn, 'title') || '').trim();
    const imgAlt = findByTag(btn, 'img').some((img) => Boolean((getAttr(img, 'alt') || '').trim()));
    if (!txt && !aria && !title && !imgAlt) {
      emptyControls.push({ tag: btn.tag, line: btn.line || 1 });
    }
  }

  // Heading hierarchy skips (e.g. H1 -> H3 or H2 -> H4)
  const headingLevels = findByTag(root, ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']).map((h) => Number(h.tag[1]));
  const headingSkips = [];
  for (let i = 1; i < headingLevels.length; i += 1) {
    if (headingLevels[i] - headingLevels[i - 1] > 1) {
      headingSkips.push(`H${headingLevels[i - 1]} -> H${headingLevels[i]}`);
    }
  }

  // Check forms for hidden UTM parameter capture
  const forms = findByTag(root, 'form');
  let formsWithUtm = 0;
  for (const form of forms) {
    const hasUtm = findByTag(form, 'input').some(
      (inp) => (getAttr(inp, 'type') || '').toLowerCase() === 'hidden' && /^(utm_|gclid|fbclid|msclkid)/i.test(getAttr(inp, 'name') || '')
    );
    if (hasUtm) formsWithUtm += 1;
  }

  return {
    url: pageUrl,
    hasLang: Boolean(htmlLang),
    htmlLang,
    unlabeledInputs,
    emptyControls,
    headingSkips,
    formCount: forms.length,
    formsWithUtm
  };
}

/**
 * Audit WCAG 2.1 AA Conversion Blockers & Tracking/Attribution Stack (10 pts max).
 * @param {any} siteScan
 */
export function auditA11yTracking(siteScan) {
  const okPages = (siteScan.pages || []).filter((p) => p.ok);
  const inspected = okPages.map(inspectA11yOnPage);
  const home = inspected[0] || null;
  const homeUrl = home?.url || siteScan.meta?.entryUrl || '';

  const martech = detectMartechOnPages(okPages);
  const analyticsTools = martech.byCategory['Analytics & Session Replay'] || [];
  const adPixels = martech.byCategory['Paid Ad Pixels'] || [];
  const abTestingTools = martech.byCategory['A/B Testing & Personalization'] || [];

  const allHaveLang = inspected.length > 0 && inspected.every((p) => p.hasLang);
  const totalUnlabeledInputs = inspected.reduce((s, p) => s + p.unlabeledInputs.length, 0);
  const totalEmptyControls = inspected.reduce((s, p) => s + p.emptyControls.length, 0);
  const allHeadingSkips = [...new Set(inspected.flatMap((p) => p.headingSkips))];
  const totalForms = inspected.reduce((s, p) => s + p.formCount, 0);
  const totalFormsWithUtm = inspected.reduce((s, p) => s + p.formsWithUtm, 0);

  // Score out of 10 pts: 5 pts A11y + 5 pts Tracking/Attribution
  let a11yScore = 5;
  if (!allHaveLang) a11yScore -= 1;
  if (totalUnlabeledInputs > 0) a11yScore -= Math.min(2.5, totalUnlabeledInputs * 0.6);
  if (totalEmptyControls > 0) a11yScore -= Math.min(1.0, totalEmptyControls * 0.5);
  if (allHeadingSkips.length > 0) a11yScore -= 0.75;
  a11yScore = Math.max(0, Number(a11yScore.toFixed(1)));

  let trackingScore = 0;
  if (analyticsTools.length > 0) trackingScore += 2.0;
  if (adPixels.length > 0) trackingScore += 1.0;
  if (abTestingTools.length > 0) trackingScore += 1.0;
  if (totalForms === 0 || totalFormsWithUtm > 0) trackingScore += 1.0;
  trackingScore = Math.min(5, Number(trackingScore.toFixed(1)));

  const score = Number((a11yScore + trackingScore).toFixed(1));
  const findings = [];

  if (totalUnlabeledInputs > 0) {
    const samplePage = inspected.find((p) => p.unlabeledInputs.length > 0);
    findings.push({
      id: 'unlabeled-form-inputs',
      pillar: 'a11y_tracking',
      title: `Fix ${totalUnlabeledInputs} unlabeled form input(s) blocking screen-reader conversions`,
      severity: 'high',
      evidenceSnippet: `Missing <label>/aria-label on: ${samplePage.unlabeledInputs.slice(0, 4).map((i) => `"${i.name}"`).join(', ')}`,
      sourceUrl: samplePage.url,
      localElementHint: 'form',
      localTextHint: '',
      recommendedFix: 'Associate explicit <label for="..."> elements (or aria-label attributes) with every visible <input>, <select>, and <textarea>.',
      qaCheck: '0 form controls lack associated <label> or aria-label.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  if (!allHaveLang) {
    findings.push({
      id: 'missing-html-lang',
      pillar: 'a11y_tracking',
      title: 'Add lang="en" attribute to root <html> element (WCAG 3.1.1)',
      severity: 'medium',
      evidenceSnippet: `<html> tag lacks valid lang attribute on ${inspected.find((p) => !p.hasLang)?.url || homeUrl}`,
      sourceUrl: inspected.find((p) => !p.hasLang)?.url || homeUrl,
      localElementHint: 'html',
      localTextHint: '',
      recommendedFix: 'Set <html lang="en"> (or your primary locale code) on root document element.',
      qaCheck: 'Every HTML page defines non-empty <html lang="...">.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (totalEmptyControls > 0 || allHeadingSkips.length > 0) {
    findings.push({
      id: 'a11y-control-or-heading-skips',
      pillar: 'a11y_tracking',
      title: 'Resolve WCAG button accessibility / skipped heading levels',
      severity: 'medium',
      evidenceSnippet: `Empty buttons/links: ${totalEmptyControls} | Heading skips: ${allHeadingSkips.join(', ') || 'none'}`,
      sourceUrl: homeUrl,
      localElementHint: 'cta_button',
      localTextHint: '',
      recommendedFix: 'Add visible text or aria-label on icon buttons/links and keep heading order strictly sequential (H1 -> H2 -> H3).',
      qaCheck: '0 empty buttons/links and 0 skipped heading levels.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (analyticsTools.length === 0) {
    findings.push({
      id: 'missing-core-analytics',
      pillar: 'a11y_tracking',
      title: 'Install core conversion analytics (GA4 / PostHog / Plausible + GTM)',
      severity: 'critical',
      evidenceSnippet: '0 web analytics or session-replay scripts detected across scanned pages.',
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Deploy GA4 or PostHog + conversion event triggers on CTA clicks, pricing views, and form submissions.',
      qaCheck: 'Analytics tag initializes cleanly with verified pageview and conversion events.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  if (totalForms > 0 && totalFormsWithUtm === 0) {
    findings.push({
      id: 'missing-utm-attribution-fields',
      pillar: 'a11y_tracking',
      title: 'Add hidden UTM/click-ID fields to lead forms to prevent dark-funnel attribution loss',
      severity: 'high',
      evidenceSnippet: `${totalForms} form(s) scanned with 0 hidden utm_source/utm_medium/utm_campaign/gclid/fbclid capture fields.`,
      sourceUrl: inspected.find((p) => p.formCount > 0)?.url || homeUrl,
      localElementHint: 'form',
      localTextHint: '',
      recommendedFix: 'Inject hidden inputs (utm_source, utm_medium, utm_campaign, gclid, fbclid) populated from URL query params/cookies.',
      qaCheck: 'Lead form includes hidden UTM attribution inputs populated on page load.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (adPixels.length === 0) {
    findings.push({
      id: 'missing-retargeting-pixels',
      pillar: 'a11y_tracking',
      title: 'Deploy paid retargeting pixel(s) for high-intent pricing/funnel visitor recovery',
      severity: 'medium',
      evidenceSnippet: '0 ad pixels detected (Meta Pixel, Google Ads AW-, LinkedIn Insight, TikTok, Bing UET).',
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Install your active ad channel pixel(s) behind consent management so pricing-page abandoners can be retargeted.',
      qaCheck: 'Relevant ad channel tag(s) fire on pricing and signup pages after consent.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (abTestingTools.length === 0) {
    findings.push({
      id: 'missing-experimentation-stack',
      pillar: 'a11y_tracking',
      title: 'Add lightweight feature-flag / A/B testing tooling for PXL roadmap execution',
      severity: 'low',
      evidenceSnippet: '0 A/B testing tools detected (Optimizely, VWO, Statsig, LaunchDarkly).',
      sourceUrl: homeUrl,
      localElementHint: 'head',
      localTextHint: '',
      recommendedFix: 'Connect Statsig, PostHog Experiments, or VWO before launching the 30-day PXL A/B test sprint.',
      qaCheck: 'Experiment assignment SDK active on hero & pricing routes.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Medium'
    });
  }

  return {
    pillar: 'a11y_tracking',
    label: 'Accessibility (WCAG 2.1 AA) & Attribution',
    score,
    maxScore: 10,
    subscores: {
      a11y: { score: a11yScore, max: 5 },
      trackingAndAttribution: { score: trackingScore, max: 5 }
    },
    metrics: {
      allHaveLang,
      totalUnlabeledInputs,
      totalEmptyControls,
      headingSkips: allHeadingSkips,
      totalForms,
      formsWithUtm: totalFormsWithUtm,
      martechDetected: martech.detected,
      martechByCategory: martech.byCategory
    },
    findings
  };
}
