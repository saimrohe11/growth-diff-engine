/**
 * Pillar 2: Copy Quality Auditor (25 pts).
 * Implements the exact 7-metric deterministic scoring model from saimrohe11/cro-content-writer
 * (Readability FK Grade, 105+ AI-Slop Purity, Customer-Centricity you:we, Specificity & Proof,
 * Active Voice & Directness, Scannability & Rhythm, CTA Friction), plus optional external bridge
 * to cro-content-writer/scripts/cro-lint.mjs via --cro-writer-path.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  parseHtml,
  findByTag,
  findElements,
  getAttr,
  hasClass,
  getTextContent
} from '../scanner/html-parser.mjs';

export const AUDIENCE_PROFILES = {
  b2c: { label: 'B2C Consumer', minGrade: 5.0, maxGrade: 8.5 },
  b2b: { label: 'B2B / SaaS', minGrade: 7.0, maxGrade: 10.5 },
  technical: { label: 'Technical / DevTools', minGrade: 8.0, maxGrade: 12.0 }
};

export const BANNED_SLOP_ENTRIES = [
  { pattern: /\bunlock(?:s|ed|ing)?\s+the\s+power\b/gi, label: 'unlock the power', advice: 'Replace with the exact measurable capability or outcome.' },
  { pattern: /\bunlock(?:s|ed|ing)?\b/gi, label: 'unlock', advice: 'State the specific asset, workflow, or savings gained.' },
  { pattern: /\bunleash(?:es|ed|ing)?\b/gi, label: 'unleash', advice: 'Use a concrete action verb describing what the customer does.' },
  { pattern: /\belevate(?:s|d|ing)?\b/gi, label: 'elevate', advice: 'Specify what metric rises and by how much.' },
  { pattern: /\bsupercharge(?:s|d|ing)?\b/gi, label: 'supercharge', advice: 'State the exact speed multiplier or latency reduction.' },
  { pattern: /\bturbocharge(?:s|d|ing)?\b/gi, label: 'turbocharge', advice: 'Replace hype with quantified time or throughput saved.' },
  { pattern: /\brevolutionize(?:s|d|ing)?\b/gi, label: 'revolutionize', advice: 'Show how the mechanism differs from the old manual workflow.' },
  { pattern: /\brevolutionary\b/gi, label: 'revolutionary', advice: 'Name the concrete mechanism instead of claiming revolution.' },
  { pattern: /\bseamless(?:ly)?\b/gi, label: 'seamless(ly)', advice: 'Specify exact integration steps (e.g., "2 OAuth clicks, zero SQL").' },
  { pattern: /\bgame[- ]chang(?:er|ing)\b/gi, label: 'game-changer', advice: 'Replace with the concrete before/after business impact.' },
  { pattern: /\bdelve(?:s|d|ing)?\b/gi, label: 'delve', advice: 'Use direct verbs like "inspect", "audit", or "read".' },
  { pattern: /\btapestry\b/gi, label: 'tapestry', advice: 'Remove poetic AI filler; describe the real system or workflow.' },
  { pattern: /\bin today'?s fast[- ]paced (?:world|landscape|market|era)\b/gi, label: "in today's fast-paced world", advice: 'Delete throat-clearing opener; open directly on buyer pain.' },
  { pattern: /\bin today'?s digital (?:world|landscape|era|age)\b/gi, label: "in today's digital landscape", advice: 'Delete throat-clearing opener; open with the trigger event.' },
  { pattern: /\bever[- ]evolving (?:landscape|world|market)\b/gi, label: 'ever-evolving landscape', advice: 'Name the concrete market shift affecting the ICP right now.' },
  { pattern: /\bcutting[- ]edge\b/gi, label: 'cutting-edge', advice: 'Name the actual technology, protocol, or standard used.' },
  { pattern: /\bbleeding[- ]edge\b/gi, label: 'bleeding-edge', advice: 'Cite specific benchmarks or architectural advantages.' },
  { pattern: /\bnext[- ]level\b/gi, label: 'next-level', advice: 'Quantify the exact upgrade over the current alternative.' },
  { pattern: /\btake .*? to the next level\b/gi, label: 'take X to the next level', advice: 'State the exact next business milestone achieved.' },
  { pattern: /\bsynerg(?:y|ies|ize|istic)\b/gi, label: 'synergy', advice: 'Describe how two tools or teams share data directly.' },
  { pattern: /\bleverage(?:s|d|ing)?\b/gi, label: 'leverage', advice: 'Use "use", "connect", or "apply" for higher cognitive fluency.' },
  { pattern: /\bholistic(?:ally)?\b/gi, label: 'holistic', advice: 'List the exact channels or steps covered instead.' },
  { pattern: /\brobust (?:solution|platform|suite|system|engine)\b/gi, label: 'robust solution', advice: 'Cite uptime SLA, throughput limits, or edge cases handled.' },
  { pattern: /\brealm\b/gi, label: 'realm', advice: 'Name the concrete category or industry directly.' },
  { pattern: /\bembark(?:s|ed|ing)?\b/gi, label: 'embark', advice: 'Use "start" or "launch" with a concrete timeframe.' },
  { pattern: /\btestament\b/gi, label: 'testament', advice: 'Present the verified customer metric directly.' },
  { pattern: /\bparadigm shift\b/gi, label: 'paradigm shift', advice: 'Contrast "Old Way vs. New Way" concretely.' },
  { pattern: /\bharness(?:es|ed|ing)?\b/gi, label: 'harness', advice: 'Use "run", "sync", or "capture" with specific inputs.' },
  { pattern: /\bempower(?:s|ed|ing)?\b/gi, label: 'empower', advice: 'State what action the user can perform themselves now.' },
  { pattern: /\bbest[- ]in[- ]class\b/gi, label: 'best-in-class', advice: 'Replace self-praise with an independent rating or benchmark.' },
  { pattern: /\bworld[- ]class\b/gi, label: 'world-class', advice: 'Cite verifiable SLA, response time, or customer review score.' },
  { pattern: /\bstate[- ]of[- ]the[- ]art\b/gi, label: 'state-of-the-art', advice: 'State the exact technical spec or benchmark.' },
  { pattern: /\bfrictionless\b/gi, label: 'frictionless', advice: 'Quantify exact steps or seconds required to complete.' },
  { pattern: /\bstreamline(?:s|d|ing)?\b/gi, label: 'streamline', advice: 'Specify how many steps, tools, or hours are removed.' },
  { pattern: /\breimagine(?:s|d|ing)?\b/gi, label: 'reimagine', advice: 'Show the literal workflow change before vs. after.' },
  { pattern: /\bredefine(?:s|d|ing)?\b/gi, label: 'redefine', advice: 'State the concrete category differentiator.' },
  { pattern: /\bdisrupt(?:s|ed|ing|ive)?\b/gi, label: 'disrupt(ive)', advice: 'Explain what legacy cost or delay your mechanism eliminates.' },
  { pattern: /\bmission[- ]critical\b/gi, label: 'mission-critical', advice: 'Name the exact failure cost if the system goes down.' },
  { pattern: /\bend[- ]to[- ]end (?:solution|platform|visibility)\b/gi, label: 'end-to-end solution', advice: 'Name the exact start point and end artifact produced.' },
  { pattern: /\bturnkey (?:solution|system|platform)\b/gi, label: 'turnkey solution', advice: 'State exact setup minutes and included onboarding steps.' },
  { pattern: /\bactionable insights?\b/gi, label: 'actionable insights', advice: 'Name the exact alert, report, or decision triggered.' },
  { pattern: /\bdata[- ]driven (?:insights|decisions|growth|approach)\b/gi, label: 'data-driven insights', advice: 'Cite the exact metric or attribution feed displayed.' },
  { pattern: /\bsingle pane of glass\b/gi, label: 'single pane of glass', advice: 'List the exact 3–4 tools consolidated into one view.' },
  { pattern: /\bfuture[- ]proof(?:ed|ing)?\b/gi, label: 'future-proof', advice: 'Cite backward compatibility, API versioning, or open export.' },
  { pattern: /\bskyrocket(?:s|ed|ing)?\b/gi, label: 'skyrocket', advice: 'Insert a verified conversion lift % or state [INSERT: metric].' },
  { pattern: /\bmaximize (?:your )?(?:potential|efficiency|roi|productivity)\b/gi, label: 'maximize efficiency/potential', advice: 'Quantify hours saved or revenue recovered.' },
  { pattern: /\bdigital transformation\b/gi, label: 'digital transformation', advice: 'Name the legacy paper/spreadsheet process being replaced.' },
  { pattern: /\bthought leadership\b/gi, label: 'thought leadership', advice: 'Describe the specific research or tactical playbook.' },
  { pattern: /\bvalue[- ]add(?:ed)?\b/gi, label: 'value-add', advice: 'State the tangible bonus item and dollar value.' },
  { pattern: /\blow[- ]hanging fruit\b/gi, label: 'low-hanging fruit', advice: 'Name the quickest high-leverage fix by name.' },
  { pattern: /\bat the end of the day\b/gi, label: 'at the end of the day', advice: 'Delete filler idiom; state the bottom-line outcome.' },
  { pattern: /\bnavigating the complexities\b/gi, label: 'navigating the complexities', advice: 'Name the exact compliance, tax, or engineering hurdle.' },
  { pattern: /\bdynamic ecosystem\b/gi, label: 'dynamic ecosystem', advice: 'Name the actual platforms or partners connected.' },
  { pattern: /\bcomprehensive suite\b/gi, label: 'comprehensive suite', advice: 'List the 3 core tools included and why they belong together.' },
  { pattern: /\ball[- ]in[- ]one (?:solution|platform|tool)\b/gi, label: 'all-in-one solution', advice: 'Name which specific disconnected tools the buyer can cancel.' },
  { pattern: /\bunparalleled\b/gi, label: 'unparalleled', advice: 'Cite one concrete side-by-side differentiator.' },
  { pattern: /\bunmatched\b/gi, label: 'unmatched', advice: 'Prove the gap with a named competitor comparison.' },
  { pattern: /\bsecond to none\b/gi, label: 'second to none', advice: 'Replace hollow boast with verified G2/SLA numbers.' },
  { pattern: /\bcrafted with care\b/gi, label: 'crafted with care', advice: 'Cite exact materials, stitch density, or QA checks.' },
  { pattern: /\btailored to your (?:unique )?needs\b/gi, label: 'tailored to your needs', advice: 'Describe how configuration adapts to the user workflow.' },
  { pattern: /\bmade easy\b/gi, label: 'made easy', advice: 'Show the 3 concrete steps and exact setup duration.' },
  { pattern: /\beffortless(?:ly)?\b/gi, label: 'effortless(ly)', advice: 'Specify what manual task disappears and minutes saved.' },
  { pattern: /\blook no further\b/gi, label: 'look no further', advice: 'Delete cliché; present your core differentiation.' },
  { pattern: /\bbridge the gap\b/gi, label: 'bridge the gap', advice: 'Describe the exact handoff or sync between two steps.' },
  { pattern: /\bmove the needle\b/gi, label: 'move the needle', advice: 'Name the exact primary KPI impacted.' },
  { pattern: /\bboasts?\b/gi, label: 'boast(s)', advice: 'Use "includes" or state the verifiable spec directly.' },
  { pattern: /\bplethora\b/gi, label: 'plethora', advice: 'State the exact count (e.g., "42 integrations").' },
  { pattern: /\bmyriad\b/gi, label: 'myriad', advice: 'Replace vague literary filler with a specific number or list.' },
  { pattern: /\bbeacon\b/gi, label: 'beacon', advice: 'Remove AI metaphor; state the concrete industry role.' },
  { pattern: /\bcornerstone\b/gi, label: 'cornerstone', advice: 'Explain literally why downstream workflows depend on it.' },
  { pattern: /\bgold standard\b/gi, label: 'gold standard', advice: 'Name the actual industry certification (e.g., SOC 2 Type II).' },
  { pattern: /\bsilver bullet\b/gi, label: 'silver bullet', advice: 'State realistic boundaries and prerequisites honestly.' },
  { pattern: /\bsecret sauce\b/gi, label: 'secret sauce', advice: 'Explain the actual mechanism transparently.' },
  { pattern: /\bscale your business\b/gi, label: 'scale your business', advice: 'Specify exact revenue, order volume, or team capacity gained.' },
  { pattern: /\bgrow your business\b/gi, label: 'grow your business', advice: 'Name the specific pipeline, conversion, or retention lift.' },
  { pattern: /\bsave time and money\b/gi, label: 'save time and money', advice: 'Replace cliché with hours saved/week and $/mo reduced.' },
  { pattern: /\binnovative (?:solution|platform|approach|technology)\b/gi, label: 'innovative solution', advice: 'Explain what works differently from incumbents.' },
  { pattern: /\bgroundbreaking\b/gi, label: 'groundbreaking', advice: 'Cite specific patent, benchmark, or unique mechanism.' },
  { pattern: /\btrailblazing\b/gi, label: 'trailblazing', advice: 'Replace puffery with verifiable milestone or proof.' },
  { pattern: /\bhyper[- ]personalized\b/gi, label: 'hyper-personalized', advice: 'Show which user variables customize the output.' },
  { pattern: /\bbespoke (?:solution|experience|strategy)\b/gi, label: 'bespoke solution', advice: 'Describe the exact custom deliverable and timeline.' },
  { pattern: /\bcurated experience\b/gi, label: 'curated experience', advice: 'State what the buyer receives and how it was selected.' },
  { pattern: /\bunprecedented\b/gi, label: 'unprecedented', advice: 'Present concrete historical or benchmark comparisons.' },
  { pattern: /\btransformative\b/gi, label: 'transformative', advice: 'Show measurable before vs. after state.' },
  { pattern: /\bpivotal\b/gi, label: 'pivotal', advice: 'Explain the causal impact on revenue or risk.' },
  { pattern: /\bparamount\b/gi, label: 'paramount', advice: 'Use plain English ("critical" or state the risk of failure).' },
  { pattern: /\bindispensable\b/gi, label: 'indispensable', advice: 'Show retention data or why teams keep using it daily.' },
  { pattern: /\bspearhead(?:s|ed|ing)?\b/gi, label: 'spearhead', advice: 'Use plain active verb ("lead", "own", "run").' },
  { pattern: /\borchestrate(?:s|d|ing)?\b/gi, label: 'orchestrate', advice: 'Use buyer lexicon ("sync", "trigger", "route").' },
  { pattern: /\bpropel(?:s|led|ling)?\b/gi, label: 'propel', advice: 'Replace metaphor with specific downstream outcome.' },
  { pattern: /\bcatapult(?:s|ed|ing)?\b/gi, label: 'catapult', advice: 'Replace hyperbole with measured lift timeframe.' },
  { pattern: /\bignite(?:s|d|ing)?\b/gi, label: 'ignite', advice: 'Use concrete verb describing the user action.' },
  { pattern: /\bfoster(?:s|ed|ing)?\b/gi, label: 'foster', advice: 'Use plain direct verbs ("build", "increase", "encourage").' },
  { pattern: /\bcultivate(?:s|d|ing)?\b/gi, label: 'cultivate', advice: 'Use concrete verb showing measurable result.' },
  { pattern: /\bbolster(?:s|ed|ing)?\b/gi, label: 'bolster', advice: 'State exact metric improved.' },
  { pattern: /\baugment(?:s|ed|ing)?\b/gi, label: 'augment', advice: 'Specify how the workflow improves in plain words.' },
  { pattern: /\boptimize your workflow\b/gi, label: 'optimize your workflow', advice: 'Name the exact bottleneck removed (e.g., manual QA).' },
  { pattern: /\bboost productivity\b/gi, label: 'boost productivity', advice: 'Quantify tasks completed or engineering hours reclaimed.' },
  { pattern: /\bdrive growth\b/gi, label: 'drive growth', advice: 'Name the metric: demo rate, LTV, or paid checkout conversion.' },
  { pattern: /\bachieve your goals\b/gi, label: 'achieve your goals', advice: 'Name the buyer’s exact goal in VoC language.' },
  { pattern: /\bstand out from the crowd\b/gi, label: 'stand out from the crowd', advice: 'Name the specific competitive advantage.' },
  { pattern: /\bin a world where\b/gi, label: 'in a world where', advice: 'Cut movie-trailer opener; start on specific ICP friction.' },
  { pattern: /\bwhether you(?:'re| are) a .*? or\b/gi, label: "whether you're a X or Y", advice: 'Pick 1 sharp target reader instead of hedging.' },
  { pattern: /\bdelight(?:s|ed|ing|ful)?\s+(?:your\s+)?customers\b/gi, label: 'delight customers', advice: 'Cite measurable NPS, repeat order %, or CSAT improvement.' },
  { pattern: /\bnext[- ]gen(?:eration)?\b/gi, label: 'next-gen(eration)', advice: 'Explain the architectural difference from legacy tools.' },
  { pattern: /\bseamlessly integrate(?:s|d|ing)?\b/gi, label: 'seamlessly integrates', advice: 'State exact setup steps, auth protocol, and sync latency.' }
];

const VAGUE_INTENSIFIERS = [
  'fast', 'faster', 'fastest', 'easy', 'easier', 'easiest', 'best', 'amazing',
  'incredible', 'awesome', 'fantastic', 'wonderful', 'affordable', 'cheap',
  'powerful', 'simple', 'quick', 'modern', 'smart', 'smarter', 'premier',
  'superior', 'ultimate', 'great'
];

const PASSIVE_PARTICIPLE_EXCEPTIONS = new Set([
  'interested', 'tired', 'excited', 'satisfied', 'located', 'required',
  'included', 'verified', 'certified', 'ready', 'designed', 'built',
  'focused', 'based', 'used', 'automated', 'dedicated', 'encrypted',
  'trusted', 'backed', 'capped', 'paired', 'guaranteed', 'unlimited',
  'connected', 'synced', 'pre-filled', 'matched', 'tested', 'approved'
]);

const HEDGE_PATTERNS = [
  /\bvery\b/gi, /\breally\b/gi, /\bjust\b/gi, /\bmaybe\b/gi, /\bperhaps\b/gi,
  /\bactually\b/gi, /\bbasically\b/gi, /\bliterally\b/gi, /\bsimply\b/gi,
  /\bkind of\b/gi, /\bsort of\b/gi, /\bin order to\b/gi, /\bquite\b/gi, /\bsomewhat\b/gi
];

const GENERIC_CTA_REGEX =
  /^(?:submit|click here|learn more|sign up|buy now|register|download|order now|get started|send|continue|go|read more|see more)\b[.!?\s->]*$/i;

const REASSURANCE_KEYWORDS = [
  /no credit card/i, /cancel (?:anytime|in \d+)/i, /money[- ]back/i, /guarantee/i,
  /free (?:trial|shipping|return|exchange|audit|sandbox)/i, /takes \d+/i,
  /under \d+ (?:sec|min)/i, /read[- ]only/i, /zero (?:spam|risk|lock-in|contract|sql)/i,
  /no spam/i, /refund/i, /soc 2/i
];

export function countSyllables(rawWord) {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  if (word.length <= 3) return 1;
  let normalized = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  normalized = normalized.replace(/^y/, '');
  const matches = normalized.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function tokenizeWords(text) {
  return text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
}

function splitSentences(text) {
  const blocks = String(text || '').split(/\n+/).map((b) => b.trim()).filter(Boolean);
  const sentences = [];
  for (const block of blocks) {
    const normalized = /[.!?]$/.test(block) ? block : `${block}.`;
    const parts = normalized
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => tokenizeWords(s).length > 0);
    sentences.push(...parts);
  }
  return sentences;
}

/**
 * Deterministic 7-metric copy analyzer matching saimrohe11/cro-content-writer/scripts/cro-lint.mjs.
 * @param {string} rawText
 * @param {{ audience?: string, ctaLabels?: string[] }} [options]
 */
export function analyzeCopyText(rawText, options = {}) {
  const audienceKey = AUDIENCE_PROFILES[options.audience] ? options.audience : 'b2b';
  const profile = AUDIENCE_PROFILES[audienceKey];
  const text = typeof rawText === 'string' ? rawText : '';
  const lines = text.replace(/\r\n/g, '\n').split('\n');

  const sentences = splitSentences(text);
  const words = tokenizeWords(text);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const totalSyllables = words.reduce((s, w) => s + countSyllables(w), 0);

  // 1. Readability & Cognitive Fluency (15)
  let fkGrade = 0;
  let readabilityScore = 0;
  if (wordCount > 0) {
    const avgWps = wordCount / sentenceCount;
    const avgSpw = totalSyllables / wordCount;
    fkGrade = Number((0.39 * avgWps + 11.8 * avgSpw - 15.59).toFixed(1));
    if (fkGrade >= profile.minGrade && fkGrade <= profile.maxGrade) {
      readabilityScore = 15;
    } else if (fkGrade < profile.minGrade) {
      const gap = profile.minGrade - fkGrade;
      readabilityScore = fkGrade < 3.0 ? Math.max(8, 15 - (3.0 - fkGrade) * 2) : Math.max(12, 15 - gap * 0.8);
    } else {
      readabilityScore = Math.max(0, 15 - (fkGrade - profile.maxGrade) * 2.5);
    }
    readabilityScore = Number(readabilityScore.toFixed(1));
  }

  // 2. AI-Slop & Cliche Purity (20) — longest-match non-overlapping per line
  const slopHits = [];
  lines.forEach((lineText, idx) => {
    const cands = [];
    for (const entry of BANNED_SLOP_ENTRIES) {
      const rx = new RegExp(entry.pattern.source, 'gi');
      let m;
      while ((m = rx.exec(lineText)) !== null) {
        cands.push({
          line: idx + 1,
          start: m.index,
          end: m.index + m[0].length,
          phrase: m[0],
          label: entry.label,
          advice: entry.advice
        });
      }
    }
    cands.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
    const occupied = [];
    for (const c of cands) {
      if (!occupied.some((sp) => c.start < sp.end && c.end > sp.start)) {
        occupied.push({ start: c.start, end: c.end });
        slopHits.push(c);
      }
    }
  });
  const slopScore = Math.max(0, 20 - slopHits.length * 3);

  // 3. Customer-Centricity Ratio (15)
  const pronounSource = text.replace(/"([^"]{25,})"/g, ' ');
  const youCount = (pronounSource.match(/\b(?:you|your|yours|yourself|you're|you've|you'll|you'd)\b/gi) || []).length;
  const weCount = (pronounSource.match(/\b(?:we|our|ours|ourselves|us|we're|we've|we'll|we'd)\b/gi) || []).length;
  const pronounRatio = weCount === 0 ? (youCount > 0 ? Number.POSITIVE_INFINITY : 0) : Number((youCount / weCount).toFixed(2));

  let customerScore = 0;
  if (wordCount === 0) customerScore = 0;
  else if (weCount === 0 && youCount > 0) customerScore = 15;
  else if (youCount === 0 && weCount === 0) customerScore = 7;
  else if (pronounRatio >= 2.0) customerScore = 15;
  else if (pronounRatio >= 1.5) customerScore = 12;
  else if (pronounRatio >= 1.0) customerScore = 8;
  else if (pronounRatio >= 0.5) customerScore = 4;
  else customerScore = 1;

  // 4. Specificity & Proof Density (20)
  const concretePatterns = [
    /\[\s*INSERT:[^\]]+\]/gi,
    /[$€£₹]\s?\d[\d,.]*(?:k|m|b)?/gi,
    /\b\d+(?:\.\d+)?%/g,
    /\b\d+(?:\.\d+)?\s*(?:x|ms|sec|secs|second|seconds|min|mins|minute|minutes|hr|hrs|hour|hours|day|days|week|weeks|month|months|year|years)\b/gi,
    /\b\d+(?:\.\d+)?\s*\/\s*5\b/g,
    /\b(?:SOC\s*2|HIPAA|GDPR|ISO\s*27001|PCI[- ]DSS|WCAG|G2|Trustpilot)\b/g,
    /\b\d[\d,.]*\+?\b/g
  ];
  const matchedSpans = new Set();
  for (const pat of concretePatterns) {
    const r = new RegExp(pat.source, pat.flags);
    let m;
    while ((m = r.exec(text)) !== null) {
      matchedSpans.add(`${m.index}:${m[0]}`);
    }
  }
  const concreteSignals = matchedSpans.size;
  const vagueRegex = new RegExp(`\\b(${VAGUE_INTENSIFIERS.join('|')})\\b`, 'gi');
  const vagueHits = text.match(vagueRegex) || [];

  let specificityScore = 0;
  if (wordCount > 0) {
    const densityPer100 = (concreteSignals / Math.max(40, wordCount)) * 100;
    const baseSpec = concreteSignals === 0 ? 4 : Math.min(20, Math.round(densityPer100 * 6.5) + (concreteSignals >= 3 ? 4 : 0));
    const vaguePenalty = Math.max(0, vagueHits.length - 1) * 2;
    specificityScore = Math.max(0, Math.min(20, baseSpec - vaguePenalty));
  }

  // 5. Active Voice & Directness (10)
  const passiveHits = [];
  const passiveRegex = /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?([a-z]+ed|built|made|done|seen|known|taken|given|shown|found|told|kept|sent|held|written|driven|chosen|broken|proven|spoken|sold|paid)\b/gi;
  let pm;
  while ((pm = passiveRegex.exec(text)) !== null) {
    if (!PASSIVE_PARTICIPLE_EXCEPTIONS.has(pm[1].toLowerCase())) {
      passiveHits.push(pm[0]);
    }
  }
  let hedgeCount = 0;
  for (const hp of HEDGE_PATTERNS) {
    const m = text.match(hp);
    if (m) hedgeCount += m.length;
  }
  const activeVoiceScore =
    wordCount === 0 ? 0 : Math.max(0, Number((10 - passiveHits.length * 1.5 - hedgeCount * 1.0).toFixed(1)));

  // 6. Scannability & Structural Rhythm (10)
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const longParagraphs = paragraphs.filter((p) => tokenizeWords(p).length > 60);
  const avgSentenceWords = wordCount > 0 ? Number((wordCount / sentenceCount).toFixed(1)) : 0;
  const sentenceLengths = sentences.map((s) => tokenizeWords(s).length);
  const meanLen = sentenceLengths.length ? sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length : 0;
  const variance =
    sentenceLengths.length > 1
      ? sentenceLengths.reduce((acc, len) => acc + (len - meanLen) ** 2, 0) / sentenceLengths.length
      : 0;
  const stdDev = Number(Math.sqrt(variance).toFixed(1));

  let scannabilityScore = wordCount === 0 ? 0 : 10;
  if (wordCount > 0) {
    scannabilityScore -= longParagraphs.length * 2.5;
    if (avgSentenceWords > 22) scannabilityScore -= 3;
    if (sentenceLengths.length >= 4 && stdDev < 1.8) scannabilityScore -= 1.5;
    scannabilityScore = Math.max(0, Number(scannabilityScore.toFixed(1)));
  }

  // 7. CTA Friction & Action Clarity (10)
  const ctas = options.ctaLabels || [];
  const genericCtas = ctas.filter((lbl) => GENERIC_CTA_REGEX.test(lbl.trim()));
  const hasReassurance = REASSURANCE_KEYWORDS.some((rx) => rx.test(text));
  let ctaScore = 0;
  if (wordCount > 0) {
    if (ctas.length === 0) {
      ctaScore = 4;
    } else {
      ctaScore = 10 - Math.min(8, genericCtas.length * 4) - (hasReassurance ? 0 : 2);
      ctaScore = Math.max(0, ctaScore);
    }
  }

  const totalScore = Math.min(
    100,
    Math.max(0, Math.round(readabilityScore + slopScore + customerScore + specificityScore + activeVoiceScore + scannabilityScore + ctaScore))
  );

  return {
    score: totalScore,
    audience: audienceKey,
    stats: {
      wordCount,
      sentenceCount: wordCount === 0 ? 0 : sentenceCount,
      avgSentenceWords,
      fkGrade,
      slopCount: slopHits.length,
      youCount,
      weCount,
      pronounRatio: Number.isFinite(pronounRatio) ? pronounRatio : 'infinity',
      concreteSignals,
      vagueIntensifiers: vagueHits.length,
      passiveConstructions: passiveHits.length,
      hedgeWords: hedgeCount,
      longParagraphs: longParagraphs.length,
      genericCtaCount: genericCtas.length,
      hasClickTriggerReassurance: hasReassurance
    },
    metrics: {
      readability: { score: readabilityScore, max: 15 },
      aiSlopPurity: { score: slopScore, max: 20 },
      customerCentricity: { score: customerScore, max: 15 },
      specificityProof: { score: specificityScore, max: 20 },
      activeVoice: { score: activeVoiceScore, max: 10 },
      scannability: { score: scannabilityScore, max: 10 },
      ctaClarity: { score: ctaScore, max: 10 }
    },
    slopHits
  };
}

function extractSectionCopyBlocks(root) {
  const body = findByTag(root, 'body')[0] || root;
  const sections = findByTag(body, ['header', 'section', 'main']);

  const heroSection =
    sections.find((s) => hasClass(s, /hero|banner|intro/) || findByTag(s, 'h1').length > 0) || body;
  const heroH1 = findByTag(heroSection, 'h1')[0];
  const heroParagraphs = findByTag(heroSection, 'p').map((p) => getTextContent(p).trim()).filter(Boolean);
  const heroCopy = [heroH1 ? getTextContent(heroH1) : '', ...heroParagraphs.slice(0, 2)].filter(Boolean).join('\n');

  const pricingSection = sections.find((s) => /pricing|plan|tier/i.test(`${getAttr(s, 'id') || ''} ${getAttr(s, 'class') || ''}`));
  const pricingCopy = pricingSection ? getTextContent(pricingSection).slice(0, 700) : '';

  const proofSection = sections.find((s) =>
    /proof|testimonial|customer|review|trust/i.test(`${getAttr(s, 'id') || ''} ${getAttr(s, 'class') || ''}`)
  );
  const proofCopy = proofSection ? getTextContent(proofSection).slice(0, 600) : '';

  const featureSection = sections.find((s) =>
    /feature|benefit|value|how|product/i.test(`${getAttr(s, 'id') || ''} ${getAttr(s, 'class') || ''}`)
  );
  const featureCopy = featureSection ? getTextContent(featureSection).slice(0, 700) : '';

  return {
    hero: heroCopy,
    valueProp: featureCopy,
    socialProof: proofCopy,
    pricing: pricingCopy
  };
}

/**
 * Optionally cross-verify corpus via external cro-content-writer/scripts/cro-lint.mjs.
 * @param {string} croWriterPath
 * @param {string} corpusText
 * @param {string} audience
 */
async function tryExternalCroLint(croWriterPath, corpusText, audience) {
  if (!croWriterPath) return { used: false, path: null, externalScore: null };
  try {
    const lintPath = path.resolve(croWriterPath, 'scripts', 'cro-lint.mjs');
    if (!fs.existsSync(lintPath)) {
      return { used: false, path: lintPath, externalScore: null, reason: 'cro-lint.mjs not found' };
    }
    const mod = await import(pathToFileURL(lintPath).href);
    if (typeof mod.analyzeCopy === 'function') {
      const extRes = mod.analyzeCopy(corpusText, { audience });
      return {
        used: true,
        path: lintPath,
        externalScore: extRes.score,
        externalGrade: extRes.grade
      };
    }
  } catch (err) {
    return { used: false, path: croWriterPath, externalScore: null, reason: err.message };
  }
  return { used: false, path: croWriterPath, externalScore: null };
}

/**
 * Audit Copy Quality across scanned pages (25 pts).
 * @param {any} siteScan
 * @param {{ audience?: string, croWriterPath?: string }} [options]
 */
export async function auditCopyQuality(siteScan, options = {}) {
  const audience = AUDIENCE_PROFILES[options.audience] ? options.audience : 'b2b';
  const okPages = (siteScan.pages || []).filter((p) => p.ok);
  const homepage = okPages.find((p) => p.bucket === 'homepage') || okPages[0] || null;
  const homeUrl = homepage?.finalUrl || homepage?.url || siteScan.meta?.entryUrl || '';

  const pageTextBlocks = [];
  const ctaLabels = [];
  let sections = { hero: '', valueProp: '', socialProof: '', pricing: '' };

  for (const page of okPages) {
    const root = page.root || parseHtml(page.html || '');
    const body = findByTag(root, 'body')[0] || root;
    const text = getTextContent(body);
    if (text) pageTextBlocks.push(text);

    for (const el of findByTag(root, ['a', 'button'])) {
      const lbl = getTextContent(el).trim();
      if (lbl && lbl.length <= 50 && (el.tag === 'button' || hasClass(el, /btn|button|cta|primary/))) {
        ctaLabels.push(lbl);
      }
    }

    if (page === homepage) {
      sections = extractSectionCopyBlocks(root);
    }
  }

  const corpusText = pageTextBlocks.join('\n\n');
  const analysis = analyzeCopyText(corpusText, { audience, ctaLabels });
  const croWriterBridge = await tryExternalCroLint(options.croWriterPath, corpusText, audience);

  const score = Number(((analysis.score / 100) * 25).toFixed(1));
  const findings = [];

  if (analysis.slopHits.length > 0) {
    const uniquePhrases = [...new Set(analysis.slopHits.map((h) => h.label))];
    findings.push({
      id: 'ai-slop-cliches',
      pillar: 'copy',
      title: `Eliminate ${analysis.slopHits.length} AI-slop / corporate clichés hurting buyer trust`,
      severity: analysis.slopHits.length >= 4 ? 'critical' : 'high',
      evidenceSnippet: uniquePhrases.slice(0, 5).map((p) => `"${p}"`).join(', '),
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: analysis.slopHits[0]?.phrase || '',
      recommendedFix: `Rewrite hero & feature copy using concrete operational outcomes and mechanism proof; strip: ${uniquePhrases.slice(0, 6).join(', ')}.`,
      qaCheck: 'Zero banned AI-slop clichés detected by cro-lint.mjs / copy-quality-auditor.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (analysis.stats.pronounRatio !== 'infinity' && analysis.stats.pronounRatio < 1.5 && analysis.stats.weCount > 0) {
    findings.push({
      id: 'vendor-centric-pronoun-ratio',
      pillar: 'copy',
      title: `Flip vendor-centric copy ("we/our" dominates; you:we ${analysis.stats.pronounRatio}:1)`,
      severity: analysis.stats.pronounRatio < 0.8 ? 'high' : 'medium',
      evidenceSnippet: `you/your: ${analysis.stats.youCount} vs. we/our: ${analysis.stats.weCount} (target >= 2.0:1)`,
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: sections.hero.slice(0, 60),
      recommendedFix: 'Lead sentences with the buyer’s job-to-be-done ("you/your") rather than vendor self-description ("we/our").',
      qaCheck: 'Customer-to-brand pronoun ratio >= 2.0:1 across landing pages.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  const profile = AUDIENCE_PROFILES[audience];
  if (analysis.stats.fkGrade > profile.maxGrade) {
    findings.push({
      id: 'high-reading-grade',
      pillar: 'copy',
      title: `Lower reading complexity from FK Grade ${analysis.stats.fkGrade} to <= ${profile.maxGrade}`,
      severity: 'medium',
      evidenceSnippet: `Flesch-Kincaid Grade ${analysis.stats.fkGrade} (target ${profile.minGrade}–${profile.maxGrade} for ${profile.label}); avg sentence ${analysis.stats.avgSentenceWords} words.`,
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: '',
      recommendedFix: 'Break dense sentences under 18 words and replace multi-syllable jargon with plain buyer phrasing.',
      qaCheck: `Flesch-Kincaid Grade <= ${profile.maxGrade}.`,
      aboveFold: false,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (analysis.stats.concreteSignals < 3 || analysis.stats.vagueIntensifiers > 2) {
    findings.push({
      id: 'weak-specificity-and-proof',
      pillar: 'copy',
      title: 'Replace vague intensifiers with specific benchmarks & [INSERT: verified proof] slots',
      severity: 'high',
      evidenceSnippet: `${analysis.stats.concreteSignals} concrete proof signals vs. ${analysis.stats.vagueIntensifiers} vague intensifiers`,
      sourceUrl: homeUrl,
      localElementHint: 'pricing',
      localTextHint: '',
      recommendedFix: 'Swap vague modifiers ("fast", "powerful", "simple") with exact milliseconds, step counts, pricing dollars, or [INSERT: verified metric] placeholders.',
      qaCheck: 'Specificity & Proof subscore >= 16/20 with <= 1 vague intensifier.',
      aboveFold: true,
      fiveSecondNoticeable: true,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  if (analysis.stats.passiveConstructions >= 2 || analysis.stats.hedgeWords >= 2) {
    findings.push({
      id: 'passive-voice-and-hedges',
      pillar: 'copy',
      title: 'Eliminate passive voice and weak hedges for sharper conversion authority',
      severity: 'medium',
      evidenceSnippet: `${analysis.stats.passiveConstructions} passive verbs, ${analysis.stats.hedgeWords} hedge words`,
      sourceUrl: homeUrl,
      localElementHint: 'h1',
      localTextHint: '',
      recommendedFix: 'Rewrite passive clauses into active Subject + Verb + Outcome statements and strip filler ("really", "just", "simply", "basically").',
      qaCheck: 'Active Voice subscore >= 8/10.',
      aboveFold: false,
      fiveSecondNoticeable: false,
      revenueBlocker: false,
      effort: 'Low'
    });
  }

  return {
    pillar: 'copy',
    label: 'Copy Quality & Anti-Slop',
    score,
    maxScore: 25,
    croLintScore: analysis.score,
    audience,
    croWriterBridge,
    subscores: analysis.metrics,
    stats: analysis.stats,
    slopHits: analysis.slopHits,
    sections,
    corpusText,
    findings
  };
}
