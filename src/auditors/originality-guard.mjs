/**
 * Originality & Anti-Plagiarism Guard.
 * Deterministic 5-gram overlap %, 8-gram verbatim span finder, and sentence-level Jaccard similarity
 * verifier ensuring proposed counter-copy maintains < 5% overlap and 0 verbatim 8-gram clones
 * against scraped competitor copy.
 */

export function stripMarkdown(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+>]\s+/gm, '')
    .replace(/[`*_~|]/g, ' ');
}

export function tokenizeNormalizedWords(text) {
  return String(text || '').toLowerCase().match(/[a-z0-9]+(?:'[a-z0-9]+)?/g) || [];
}

function buildNgramSet(tokens, n) {
  const set = new Set();
  for (let i = 0; i <= tokens.length - n; i += 1) {
    set.add(tokens.slice(i, i + n).join(' '));
  }
  return set;
}

function extractSentencesWithLines(rawText) {
  const sentences = [];
  const lines = String(rawText || '').split(/\r?\n/);
  lines.forEach((rawLine, idx) => {
    const cleaned = stripMarkdown(rawLine).trim();
    if (!cleaned) return;
    for (const piece of cleaned.split(/(?<=[.!?])\s+/)) {
      const tokens = tokenizeNormalizedWords(piece);
      if (tokens.length >= 5) {
        sentences.push({ line: idx + 1, text: piece.trim(), tokenSet: new Set(tokens) });
      }
    }
  });
  return sentences;
}

function jaccardSimilarity(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const tok of a) {
    if (b.has(tok)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

/**
 * Verify proposed copy originality against one or more competitor prose strings.
 * @param {{
 *   draftText: string,
 *   competitorTexts: string[],
 *   maxOverlapPct?: number
 * }} params
 */
export function verifyCopyOriginality({ draftText, competitorTexts, maxOverlapPct = 5 }) {
  const combinedComp = (competitorTexts || []).filter(Boolean).join('\n');
  const compTokens = tokenizeNormalizedWords(stripMarkdown(combinedComp));
  const comp5Grams = buildNgramSet(compTokens, 5);
  const comp8Grams = buildNgramSet(compTokens, 8);
  const compSentences = extractSentencesWithLines(combinedComp);

  const draftTokens = [];
  String(draftText || '')
    .split(/\r?\n/)
    .forEach((lineText, idx) => {
      for (const word of tokenizeNormalizedWords(stripMarkdown(lineText))) {
        draftTokens.push({ word, line: idx + 1 });
      }
    });

  const words = draftTokens.map((t) => t.word);
  const totalFiveGrams = Math.max(0, words.length - 4);
  let matchedFiveGrams = 0;
  const matchedFiveGramLocations = [];

  for (let i = 0; i <= words.length - 5; i += 1) {
    const gram = words.slice(i, i + 5).join(' ');
    if (comp5Grams.has(gram)) {
      matchedFiveGrams += 1;
      matchedFiveGramLocations.push({ line: draftTokens[i].line, phrase: gram });
    }
  }

  const fiveGramOverlapPct =
    totalFiveGrams > 0 ? Number(((matchedFiveGrams / totalFiveGrams) * 100).toFixed(2)) : 0;

  const rawEightHits = [];
  for (let i = 0; i <= words.length - 8; i += 1) {
    const gram = words.slice(i, i + 8).join(' ');
    if (comp8Grams.has(gram)) {
      rawEightHits.push({ startIdx: i, endIdx: i + 8 });
    }
  }

  const mergedEight = [];
  for (const hit of rawEightHits) {
    const prev = mergedEight[mergedEight.length - 1];
    if (prev && hit.startIdx <= prev.endIdx) prev.endIdx = hit.endIdx;
    else mergedEight.push({ ...hit });
  }

  const eightGramMatches = mergedEight.map((span) => ({
    startLine: draftTokens[span.startIdx].line,
    endLine: draftTokens[span.endIdx - 1].line,
    wordCount: span.endIdx - span.startIdx,
    phrase: words.slice(span.startIdx, span.endIdx).join(' ')
  }));

  const draftSentences = extractSentencesWithLines(draftText);
  const similarSentences = [];
  for (const ds of draftSentences) {
    let bestSim = 0;
    let bestComp = null;
    for (const cs of compSentences) {
      const sim = jaccardSimilarity(ds.tokenSet, cs.tokenSet);
      if (sim > bestSim) {
        bestSim = sim;
        bestComp = cs;
      }
    }
    if (bestSim > 0.45 && bestComp) {
      similarSentences.push({
        line: ds.line,
        similarity: Number(bestSim.toFixed(2)),
        draftSentence: ds.text,
        competitorSentence: bestComp.text
      });
    }
  }

  const hasHighJaccard = similarSentences.some((s) => s.similarity >= 0.7);
  const pass = fiveGramOverlapPct <= maxOverlapPct && eightGramMatches.length === 0 && !hasHighJaccard;

  return {
    pass,
    verdict: pass ? 'PASS' : 'FAIL',
    maxOverlapPct,
    fiveGramOverlapPct,
    totalDraftWords: words.length,
    totalFiveGrams,
    matchedFiveGrams,
    matchedFiveGramLocations: matchedFiveGramLocations.slice(0, 20),
    eightGramMatchCount: eightGramMatches.length,
    eightGramMatches,
    similarSentences
  };
}
