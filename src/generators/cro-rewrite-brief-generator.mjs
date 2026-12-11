/**
 * CRO Rewrite Brief Generator.
 * Generates section-by-section rewrite briefs (Hero, Value Prop, Social Proof, Pricing, Primary CTA)
 * formatted natively for saimrohe11/cro-content-writer, including current live copy, exact flaws,
 * rival benchmark, counter-positioning angle, and originality guard constraints.
 */

/**
 * Generate structured rewrite briefs for weak copy sections.
 * @param {any} patchPlan
 */
export function generateCroRewriteBriefs(patchPlan) {
  const copyAudit = patchPlan.audits?.copy || {};
  const convMetrics = patchPlan.audits?.conversion?.metrics || {};
  const diff = patchPlan.competitiveDiff || {};
  const leadRival = (diff.competitorsSummary || [])[0] || null;
  const mustAvoid = diff.mustAvoidCliches || [];

  const slopList = [...new Set((copyAudit.slopHits || []).map((s) => s.label))];
  const briefs = [];

  // 1. Hero Section
  const heroText = [convMetrics.hero?.h1, convMetrics.hero?.subheadline].filter(Boolean).join(' — ') || '(Missing Hero Copy)';
  const heroFlaws = [];
  if (!convMetrics.hero?.h1) heroFlaws.push('Missing H1');
  if (convMetrics.hero?.h1WordCount > 14) heroFlaws.push(`H1 too long (${convMetrics.hero.h1WordCount} words > 14)`);
  if (!convMetrics.hero?.subheadline) heroFlaws.push('Missing clear value subheadline');
  if (slopList.length > 0) heroFlaws.push(`AI-slop clichés present (${slopList.slice(0, 4).join(', ')})`);
  if (copyAudit.stats?.pronounRatio !== 'infinity' && copyAudit.stats?.pronounRatio < 1.5) {
    heroFlaws.push(`Low customer-centricity (you:we ${copyAudit.stats.pronounRatio}:1)`);
  }

  briefs.push({
    section: 'Hero (Above the Fold)',
    priority: 'P0',
    currentLiveCopy: heroText,
    exactFlaws: heroFlaws.length > 0 ? heroFlaws : ['Sharpen 5-second mechanism specificity and proof'],
    competitorClaim: leadRival
      ? `${leadRival.domain} H1: "${leadRival.heroH1 || 'N/A'}" (Copy ${leadRival.scores?.copyStrengthScore}/100)`
      : 'No competitor X-Ray provided',
    counterPositioningAngle:
      leadRival
        ? `Bypass ${leadRival.domain}'s generic framing with a <= 12-word buyer-first outcome headline naming your concrete mechanism + [INSERT: verified setup time or metric].`
        : 'Lead with buyer pain -> named mechanism -> measurable outcome in <= 12 words, keeping FK Grade <= 9.5.',
    croContentWriterPrompt:
      `Using cro-content-writer, rewrite the Hero H1 (<= 12 words), 1-sentence subheadline, primary low-friction CTA, and click-trigger reassurance. Strip clichés (${slopList.concat(mustAvoid).slice(0, 6).join(', ') || 'all AI slop'}), enforce you:we >= 2:1, insert [INSERT: verified proof] for unverified claims, and keep < 5% 5-gram overlap against rival copy.`
  });

  // 2. Primary CTA & Risk-Reversal Microcopy
  const genericCtas = (convMetrics.ctas || []).filter((c) => c.friction === 'generic_high_friction');
  briefs.push({
    section: 'Primary CTA & Click-Trigger Reassurance',
    priority: convMetrics.brokenCtaCount > 0 || genericCtas.length > 0 ? 'P0' : 'P1',
    currentLiveCopy:
      (convMetrics.ctas || []).slice(0, 4).map((c) => `[${c.text}] -> ${c.href || 'button'}`).join(' | ') || 'No clear primary CTA',
    exactFlaws: [
      ...(convMetrics.brokenCtaCount > 0 ? [`${convMetrics.brokenCtaCount} broken CTA URL(s)`] : []),
      ...(genericCtas.length > 0 ? [`Generic high-friction CTAs: ${genericCtas.map((c) => `"${c.text}"`).join(', ')}`] : []),
      ...(convMetrics.guarantees?.length === 0 ? ['Zero risk-reversal microcopy beneath CTA'] : [])
    ],
    competitorClaim: leadRival
      ? `${leadRival.domain} CTA: "${leadRival.heroPrimaryCta || 'N/A'}"`
      : 'No competitor X-Ray provided',
    counterPositioningAngle:
      'Replace generic verb+noun gates ("Submit", "Request Demo") with immediate value micro-commitments + zero-risk reassurance ("No credit card • Cancel in 1 click").',
    croContentWriterPrompt:
      `Using cro-content-writer, write 3 action-first primary CTA variants + 1-line click-trigger reassurance bullets addressing switching anxiety. Avoid all generic CTA labels ("Submit", "Learn More", "Sign Up").`
  });

  // 3. Value Proposition & Mechanism Block
  briefs.push({
    section: 'Core Value Proposition & Workflow Proof',
    priority: 'P1',
    currentLiveCopy: copyAudit.sections?.valueProp || '(No dedicated value-proposition section extracted)',
    exactFlaws: [
      ...(copyAudit.stats?.vagueIntensifiers > 1 ? [`${copyAudit.stats.vagueIntensifiers} vague intensifiers without hard numbers`] : []),
      ...(copyAudit.stats?.passiveConstructions > 0 ? [`${copyAudit.stats.passiveConstructions} passive constructions`] : []),
      ...(copyAudit.stats?.fkGrade > 10.5 ? [`Reading grade ${copyAudit.stats.fkGrade} exceeds 10.5 ceiling`] : [])
    ],
    competitorClaim: leadRival
      ? `${leadRival.domain} Form Friction ${leadRival.scores?.conversionArchitectureScore}/100 Conv`
      : 'No competitor X-Ray provided',
    counterPositioningAngle:
      'Contrast Old Manual Way vs. Your Mechanism in 3 scannable Problem -> Mechanism -> Outcome blocks with <= 16-word sentences.',
    croContentWriterPrompt:
      `Using cro-content-writer, rewrite the Value Proposition section using 3 scannable Mechanism cards (Problem -> How It Works -> Quantified Outcome). Use [INSERT: verified customer metric] slots wherever empirical proof is missing.`
  });

  // 4. Social Proof & Trust Anchor
  briefs.push({
    section: 'Social Proof, Logos & Compliance Block',
    priority: convMetrics.testimonialsCount === 0 ? 'P1' : 'P2',
    currentLiveCopy: copyAudit.sections?.socialProof || `Logos: ${convMetrics.logos?.length || 0}, Testimonials: ${convMetrics.testimonialsCount || 0}`,
    exactFlaws: [
      ...(convMetrics.testimonialsCount === 0 ? ['Zero attributed customer testimonials'] : []),
      ...(convMetrics.numericClaims?.length === 0 ? ['Zero quantified customer outcome claims'] : []),
      ...(convMetrics.certifications?.length === 0 ? ['No visible SOC 2 / GDPR / ISO trust cues'] : [])
    ],
    competitorClaim: leadRival
      ? `${leadRival.domain} Conv Score ${leadRival.scores?.conversionArchitectureScore}/100`
      : 'No competitor X-Ray provided',
    counterPositioningAngle:
      'Pair every hero/pricing claim with real attributed customer quotes (Name, Title, Company) and authentic compliance badges using strict [INSERT: ...] placeholders for missing proof.',
    croContentWriterPrompt:
      `Using cro-content-writer, structure a conversion-focused Social Proof block with explicit [INSERT: verified customer quote + metric + attribution] slots and compliance badges near the primary CTA.`
  });

  // 5. Pricing & Risk Reversal
  briefs.push({
    section: 'Pricing Tiers, Anchoring & Guarantee Box',
    priority: !convMetrics.hasTransparentPricing || convMetrics.guarantees?.length === 0 ? 'P1' : 'P2',
    currentLiveCopy: copyAudit.sections?.pricing || (convMetrics.hasTransparentPricing ? 'Numeric pricing detected' : 'Opaque / Demo-gated pricing'),
    exactFlaws: [
      ...(!convMetrics.hasTransparentPricing ? ['Pricing lacks transparent numeric tiers'] : []),
      ...(convMetrics.guarantees?.length === 0 ? ['No money-back guarantee or SLA badge'] : [])
    ],
    competitorClaim: leadRival
      ? `${leadRival.domain} Pricing Score ${leadRival.scores?.conversionArchitectureScore}/100`
      : 'No competitor X-Ray provided',
    counterPositioningAngle:
      (diff.whiteSpaceOpportunities || [])[0]?.opportunity ||
      'Lead with transparent self-serve pricing tiers, annual savings callout, and a prominent 30-day unconditional guarantee.',
    croContentWriterPrompt:
      `Using cro-content-writer, rewrite the Pricing & Offer section with clear plan differentiation, "Most Popular" middle-tier anchor, FAQ objection handlers, and explicit risk reversal.`
  });

  return briefs;
}
