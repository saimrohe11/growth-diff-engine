/**
 * Local Repository Source Code Scanner.
 * Recursively scans local .html/.htm/.jsx/.tsx/.vue/.astro/.md/.mdx/.svelte files
 * and builds an exact { elementType, textSnippet, filePath, lineNumber } index
 * for headlines, titles, meta descriptions, CTAs, forms, pricing blocks, and image attrs.
 */

import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.next',
  'build',
  'out',
  'coverage',
  '.turbo',
  '.cache',
  '.vercel',
  '.nuxt'
]);

const SUPPORTED_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.jsx',
  '.tsx',
  '.vue',
  '.astro',
  '.md',
  '.mdx',
  '.svelte'
]);

function buildLineStarts(content) {
  const starts = [0];
  for (let i = 0; i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

function getLineNumber(lineStarts, offset) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) lo = mid + 1;
    else hi = mid - 1;
  }
  return Math.max(1, hi + 1);
}

function cleanSnippet(raw, maxLen = 140) {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{[^}]{0,80}\}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function walkFiles(dir, rootDir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (DEFAULT_SKIP_DIRS.has(entry.name)) continue;
      walkFiles(abs, rootDir, acc);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTENSIONS.has(ext)) {
        acc.push({
          absPath: abs,
          relPath: path.relative(rootDir, abs).replace(/\\/g, '/'),
          ext
        });
      }
    }
  }
  return acc;
}

/**
 * Extract indexed elements from a single source file.
 * @param {string} content
 * @param {string} relPath
 * @param {string} ext
 */
function indexSingleFile(content, relPath, ext) {
  const hits = [];
  const lineStarts = buildLineStarts(content);

  const pushMatches = (regex, elementType, extractSnippet) => {
    let m;
    const re = new RegExp(regex.source, regex.flags);
    while ((m = re.exec(content)) !== null) {
      const snippet = extractSnippet(m);
      if (!snippet) continue;
      hits.push({
        elementType,
        textSnippet: snippet,
        filePath: relPath,
        lineNumber: getLineNumber(lineStarts, m.index)
      });
    }
  };

  // 1. <h1> ... </h1>
  pushMatches(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, 'h1', (m) => cleanSnippet(m[1]));

  // Markdown # Heading
  if (ext === '.md' || ext === '.mdx') {
    pushMatches(/^#\s+(.+)$/gm, 'h1', (m) => cleanSnippet(m[1]));
  }

  // 2. <title> ... </title> or Next.js metadata title
  pushMatches(/<title\b[^>]*>([\s\S]*?)<\/title>/gi, 'title', (m) => cleanSnippet(m[1]));
  if (ext === '.tsx' || ext === '.jsx' || ext === '.astro') {
    pushMatches(/\btitle\s*:\s*['"`]([^'"`\n]{5,140})['"`]/g, 'title', (m) => cleanSnippet(m[1]));
  }

  // 3. <meta name="description" ...> or metadata description
  pushMatches(
    /<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/gi,
    'meta_description',
    (m) => cleanSnippet(m[1]) || '<meta name="description">'
  );
  pushMatches(
    /<meta\b[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']description["'][^>]*>/gi,
    'meta_description',
    (m) => cleanSnippet(m[1]) || '<meta name="description">'
  );
  if (ext === '.tsx' || ext === '.jsx' || ext === '.astro') {
    pushMatches(/\bdescription\s*:\s*['"`]([^'"`\n]{15,240})['"`]/g, 'meta_description', (m) => cleanSnippet(m[1]));
  }

  // 4. <button ...>...</button> and CTA links/components
  pushMatches(/<button\b[^>]*>([\s\S]*?)<\/button>/gi, 'cta_button', (m) => cleanSnippet(m[1]) || '<button>');
  pushMatches(/<Button\b[^>]*>([\s\S]*?)<\/Button>/g, 'cta_button', (m) => cleanSnippet(m[1]) || '<Button>');
  pushMatches(
    /<a\b[^>]*(?:class|className)\s*=\s*["'][^"']*(?:btn|button|cta|primary)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi,
    'cta_button',
    (m) => cleanSnippet(m[1]) || '<a> CTA'
  );
  pushMatches(
    /<a\b[^>]*href\s*=\s*["']([^"']*(?:trial|demo|signup|pricing|contact|start)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
    'cta_button',
    (m) => cleanSnippet(m[2]) || cleanSnippet(m[1])
  );

  // 5. <form ...>
  pushMatches(/<form\b([^>]*)>/gi, 'form', (m) => {
    const attrs = cleanSnippet(m[1], 80);
    return attrs ? `<form ${attrs}>` : '<form>';
  });

  // 6. Pricing components / sections
  const isPricingFile = /pricing|plans|billing/i.test(relPath);
  if (isPricingFile) {
    pushMatches(/<(?:section|div|h2|h3)\b[^>]*(?:id|class|className)\s*=\s*["'][^"']*(?:pricing|tier|plan)[^"']*["'][^>]*>/gi, 'pricing', (m) =>
      cleanSnippet(m[0], 100) || path.basename(relPath)
    );
    if (!hits.some((h) => h.elementType === 'pricing' && h.filePath === relPath)) {
      pushMatches(/[$€£₹]\s?\d+(?:\.\d{1,2})?(?:\s*\/\s*(?:mo|month|yr|year|seat))?/gi, 'pricing', (m) => cleanSnippet(m[0]));
    }
  } else {
    pushMatches(/<(?:section|div)\b[^>]*(?:id|class|className)\s*=\s*["'][^"']*pricing[^"']*["'][^>]*>/gi, 'pricing', (m) =>
      cleanSnippet(m[0], 100) || '<section pricing>'
    );
  }

  // 7. <head> and <html> for technical SEO / a11y / perf patching
  pushMatches(/<head\b[^>]*>/gi, 'head', () => '<head>');
  pushMatches(/<html\b[^>]*>/gi, 'html', (m) => cleanSnippet(m[0], 80) || '<html>');
  pushMatches(/<img\b([^>]*)>/gi, 'img', (m) => {
    const rawAttrs = m[1] || '';
    const missingAlt = !/\balt\s*=/i.test(rawAttrs);
    const missingDims = !/\bwidth\s*=/i.test(rawAttrs) || !/\bheight\s*=/i.test(rawAttrs);
    if (missingAlt || missingDims) {
      return cleanSnippet(`<img ${rawAttrs}>`, 100);
    }
    return null;
  });

  return hits;
}

/**
 * Recursively scan a local repository folder and build an exact file:line symbol index.
 * @param {string} targetDir
 */
export function scanLocalRepo(targetDir) {
  const absRoot = path.resolve(targetDir);
  if (!fs.existsSync(absRoot)) {
    throw new Error(`Local repository path does not exist: ${absRoot}`);
  }

  const files = walkFiles(absRoot, absRoot);
  const index = [];

  for (const file of files) {
    const content = fs.readFileSync(file.absPath, 'utf8');
    const fileHits = indexSingleFile(content, file.relPath, file.ext);
    index.push(...fileHits);
  }

  const byType = {};
  for (const hit of index) {
    if (!byType[hit.elementType]) byType[hit.elementType] = [];
    byType[hit.elementType].push(hit);
  }

  /**
   * Find the best matching local file:line hits for a given elementType & optional text clue.
   * @param {string} elementType
   * @param {string} [textHint]
   * @param {number} [limit=3]
   */
  const findBestMatches = (elementType, textHint = '', limit = 3) => {
    const candidates = byType[elementType] || [];
    if (candidates.length === 0) return [];
    const hint = String(textHint || '').toLowerCase().trim();
    if (!hint) return candidates.slice(0, limit);

    const scored = candidates.map((c) => {
      const snip = c.textSnippet.toLowerCase();
      let score = 0;
      if (snip.includes(hint) || hint.includes(snip)) score += 10;
      const hintWords = hint.split(/\s+/).filter((w) => w.length >= 3);
      for (const w of hintWords) {
        if (snip.includes(w)) score += 2;
      }
      if (/index\.html|page\.tsx|hero\./i.test(c.filePath)) score += 1;
      return { ...c, matchScore: score };
    });

    scored.sort((a, b) => b.matchScore - a.matchScore || a.filePath.localeCompare(b.filePath) || a.lineNumber - b.lineNumber);
    const deduped = [];
    const seenLoc = new Set();
    for (const item of scored) {
      const k = `${item.filePath}:${item.lineNumber}`;
      if (seenLoc.has(k)) continue;
      seenLoc.add(k);
      const { matchScore, ...rest } = item;
      deduped.push(rest);
      if (deduped.length >= limit) break;
    }
    return deduped;
  };

  return {
    scannedDir: absRoot,
    filesScanned: files.length,
    totalMatches: index.length,
    index,
    byType,
    findBestMatches
  };
}
