/**
 * Pillar 1: Conversion Funnel Auditor (25 pts).
 * Audits Above-the-Fold 5-Second Clarity, CTA hierarchy & broken CTA links,
 * Form Friction Index, Pricing transparency & Risk Reversal, and Social Proof Density.
 */

import {
  parseHtml,
  findByTag,
  findElements,
  getAttr,
  hasClass,
  hasAncestorTag,
  getTextContent,
  resolveUrl
} from '../scanner/html-parser.mjs';

const LOW_FRICTION_CTA_RE =
  /\b(free trial|start free|try free|see live|live demo|interactive|calculate|calculator|free audit|no credit card|instant|watch demo|preview|get free|sandbox|start auditing)\b/i;

const GENERIC_HIGH_FRICTION_CTA_RE =
  /^(submit|click here|learn more|sign up|get started|contact us|contact sales|request a? ?demo|book a? ?demo|talk to sales|send|continue|read more)$/i;

const ACTIONABLE_CTA_RE =
  /\b(start|get|try|book|request|schedule|buy|claim|download|join|create|watch|see pricing|view plans|sign up|talk to|contact|demo|audit|calculate|upgrade|subscribe|submit|click here|learn more)\b/i;

const PRICE_REGEX =
  /(?:(CAD|AUD|USD|EUR|GBP|INR)\s*)?([$€£₹])\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)(?:\s*(?:\/|\bper\b)\s*(mo|month|yr|year|user|seat|wk|week|day|one[- ]time))?/gi;

const REVIEW_PLATFORMS = [
  { name: 'G2', regex: /\bG2\b/i },
  { name: 'Trustpilot', regex: /\bTrustpilot\b/i },
  { name: 'Capterra', regex: /\bCapterra\b/i },
  { name: 'Product Hunt', regex: /\bProduct\s*Hunt\b/i },
  { name: 'Gartner', regex: /\bGartner\b/i }
];

const CERTIFICATIONS = [
  { name: 'SOC 2 Type II', regex: /\bSOC\s*2\s*Type\s*(?:II|2)\b/i },
  { name: 'SOC 2', regex: /\bSOC\s*2\b/i },
  { name: 'GDPR', regex: /\bGDPR\b/i },
  { name: 'HIPAA', regex: /\bHIPAA\b/i },
  { name: 'ISO 27001', regex: /\bISO\s*27001\b/i },
  { name: 'PCI DSS', regex: /\bPCI[- ]?DSS\b/i }
];

export function classifyCta(text, href) {
  const clean = (text || '').trim();
  const target = (href || '').toLowerCase();

  let intent = 'navigation';
  if (/\b(demo|book a call|schedule|walkthrough|talk to sales|contact sales)\b/i.test(clean) || /\/demo/.test(target)) {
    intent = 'demo';
  } else if (/\b(free trial|start free|try free|create account|start auditing|sandbox)\b/i.test(clean) || /\/(signup|trial|register)/.test(target)) {
    intent = 'free_trial';
  } else if (/\b(buy|checkout|subscribe|upgrade|choose plan|select plan|start plan)\b/i.test(clean) || /\/(checkout|billing|subscribe)/.test(target)) {
    intent = 'checkout';
  } else if (/\b(download|ebook|template|checklist|audit|calculator|guide)\b/i.test(clean)) {
    intent = 'lead_magnet';
  } else if (/\b(submit|contact|inquire|get in touch|send message)\b/i.test(clean) || /\/contact/.test(target)) {
    intent = 'contact';
  } else if (/\b(pricing|plans|compare)\b/i.test(clean) || /\/pricing/.test(target)) {
    intent = 'pricing';
  }

  let friction = 'neutral';
  if (GENERIC_HIGH_FRICTION_CTA_RE.test(clean)) {
    friction = 'generic_high_friction';
  } else if (LOW_FRICTION_CTA_RE.test(clean) || intent === 'free_trial' || intent === 'lead_magnet') {
    friction = 'low_friction_value';
  } else if (intent === 'demo' || intent === 'contact') {
    friction = 'generic_high_friction';
  }

  return { intent, friction };
}

function resolveFieldLabel(fieldNode, labelByFor) {
  const id = getAttr(fieldNode, 'id');
  if (id && labelByFor.has(id)) return labelByFor.get(id);
  let curr = fieldNode.parent;
  while (curr && curr.tag !== 'form' && curr.tag !== 'document') {
    if (curr.tag === 'label') {
      const txt = getTextContent(curr);
      if (txt) return txt;
    }
    curr = curr.parent;
  }
  return (
    getAttr(fieldNode, 'aria-label') ||
    getAttr(fieldNode, 'placeholder') ||
    getAttr(fieldNode, 'name') ||
    ''
  ).trim();
}

function auditSingleForm(formNode, pageUrl) {
  const labelByFor = new Map();
  for (const labelEl of findByTag(formNode, 'label')) {
    const forId = getAttr(labelEl, 'for');
    if (forId) labelByFor.set(forId, getTextContent(labelEl));
  }

  const controls = findByTag(formNode, ['input', 'select', 'textarea']);
  const fields = [];
  const utmFields = [];

  for (const ctrl of controls) {
    const type = (
      getAttr(ctrl, 'type') ||
      (ctrl.tag === 'textarea' ? 'textarea' : ctrl.tag === 'select' ? 'select' : 'text')
    ).toLowerCase();
    if (type === 'submit' || type === 'button' || type === 'reset' || type === 'image') continue;

    const name = getAttr(ctrl, 'name') || '';
    const hidden = type === 'hidden';
    const required = getAttr(ctrl, 'required') !== null || getAttr(ctrl, 'aria-required') === 'true';
    const placeholder = getAttr(ctrl, 'placeholder') || '';
    const label = resolveFieldLabel(ctrl, labelByFor);

    if (hidden && /^(utm_|gclid|fbclid|msclkid|ref|source)/i.test(name)) {
      utmFields.push(name);
    }

    fields.push({
      tag: ctrl.tag,
      name: name || null,
      type,
      label: label || null,
      placeholder: placeholder || null,
      required,
      hidden
    });
  }

  const visibleFields = fields.filter((f) => !f.hidden);
  const requiredFields = visibleFields.filter((f) => f.required);
  const descriptor = (f) => `${f.name || ''} ${f.label || ''} ${f.placeholder || ''} ${f.type}`.toLowerCase();

  const asksPhone = visibleFields.some((f) => f.type === 'tel' || /\b(phone|mobile|tel|whatsapp)\b/.test(descriptor(f)));
  const asksCompany = visibleFields.some((f) => /\b(company|organization|organisation|business|team size|employees)\b/.test(descriptor(f)));
  const asksCreditCard = visibleFields.some((f) => /\b(card|cvv|cvc|cc-number|credit card|expir)\b/.test(descriptor(f)));

  const submitBtn = findElements(
    formNode,
    (el) => el.tag === 'button' || (el.tag === 'input' && ['submit', 'button'].includes((getAttr(el, 'type') || '').toLowerCase()))
  )[0];
  const submitText = submitBtn
    ? submitBtn.tag === 'input'
      ? getAttr(submitBtn, 'value') || 'Submit'
      : getTextContent(submitBtn) || 'Submit'
    : 'Submit';

  const genericSubmit = GENERIC_HIGH_FRICTION_CTA_RE.test(submitText.trim());

  let friction = 0;
  friction += Math.min(50, visibleFields.length * 9);
  friction += Math.min(20, requiredFields.length * 4);
  if (asksPhone) friction += 15;
  if (asksCompany) friction += 8;
  if (asksCreditCard) friction += 20;
  if (genericSubmit) friction += 8;
  const formFrictionIndex = Math.min(100, friction);

  return {
    sourceUrl: pageUrl,
    line: formNode.line || 1,
    visibleFieldCount: visibleFields.length,
    requiredFieldCount: requiredFields.length,
    asksPhone,
    asksCompany,
    asksCreditCard,
    utmFields,
    submitText: submitText.trim(),
    genericSubmit,
    formFrictionIndex,
    fields
  };
}

function extractHeroInfo(root, pageUrl) {
  const body = findByTag(root, 'body')[0] || root;
  const h1 = findByTag(body, 'h1')[0] || null;
  const h1Text = h1 ? getTextContent(h1).trim() : null;

  let heroContainer = null;
  if (h1) {
    let curr = h1.parent;
    while (curr && curr.tag !== 'document') {
      if (curr.tag === 'section' || curr.tag === 'header' || hasClass(curr, /hero|banner|above-fold|intro/)) {
        heroContainer = curr;
        break;
      }
      if (curr.tag === 'main' || curr.tag === 'body') {
        heroContainer = curr;
        break;
      }
      curr = curr.parent;
    }
  }
  const scope = heroContainer || body;
  const paragraphs = findByTag(scope, 'p').map((p) => getTextContent(p).trim()).filter((t) => t.length >= 12);
  const subheadline = paragraphs[0] || null;

  const heroCtas = [];
  for (const el of findByTag(scope, ['a', 'button'])) {
    if (hasAncestorTag(el, 'nav') && !hasClass(el, /btn|button|cta|primary/)) continue;
    const text = getTextContent(el).trim();
    const href = el.tag === 'a' ? resolveUrl(getAttr(el, 'href'), pageUrl) : null;
    if (!text || text.length > 60) continue;
    if (el.tag === 'button' || hasClass(el, /btn|button|cta|primary|secondary/) || ACTIONABLE_CTA_RE.test(text)) {
      heroCtas.push({ text, href, isPrimaryCandidate: !hasClass(el, /secondary|ghost|outline|link/) });
    }
  }

  return {
    h1: h1Text,
    h1WordCount: h1Text ? h1Text.split(/\s+/).filter(Boolean).length : 0,
    subheadline,
    heroCtas,
    primaryCtaText: heroCtas[0]?.text || null
  };
}

function extractPagePricingSignals(root, pageUrl) {
  const body = findByTag(root, 'body')[0] || root;
  const visibleText = getTextContent(body);
  const isPricingUrl = /\/(pricing|plans|packages|tiers|billing)/i.test(pageUrl);

  const priceMentions = [];
  let m;
  PRICE_REGEX.lastIndex = 0;
  while ((m = PRICE_REGEX.exec(visibleText)) !== null) {
    const amount = Number.parseFloat(m[3].replace(/,/g, ''));
    if (!Number.isFinite(amount)) continue;
    const after = visibleText.slice(m.index + m[0].length, m.index + m[0].length + 4).trim();
    if (/^[MBK]\b/i.test(after) && !m[4]) continue;
    const ctx = visibleText.slice(Math.max(0, m.index - 40), Math.min(visibleText.length, m.index + m[0].length + 45));
    if (isPricingUrl || m[4] || /\b(plan|tier|pricing|month|year|seat|user|billed|starts at)\b/i.test(ctx)) {
      priceMentions.push({ raw: m[0].trim(), amount, cadence: m[4] || null });
    }
  }

  const tierCards = findElements(
    body,
    (el) => ['div', 'section', 'article', 'li'].includes(el.tag) && hasClass(el, /tier|plan|pricing[-_ ]card|price[-_ ]card|package/)
  );
  const tiers = [];
  for (const card of tierCards) {
    const cardText = getTextContent(card);
    const headEl = findByTag(card, ['h2', 'h3', 'h4', 'strong'])[0];
    const name = headEl ? getTextContent(headEl).trim() : '';
    if (name && name.length <= 40) {
      tiers.push({ name, hasNumericPrice: /\$\d|€\d|£\d|₹\d/i.test(cardText) });
    }
  }

  const trials = visibleText.match(/\b(\d{1,2}[- ]day\s+free\s+trial|no\s+credit\s+card\s+required|free\s+forever\s+plan|start\s+for\s+free)\b/gi) || [];
  const guarantees = visibleText.match(/\b(\d{1,3}[- ]day\s+money[- ]back\s+guarantee|money[- ]back\s+guarantee|full\s+refund\s+guarantee|cancel\s+anytime|no\s+lock[- ]in|risk[- ]free|\d{2}(?:\.\d{1,2})?%\s+uptime\s+sla)\b/gi) || [];
  const isDemoGated = /\b(request a? ?demo|book a? ?demo|contact sales|custom pricing)\b/i.test(visibleText) && priceMentions.length === 0;

  return {
    hasTransparentPricing: priceMentions.length > 0 || tiers.some((t) => t.hasNumericPrice),
    isDemoGated,
    priceMentions,
    tiers,
    trials: [...new Set(trials.map((t) => t.trim()))],
    guarantees: [...new Set(guarantees.map((g) => g.trim()))]
  };
}

function extractPageSocialProof(root) {
  const body = findByTag(root, 'body')[0] || root;
  const text = getTextContent(body);

  const logos = new Set();
  const logoContainers = findElements(
    body,
    (el) =>
      hasClass(el, /logo[-_ ]?(strip|bar|grid|wall|cloud)|trusted[-_ ]by|customer[-_ ]logos/) ||
      /trusted|logos/i.test(getAttr(el, 'aria-label') || '')
  );
  for (const container of logoContainers) {
    for (const img of findByTag(container, 'img')) {
      const alt = (getAttr(img, 'alt') || '').replace(/\blogo\b/gi, '').trim();
      if (alt && alt.length >= 2) logos.add(alt);
    }
  }

  const testimonials = [];
  for (const bq of findElements(body, (el) => el.tag === 'blockquote' || hasClass(el, /testimonial|quote[-_ ]card/))) {
    const q = getTextContent(bq).trim();
    if (q.length >= 20 && q.length <= 500) testimonials.push(q);
  }

  const numericClaims =
    text.match(/\b(?:\d{1,3}(?:,\d{3})+\+?|\d+(?:\.\d+)?[KMB]\+?)\s+(?:teams|companies|customers|users|businesses|brands|developers|agencies)|\b\d+(?:\.\d+)?x\s+(?:faster|roi|lift)|\b\d{1,3}%\s+(?:faster|increase|reduction|improvement|uptime)\b/gi) ||
    [];

  const reviewPlatforms = REVIEW_PLATFORMS.filter((rp) => rp.regex.test(text)).map((rp) => rp.name);
  const certifications = CERTIFICATIONS.filter((c) => c.regex.test(text)).map((c) => c.name);

  return {
    logos: [...logos],
    testimonials: [...new Set(testimonials)],
    numericClaims: [...new Set(numericClaims)],
    reviewPlatforms,
    certifications
  };
}

/**
 * Run Conversion Funnel Audit across scanned live pages (max 25 pts).
 * @param {any} siteScan
 */
export function auditConversionFunnel(siteScan) {
  const okPages = (siteScan.pages || []).filter((p) => p.ok);
  const homepage = okPages.find((p) => p.bucket === 'homepage') || okPages[0] || null;
  const homeUrl = homepage?.finalUrl || homepage?.url || siteScan.meta?.entryUrl || '';

  const ctasMap = new Map();
  const forms = [];
  let hasTransparentPricing = false;
  let isDemoGated = false;
  const allPrices = [];
  const allTiers = [];
  const trialsSet = new Set();
  const guaranteesSet = new Set();
  const logosSet = new Set();
  const testimonialsSet = new Set();
  const numericClaimsSet = new Set();
  const reviewPlatformsSet = new Set();
  const certsSet = new Set();

  let hero = { h1: null, h1WordCount: 0, subheadline: null, heroCtas: [], primaryCtaText: null };

  for (const page of okPages) {
    const root = page.root || parseHtml(page.html || '');
    const pageUrl = page.finalUrl || page.url;

    if (page === homepage) {
      hero = extractHeroInfo(root, pageUrl);
    }

    // Collect CTAs across all pages
    for (const el of findByTag(root, ['a', 'button'])) {
      const text = getTextContent(el).trim();
      const href = el.tag === 'a' ? resolveUrl(getAttr(el, 'href'), pageUrl) : null;
      if (!text || text.length > 65) continue;
      if (el.tag === 'button' || hasClass(el, /btn|button|cta|primary/) || ACTIONABLE_CTA_RE.test(text)) {
        const cls = classifyCta(text, href);
        const key = `${text.toLowerCase()}::${href || ''}`;
        if (!ctasMap.has(key)) {
          ctasMap.set(key, { text, href, sourceUrl: pageUrl, line: el.line || 1, ...cls });
        }
      }
    }

    for (const formNode of findByTag(root, 'form')) {
      forms.push(auditSingleForm(formNode, pageUrl));
    }

    const pr = extractPagePricingSignals(root, pageUrl);
    if (pr.hasTransparentPricing) hasTransparentPricing = true;
    if (pr.isDemoGated) isDemoGated = true;
    allPrices.push(...pr.priceMentions);
    allTiers.push(...pr.tiers);
    pr.trials.forEach((t) => trialsSet.add(t));
    pr.guarantees.forEach((g) => guaranteesSet.add(g));

    const sp = extractPageSocialProof(root);
    sp.logos.forEach((l) => logosSet.add(l));
    sp.testimonials.forEach((t) => testimonialsSet.add(t));
    sp.numericClaims.forEach((n) => numericClaimsSet.add(n));
    sp.reviewPlatforms.forEach((r) => reviewPlatformsSet.add(r));
    sp.certifications.forEach((c) => certsSet.add(c));
  }

  const uniqueCtas = Array.from(ctasMap.values());
  const lowFrictionCtas = uniqueCtas.filter((c) => c.friction === 'low_friction_value');
  const genericCtas = uniqueCtas.filter((c) => c.friction === 'generic_high_friction');
  const brokenCtaLinks = siteScan.linkCheck?.brokenCtaLinks || [];
  const brokenNavLinks = siteScan.linkCheck?.brokenNavLinks || [];

  const avgFormFriction =
    forms.length > 0 ? Math.round(forms.reduce((s, f) => s + f.formFrictionIndex, 0) / forms.length) : 0;
  const maxFormFriction =
    forms.length > 0 ? Math.max(...forms.map((f) => f.formFrictionIndex)) : 0;

  const trials = [...trialsSet];
  const guarantees = [...guaranteesSet];
  const logos = [...logosSet];
  const testimonials = [...testimonialsSet];
  const numericClaims = [...numericClaimsSet];
  const certifications = [...certsSet];
  const reviewPlatforms = [...reviewPlatformsSet];

  // Scoring across 5 conversion sub-dimensions (25 pts total)
  // 1. Above-the-Fold 5-Sec Clarity (6 pts)
  let clarityScore = 0;
  if (hero.h1) clarityScore += 2;
  if (hero.h1 && hero.h1WordCount > 0 && hero.h1WordCount <= 14) clarityScore += 2;
  if (hero.subheadline) clarityScore += 1;
  if (hero.heroCtas.length > 0) clarityScore += 1;

  // 2. CTA Hierarchy & Broken Link Health (7 pts)
  let ctaScore = 0;
  if (uniqueCtas.length > 0) {
    const lowRatio = lowFrictionCtas.length / uniqueCtas.length;
    ctaScore += 3 + Math.round(lowRatio * 4);
    if (genericCtas.length > lowFrictionCtas.length) ctaScore -= 2;
    const heroPrimaryCount = hero.heroCtas.filter((c) => c.isPrimaryCandidate).length;
    if (heroPrimaryCount > 2) ctaScore -= 1;
  }
  if (brokenCtaLinks.length > 0) {
    ctaScore = Math.max(0, ctaScore - Math.min(6, brokenCtaLinks.length * 4));
  }
  ctaScore = Math.max(0, Math.min(7, ctaScore));

  // 3. Form Friction (5 pts)
  let formScore = 5;
  if (forms.length > 0) {
    if (maxFormFriction >= 65) formScore = 0.5;
    else if (maxFormFriction >= 45) formScore = 2;
    else if (maxFormFriction >= 28) formScore = 3.5;
    else formScore = 5;
  } else {
    // Self-serve links without blocking forms get 4.5
    formScore = uniqueCtas.length > 0 ? 4.5 : 2;
  }

  // 4. Pricing & Risk Reversal (4 pts)
  let pricingScore = 0;
  if (hasTransparentPricing) pricingScore += 2;
  else if (!isDemoGated) pricingScore += 0.5;
  if (trials.length > 0) pricingScore += 1;
  if (guarantees.length > 0) pricingScore += 1;

  // 5. Social Proof Density (3 pts)
  let proofScore = 0;
  if (logos.length >= 2 || reviewPlatforms.length > 0) proofScore += 1;
  if (testimonials.length >= 1) proofScore += 1;
  if (numericClaims.length >= 1 || certifications.length >= 1) proofScore += 1;

  const score = Number(Math.max(0, Math.min(25, clarityScore + ctaScore + formScore + pricingScore + proofScore)).toFixed(1));

  // Build actionable findings
  const findings = [];

  for (const broken of brokenCtaLinks) {
    findings.push({
      id: `broken-cta-link-${broken.status || 'err'}`,
      pillar: 'conversion',
      title: `Fix broken primary CTA link returning HTTP ${broken.status || 'ERR'}`,
      severity: 'critical',
      evidenceSnippet: `CTA "${broken.label || 'Link'}" points to ${broken.url} (HTTP ${broken.status || broken.error})`,
      sourceUrl: broken.sourcePage || homeUrl,
      localElementHint: 'cta_button',
      localTextHint: broken.label || '',
      recommendedFix: `Point "${broken.label}" directly to a live 200 OK signup/checkout route (or restore ${broken.url}).`,
      qaCheck: `HTTP HEAD/GET on ${broken.url} returns 200 OK with zero 404/5xx error.`,
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  for (const brokenNav of brokenNavLinks.slice(0, 3)) {
    findings.push({
      id: `broken-internal-link-${brokenNav.status || 'err'}`,
      pillar: 'conversion',
      title: `Repair dead internal navigation link (${brokenNav.status || 'ERR'})`,
      severity: 'high',
      evidenceSnippet: `Link "${brokenNav.label || brokenNav.url}" returned HTTP ${brokenNav.status || brokenNav.error}`,
      sourceUrl: brokenNav.sourcePage || homeUrl,
      localElementHint: 'cta_button',
      localTextHint: brokenNav.label || '',
      recommendedFix: `Update or redirect ${brokenNav.url} to the active destination URL.`,
      qaCheck: `Link checker confirms HTTP 200 OK for ${brokenNav.url}.`,
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  if (!hero.h1) {
    findings.push({
      id: 'missing-hero-h1',
      pillar: 'conversion',
      title: 'Add a clear value-driven Hero H1 above the fold',
      severity: 'critical',
      evidenceSnippet: 'Zero <h1> element detected on homepage.',
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: '',
      recommendedFix: 'Write a <= 12-word outcome-first <h1> naming the target buyer, mechanism, and measurable benefit.',
      qaCheck: 'Homepage renders exactly one visible <h1> above the fold with <= 14 words.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: true,
      effort: 'Low'
    });
  } else if (hero.h1WordCount > 14 || !hero.subheadline) {
    findings.push({
      id: 'weak-above-the-fold-clarity',
      pillar: 'conversion',
      title: 'Sharpen 5-second above-the-fold Hero H1 + Subheadline hierarchy',
      severity: 'high',
      evidenceSnippet: `H1 (${hero.h1WordCount} words): "${hero.h1}"${hero.subheadline ? '' : ' | Missing hero subheadline <p>'}`,
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: hero.h1,
      recommendedFix: 'Tighten H1 to <= 12 words passing the 5-second test and pair with a 1-sentence proof/mechanism subheadline.',
      qaCheck: 'Hero H1 is <= 14 words and immediately followed by a visible value subheadline.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  if (genericCtas.length > 0 && (genericCtas.length >= lowFrictionCtas.length || hero.heroCtas.some((c) => GENERIC_HIGH_FRICTION_CTA_RE.test(c.text)))) {
    findings.push({
      id: 'generic-high-friction-ctas',
      pillar: 'conversion',
      title: 'Replace generic high-friction CTAs with value-first micro-commitments',
      severity: 'high',
      evidenceSnippet: genericCtas.slice(0, 4).map((c) => `"${c.text}"`).join(', '),
      sourceUrl: genericCtas[0].sourceUrl || homeUrl,
      localElementHint: 'cta_button',
      localTextHint: genericCtas[0].text,
      recommendedFix: 'Replace generic buttons ("Submit", "Learn More", "Sign Up") with specific outcome CTAs + reassurance microcopy (e.g., "Start Free 14-Day Audit — No Credit Card").',
      qaCheck: 'Zero generic primary CTAs ("Submit", "Learn More", "Click Here") remain in hero or forms.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: true,
      effort: 'Low'
    });
  }

  const highFrictionForm = forms.slice().sort((a, b) => b.formFrictionIndex - a.formFrictionIndex)[0];
  if (highFrictionForm && highFrictionForm.formFrictionIndex >= 45) {
    findings.push({
      id: 'high-friction-form',
      pillar: 'conversion',
      title: `Cut high-friction lead form (${highFrictionForm.visibleFieldCount} fields, Index ${highFrictionForm.formFrictionIndex}/100)`,
      severity: highFrictionForm.formFrictionIndex >= 65 ? 'critical' : 'high',
      evidenceSnippet: `Form on ${highFrictionForm.sourceUrl} has ${highFrictionForm.visibleFieldCount} visible fields${highFrictionForm.asksPhone ? ', asks phone number' : ''}${highFrictionForm.asksCompany ? ', asks company/team size' : ''}; submit: "${highFrictionForm.submitText}"`,
      sourceUrl: highFrictionForm.sourceUrl,
      localElementHint: 'form',
      localTextHint: highFrictionForm.submitText,
      recommendedFix: 'Reduce initial signup/lead capture to <= 2 fields (e.g., Work Email + Optional Name), remove mandatory phone gates, and defer enrichment to post-signup onboarding.',
      qaCheck: 'Form Friction Index drops below 30/100 with <= 3 visible fields and zero mandatory phone input.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: true,
      effort: 'Medium'
    });
  }

  if (!hasTransparentPricing) {
    findings.push({
      id: 'missing-pricing-transparency',
      pillar: 'conversion',
      title: 'Publish transparent anchor pricing tiers to remove evaluation friction',
      severity: 'high',
      evidenceSnippet: isDemoGated
        ? 'Pricing gated behind "Contact Sales / Request Demo" with zero numeric tiers found.'
        : 'Zero transparent numeric pricing tiers found across crawled pages.',
      sourceUrl: okPages.find((p) => p.bucket === 'pricing')?.finalUrl || homeUrl,
      localElementHint: 'pricing',
      localTextHint: 'pricing',
      recommendedFix: 'Expose clear tier names, numeric monthly/annual pricing, and an explicit recommended middle anchor tier.',
      qaCheck: 'Pricing page or section displays concrete numeric tier pricing and billing cadence.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: true,
      effort: 'Medium'
    });
  }

  if (guarantees.length === 0) {
    findings.push({
      id: 'missing-risk-reversal',
      pillar: 'conversion',
      title: 'Add explicit risk-reversal guarantee & click-trigger reassurance near CTAs',
      severity: 'high',
      evidenceSnippet: '0 money-back guarantees, SLA commitments, or "no credit card required" reassurances detected.',
      sourceUrl: okPages.find((p) => p.bucket === 'pricing')?.finalUrl || homeUrl,
      localElementHint: 'pricing',
      localTextHint: 'guarantee',
      recommendedFix: 'Place a verifiable guarantee (e.g., "14-day free trial • Cancel in 1 click • 30-day money-back guarantee") directly under primary CTAs and pricing cards.',
      qaCheck: 'Explicit risk-reversal copy appears adjacent to hero CTA and pricing tiers.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (testimonials.length === 0 && numericClaims.length === 0) {
    findings.push({
      id: 'thin-social-proof',
      pillar: 'conversion',
      title: 'Add attributed customer proof & verified outcome metrics near key CTAs',
      severity: 'medium',
      evidenceSnippet: `Found ${logos.length} logos, ${testimonials.length} testimonials, ${numericClaims.length} numeric claims, ${certifications.length} certifications.`,
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: 'customer',
      recommendedFix: 'Insert real customer quote(s) with full name/role and verifiable outcome stats using [INSERT: verified customer metric + attribution] slots—never invent stats.',
      qaCheck: 'At least 1 attributed testimonial and 1 quantified customer proof metric appear on the page.',
      aboveFold: false,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Medium'
    });
  }

  return {
    pillar: 'conversion',
    label: 'Conversion Funnel & Friction',
    score,
    maxScore: 25,
    subscores: {
      aboveFoldClarity: { score: clarityScore, max: 6 },
      ctaHealth: { score: ctaScore, max: 7 },
      formFriction: { score: formScore, max: 5 },
      pricingAndRiskReversal: { score: pricingScore, max: 4 },
      socialProof: { score: proofScore, max: 3 }
    },
    metrics: {
      hero,
      ctaCount: uniqueCtas.length,
      lowFrictionCtaCount: lowFrictionCtas.length,
      genericCtaCount: genericCtas.length,
      brokenCtaCount: brokenCtaLinks.length,
      brokenNavCount: brokenNavLinks.length,
      ctas: uniqueCtas,
      formCount: forms.length,
      avgFormFrictionIndex: avgFormFriction,
      maxFormFrictionIndex: maxFormFriction,
      forms,
      hasTransparentPricing,
      isDemoGated,
      priceAmounts: allPrices.map((p) => p.amount),
      tiers: allTiers,
      trials,
      guarantees,
      logos,
      testimonialsCount: testimonials.length,
      numericClaims,
      reviewPlatforms,
      certifications
    },
    findings
  };
}
