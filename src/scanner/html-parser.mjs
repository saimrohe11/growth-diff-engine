/**
 * Pure-JS resilient HTML tokenizer, DOM tree builder, landmark extractor, and line-index parser.
 * Handles malformed HTML, unquoted/boolean attributes, raw-text elements
 * (<script>, <style>, <noscript>, <textarea>, <title>), and HTML entity decoding.
 * Zero external runtime dependencies.
 */

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

const RAW_TEXT_ELEMENTS = new Set([
  'script', 'style', 'noscript', 'textarea', 'title'
]);

const BLOCK_LEVEL_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'dd', 'details', 'dialog',
  'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'li',
  'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'tbody',
  'td', 'tfoot', 'th', 'thead', 'tr', 'ul'
]);

const NAMED_ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', ' '],
  ['mdash', '—'],
  ['ndash', '–'],
  ['hellip', '…'],
  ['rsquo', '’'],
  ['lsquo', '‘'],
  ['rdquo', '”'],
  ['ldquo', '“'],
  ['bull', '•'],
  ['middot', '·'],
  ['copy', '©'],
  ['reg', '®'],
  ['trade', '™'],
  ['euro', '€'],
  ['pound', '£'],
  ['yen', '¥'],
  ['cent', '¢'],
  ['inr', '₹'],
  ['times', '×'],
  ['divide', '÷'],
  ['plusmn', '±'],
  ['check', '✓'],
  ['cross', '✗'],
  ['rarr', '→'],
  ['larr', '←'],
  ['uarr', '↑'],
  ['darr', '↓'],
  ['harr', '↔'],
  ['laquo', '«'],
  ['raquo', '»'],
  ['deg', '°'],
  ['sect', '§'],
  ['para', '¶'],
  ['ensp', ' '],
  ['emsp', ' '],
  ['thinsp', ' ']
]);

/**
 * Build line-start offset index for O(log n) char-offset -> 1-based line mapping.
 * @param {string} text
 * @returns {number[]}
 */
function buildLineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

/**
 * Convert character offset into 1-based line number using binary search.
 * @param {number[]} lineStarts
 * @param {number} offset
 * @returns {number}
 */
function lineNumberAt(lineStarts, offset) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return Math.max(1, hi + 1);
}

/**
 * Decode common HTML named, decimal, and hexadecimal entities.
 * @param {string} str
 * @returns {string}
 */
export function decodeHtmlEntities(str) {
  if (!str || typeof str !== 'string') return '';
  if (!str.includes('&')) return str;

  return str.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, body) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const cp = Number.parseInt(body.slice(2), 16);
      if (Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff) {
        try {
          return String.fromCodePoint(cp);
        } catch {
          return full;
        }
      }
      return full;
    }
    if (body.startsWith('#')) {
      const cp = Number.parseInt(body.slice(1), 10);
      if (Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff) {
        try {
          return String.fromCodePoint(cp);
        } catch {
          return full;
        }
      }
      return full;
    }
    const lower = body.toLowerCase();
    return NAMED_ENTITIES.get(lower) ?? full;
  });
}

/**
 * Parse an HTML attribute string into a lowercase key -> decoded string map.
 * Supports double-quoted, single-quoted, unquoted, and boolean attributes.
 * @param {string} attrStr
 * @returns {Record<string, string>}
 */
export function parseAttributes(attrStr) {
  const attrs = {};
  if (!attrStr || typeof attrStr !== 'string') return attrs;

  let i = 0;
  const len = attrStr.length;

  while (i < len) {
    while (i < len && /[\s/]/.test(attrStr[i])) i += 1;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && !/[\s=/>]/.test(attrStr[i])) i += 1;
    const rawName = attrStr.slice(nameStart, i).toLowerCase();
    if (!rawName) {
      i += 1;
      continue;
    }

    while (i < len && /\s/.test(attrStr[i])) i += 1;

    if (i < len && attrStr[i] === '=') {
      i += 1;
      while (i < len && /\s/.test(attrStr[i])) i += 1;
      let val = '';
      if (i < len && (attrStr[i] === '"' || attrStr[i] === "'")) {
        const quote = attrStr[i];
        i += 1;
        const valStart = i;
        while (i < len && attrStr[i] !== quote) i += 1;
        val = attrStr.slice(valStart, i);
        if (i < len && attrStr[i] === quote) i += 1;
      } else {
        const valStart = i;
        while (i < len && !/[\s>]/.test(attrStr[i])) i += 1;
        val = attrStr.slice(valStart, i);
      }
      attrs[rawName] = decodeHtmlEntities(val);
    } else {
      attrs[rawName] = '';
    }
  }

  return attrs;
}

/**
 * Locate the closing `>` of a start tag while respecting quoted attribute values.
 * @param {string} html
 * @param {number} startIndex
 * @returns {number}
 */
function findTagEnd(html, startIndex) {
  let quote = null;
  for (let i = startIndex; i < html.length; i += 1) {
    const ch = html[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

/**
 * Parse raw HTML into a lightweight DOM tree with 1-based line metadata.
 * @param {string} html
 * @returns {{ type: 'document', tag: 'document', attrs: Record<string, string>, children: Array<any> }}
 */
export function parseHtml(html) {
  const root = { type: 'document', tag: 'document', attrs: {}, line: 1, children: [], parent: null };
  if (!html || typeof html !== 'string') return root;

  const lineStarts = buildLineStarts(html);
  const stack = [root];
  const len = html.length;
  let cursor = 0;

  const currentParent = () => stack[stack.length - 1];

  const appendText = (rawText) => {
    if (!rawText) return;
    currentParent().children.push({
      type: 'text',
      text: rawText,
      parent: currentParent()
    });
  };

  while (cursor < len) {
    const lt = html.indexOf('<', cursor);
    if (lt === -1) {
      appendText(html.slice(cursor));
      break;
    }

    if (lt > cursor) {
      appendText(html.slice(cursor, lt));
    }

    // Comment <!-- ... -->
    if (html.startsWith('<!--', lt)) {
      const endComment = html.indexOf('-->', lt + 4);
      cursor = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // DOCTYPE or processing instruction <! ... > / <? ... >
    if (html.startsWith('<!', lt) || html.startsWith('<?', lt)) {
      const endDecl = html.indexOf('>', lt + 2);
      cursor = endDecl === -1 ? len : endDecl + 1;
      continue;
    }

    // Closing tag </tag>
    if (html[lt + 1] === '/') {
      const gt = html.indexOf('>', lt + 2);
      if (gt === -1) {
        cursor = len;
        break;
      }
      const closeTag = html.slice(lt + 2, gt).trim().toLowerCase().split(/\s+/)[0];
      cursor = gt + 1;
      if (!closeTag) continue;

      for (let idx = stack.length - 1; idx > 0; idx -= 1) {
        if (stack[idx].tag === closeTag) {
          stack.length = idx;
          break;
        }
      }
      continue;
    }

    const afterLt = html[lt + 1];
    if (!afterLt || !/[a-zA-Z]/.test(afterLt)) {
      appendText('<');
      cursor = lt + 1;
      continue;
    }

    const gt = findTagEnd(html, lt + 1);
    if (gt === -1) {
      appendText(html.slice(lt));
      break;
    }

    const inner = html.slice(lt + 1, gt);
    const selfClosing = inner.endsWith('/');
    const cleanInner = selfClosing ? inner.slice(0, -1) : inner;

    const firstSpace = cleanInner.search(/[\s/]/);
    const tag = (firstSpace === -1 ? cleanInner : cleanInner.slice(0, firstSpace)).toLowerCase();
    const attrSlice = firstSpace === -1 ? '' : cleanInner.slice(firstSpace + 1);
    const attrs = parseAttributes(attrSlice);

    if (currentParent().tag === 'p' && BLOCK_LEVEL_TAGS.has(tag)) {
      stack.pop();
    }
    if (tag === 'li' && currentParent().tag === 'li') {
      stack.pop();
    }

    const node = {
      type: 'element',
      tag,
      attrs,
      line: lineNumberAt(lineStarts, lt),
      children: [],
      parent: currentParent()
    };
    currentParent().children.push(node);
    cursor = gt + 1;

    if (RAW_TEXT_ELEMENTS.has(tag) && !selfClosing) {
      const closeRe = new RegExp(`</${tag}\\s*>`, 'i');
      const rest = html.slice(cursor);
      const match = closeRe.exec(rest);
      if (match) {
        const rawContent = rest.slice(0, match.index);
        if (rawContent) {
          node.children.push({ type: 'text', text: rawContent, parent: node });
        }
        cursor += match.index + match[0].length;
      } else {
        const rawContent = rest;
        if (rawContent) {
          node.children.push({ type: 'text', text: rawContent, parent: node });
        }
        cursor = len;
      }
      continue;
    }

    if (!VOID_ELEMENTS.has(tag) && !selfClosing) {
      stack.push(node);
    }
  }

  return root;
}

/**
 * Depth-first search returning all element nodes matching predicate.
 * @param {any} node
 * @param {(el: any) => boolean} predicate
 * @param {Array<any>} [acc]
 * @returns {Array<any>}
 */
export function findElements(node, predicate, acc = []) {
  if (!node || !Array.isArray(node.children)) return acc;
  for (const child of node.children) {
    if (child.type === 'element') {
      if (predicate(child)) acc.push(child);
      findElements(child, predicate, acc);
    }
  }
  return acc;
}

/**
 * Return all element nodes matching one or more tag names.
 * @param {any} node
 * @param {string|string[]} tags
 * @returns {Array<any>}
 */
export function findByTag(node, tags) {
  const tagSet = new Set(Array.isArray(tags) ? tags.map((t) => t.toLowerCase()) : [tags.toLowerCase()]);
  return findElements(node, (el) => tagSet.has(el.tag));
}

/**
 * Return attribute value safely.
 * @param {any} node
 * @param {string} name
 * @returns {string|null}
 */
export function getAttr(node, name) {
  if (!node || !node.attrs) return null;
  const key = name.toLowerCase();
  return Object.prototype.hasOwnProperty.call(node.attrs, key) ? node.attrs[key] : null;
}

/**
 * Check if a node has an ancestor with a specific tag name.
 * @param {any} node
 * @param {string} tagName
 * @returns {boolean}
 */
export function hasAncestorTag(node, tagName) {
  const target = tagName.toLowerCase();
  let curr = node?.parent;
  while (curr && curr.tag !== 'document') {
    if (curr.tag === target) return true;
    curr = curr.parent;
  }
  return false;
}

/**
 * Return lowercase class tokens on an element.
 * @param {any} node
 * @returns {string[]}
 */
export function getClassList(node) {
  const cls = getAttr(node, 'class');
  if (!cls) return [];
  return cls.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Check if element has a class token matching string or RegExp.
 * @param {any} node
 * @param {string|RegExp} matcher
 * @returns {boolean}
 */
export function hasClass(node, matcher) {
  const list = getClassList(node);
  if (typeof matcher === 'string') return list.includes(matcher.toLowerCase());
  return list.some((token) => matcher.test(token));
}

const SKIP_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'svg', 'template']);

/**
 * Extract clean visible text from a node or subtree.
 * Strips script/style/noscript/svg content and normalizes whitespace.
 * @param {any} node
 * @param {{ skipHidden?: boolean }} [options]
 * @returns {string}
 */
export function getTextContent(node, options = {}) {
  if (!node) return '';
  if (node.type === 'text') {
    return decodeHtmlEntities(node.text);
  }
  if (node.type === 'element') {
    if (SKIP_TEXT_TAGS.has(node.tag)) return '';
    if (options.skipHidden && getAttr(node, 'aria-hidden') === 'true') return '';
  }

  const parts = [];
  for (const child of node.children || []) {
    if (child.type === 'text') {
      parts.push(decodeHtmlEntities(child.text));
    } else if (child.type === 'element' && !SKIP_TEXT_TAGS.has(child.tag)) {
      const inner = getTextContent(child, options);
      if (inner) {
        if (BLOCK_LEVEL_TAGS.has(child.tag) || child.tag === 'br') {
          parts.push(` ${inner} `);
        } else {
          parts.push(inner);
        }
      }
    }
  }

  return parts.join('').replace(/\s+/g, ' ').trim();
}

/**
 * Extract raw unstripped text (used for script/style blocks).
 * @param {any} node
 * @returns {string}
 */
export function getRawText(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text || '';
  return (node.children || []).map((c) => getRawText(c)).join('');
}

/**
 * Extract clean visible text directly from an HTML string.
 * @param {string} html
 * @returns {string}
 */
export function extractVisibleText(html) {
  const root = parseHtml(html);
  const body = findByTag(root, 'body')[0] || root;
  return getTextContent(body);
}

/**
 * Extract semantic structural landmarks from parsed document.
 * @param {any} root
 */
export function extractLandmarks(root) {
  return {
    htmlNodes: findByTag(root, 'html'),
    heads: findByTag(root, 'head'),
    bodies: findByTag(root, 'body'),
    headers: findByTag(root, 'header'),
    navs: findByTag(root, 'nav'),
    mains: findByTag(root, 'main'),
    sections: findByTag(root, 'section'),
    footers: findByTag(root, 'footer'),
    forms: findByTag(root, 'form'),
    tables: findByTag(root, 'table'),
    details: findByTag(root, 'details')
  };
}

/**
 * Resolve a relative or absolute href against a base URL.
 * Returns null for non-HTTP links (mailto:, tel:, javascript:, data:) or invalid URLs.
 * @param {string} href
 * @param {string} baseUrl
 * @returns {string|null}
 */
export function resolveUrl(href, baseUrl) {
  if (!href || typeof href !== 'string') return null;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#')) return null;
  if (/^(javascript|mailto|tel|sms|data|blob):/i.test(trimmed)) return null;

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    resolved.hash = '';
    return resolved.toString();
  } catch {
    return null;
  }
}
