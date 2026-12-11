/**
 * Polite Multi-Page Own-Site Crawler.
 * Crawls up to --max-pages (default 10) pages starting from the root URL,
 * prioritizing /pricing, /features, /product, /customers, /case-studies, /faq, /contact, /about.
 * Captures TTFB, HTTP status, redirect chain, response headers, robots.txt, sitemap.xml,
 * llms.txt, full parsed HTML, CSR/SPA shell detection, and broken CTA link verification.
 */

import {
  parseHtml,
  findByTag,
  findElements,
  getAttr,
  hasClass,
  getTextContent,
  resolveUrl
} from './html-parser.mjs';
import { checkLinks } from './broken-link-checker.mjs';

export const DEFAULT_USER_AGENT =
  'GrowthDiffEngine/1.0 (+https://github.com/saimrohe11/growth-diff-engine; own-site-audit)';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.bmp', '.avif',
  '.pdf', '.zip', '.tar', '.gz', '.rar', '.7z', '.woff', '.woff2', '.ttf',
  '.eot', '.otf', '.mp4', '.webm', '.mov', '.mp3', '.wav', '.ogg', '.css',
  '.js', '.mjs', '.map', '.json', '.xml', '.rss', '.atom', '.csv', '.xlsx'
]);

const SKIP_PATH_PATTERNS = [
  /\/wp-json(\/|$)/i,
  /\/wp-admin(\/|$)/i,
  /\/wp-login/i,
  /\/(login|signin|sign-in|logout|signout|my-account|account|admin|cdn-cgi|_next\/static|_next\/image)(\/|$)/i,
  /\/(feed|rss|atom)(\/|$)/i
];

const TRACKING_QUERY_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'gclid', 'fbclid', 'msclkid', 'ttclid', 'li_fat_id', 'ref'
];

const PRIORITY_BUCKETS = [
  {
    bucket: 'pricing',
    priority: 100,
    pathRe: /^\/(pricing|plans|packages|cost|tiers|billing)(?:\.html?)?(\/|$)/i,
    textRe: /\b(pricing|plans|packages)\b/i
  },
  {
    bucket: 'features',
    priority: 90,
    pathRe: /^\/(features|product|platform|solutions|capabilities|how-it-works)(?:\.html?)?(\/|$)/i,
    textRe: /\b(features|product|platform|solutions|how it works)\b/i
  },
  {
    bucket: 'customers',
    priority: 85,
    pathRe: /^\/(customers|case-studies|case-study|testimonials|reviews|results)(?:\.html?)?(\/|$)/i,
    textRe: /\b(customers|case studies|testimonials|reviews)\b/i
  },
  {
    bucket: 'faq',
    priority: 80,
    pathRe: /^\/(faq|faqs|help|security|trust|compliance|sla)(?:\.html?)?(\/|$)/i,
    textRe: /\b(faq|security|trust)\b/i
  },
  {
    bucket: 'contact',
    priority: 75,
    pathRe: /^\/(contact|demo|book-demo|talk-to-sales|get-started)(?:\.html?)?(\/|$)/i,
    textRe: /\b(contact|demo|get started)\b/i
  },
  {
    bucket: 'about',
    priority: 70,
    pathRe: /^\/(about|about-us|company|story|team)(?:\.html?)?(\/|$)/i,
    textRe: /\b(about|company|story)\b/i
  },
  {
    bucket: 'comparison',
    priority: 65,
    pathRe: /^\/(vs|compare|comparison|alternatives?)(?:\.html?)?([/-]|$)/i,
    textRe: /\b(compare|vs\.?|alternative)\b/i
  },
  {
    bucket: 'other',
    priority: 30,
    pathRe: /.*/,
    textRe: null
  }
];

function sleep(ms) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function normalizeHost(hostname) {
  return (hostname || '').toLowerCase().replace(/^www\./, '');
}

function isLoopbackHost(hostname) {
  const h = (hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

export function normalizePageUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    for (const key of TRACKING_QUERY_PARAMS) {
      u.searchParams.delete(key);
    }
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }
    if (u.pathname === '/index.html' || u.pathname === '/index.htm') {
      u.pathname = '/';
    }
    return u.toString();
  } catch {
    return null;
  }
}

function classifyPageBucket(urlStr, anchorText = '') {
  try {
    const u = new URL(urlStr);
    const pathname = u.pathname || '/';
    if (pathname === '/' || pathname === '/index.html') {
      return { bucket: 'homepage', priority: 110 };
    }
    for (const rule of PRIORITY_BUCKETS) {
      if (rule.pathRe.test(pathname) || (rule.textRe && rule.textRe.test(anchorText))) {
        return { bucket: rule.bucket, priority: rule.priority };
      }
    }
  } catch {
    // fallback
  }
  return { bucket: 'other', priority: 20 };
}

function shouldCrawlUrl(urlStr, rootOrigin) {
  let u;
  let root;
  try {
    u = new URL(urlStr);
    root = new URL(rootOrigin);
  } catch {
    return false;
  }
  if (normalizeHost(u.hostname) !== normalizeHost(root.hostname)) return false;

  const lowerPath = u.pathname.toLowerCase();
  const dotIdx = lowerPath.lastIndexOf('.');
  if (dotIdx !== -1) {
    const ext = lowerPath.slice(dotIdx);
    if (BINARY_EXTENSIONS.has(ext) && ext !== '.html' && ext !== '.htm') return false;
  }
  if (SKIP_PATH_PATTERNS.some((re) => re.test(lowerPath))) return false;
  if (u.searchParams.has('page') || u.searchParams.has('sort') || u.searchParams.has('filter')) {
    return false;
  }
  return true;
}

function normalizeHeaders(headersObj) {
  const headers = {};
  for (const [k, v] of headersObj.entries()) {
    headers[k.toLowerCase()] = v;
  }
  let setCookies = [];
  if (typeof headersObj.getSetCookie === 'function') {
    setCookies = headersObj.getSetCookie();
  } else if (headers['set-cookie']) {
    setCookies = [headers['set-cookie']];
  }
  return { headers, setCookies };
}

function parseCharset(contentType) {
  const match = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentType || '');
  if (!match) return 'utf-8';
  const raw = match[1].toLowerCase();
  return raw === 'latin1' ? 'iso-8859-1' : raw;
}

export async function fetchHttpResource(targetUrl, options = {}) {
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxRedirects = options.maxRedirects ?? 6;
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  const userAgent = options.userAgent || DEFAULT_USER_AGENT;

  let currentUrl;
  try {
    currentUrl = new URL(targetUrl).toString();
  } catch (err) {
    return {
      requestedUrl: targetUrl,
      finalUrl: targetUrl,
      redirectChain: [],
      status: 0,
      ok: false,
      ttfbMs: 0,
      totalMs: 0,
      headers: {},
      setCookies: [],
      contentType: '',
      payloadBytes: 0,
      body: '',
      error: `Invalid URL: ${err.message}`
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
  const startNs = process.hrtime.bigint();
  const redirectChain = [];

  try {
    let response = null;
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': userAgent,
          Accept: options.accept || 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-US,en;q=0.9'
        }
      });

      if (REDIRECT_STATUSES.has(response.status)) {
        const loc = response.headers.get('location');
        if (!loc) break;
        const nextUrl = new URL(loc, currentUrl).toString();
        redirectChain.push({ status: response.status, from: currentUrl, to: nextUrl });
        if (response.body && typeof response.body.cancel === 'function') {
          response.body.cancel().catch(() => {});
        }
        currentUrl = nextUrl;
        continue;
      }
      break;
    }

    const ttfbMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
    const { headers, setCookies } = normalizeHeaders(response.headers);
    const contentType = headers['content-type'] || '';

    const buf = new Uint8Array(await response.arrayBuffer());
    const sliced = buf.byteLength > maxBytes ? buf.slice(0, maxBytes) : buf;
    const charset = parseCharset(contentType);
    let body = '';
    try {
      body = new TextDecoder(charset, { fatal: false }).decode(sliced);
    } catch {
      body = new TextDecoder('utf-8', { fatal: false }).decode(sliced);
    }

    const totalMs = Math.max(ttfbMs, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
    const ok = response.status >= 200 && response.status < 400;

    return {
      requestedUrl: targetUrl,
      finalUrl: currentUrl,
      redirectChain,
      status: response.status,
      ok,
      ttfbMs,
      totalMs,
      headers,
      setCookies,
      contentType,
      payloadBytes: sliced.byteLength,
      body,
      error: ok ? null : `HTTP ${response.status}`
    };
  } catch (err) {
    return {
      requestedUrl: targetUrl,
      finalUrl: currentUrl,
      redirectChain,
      status: 0,
      ok: false,
      ttfbMs: 0,
      totalMs: Math.round(Number(process.hrtime.bigint() - startNs) / 1e6),
      headers: {},
      setCookies: [],
      contentType: '',
      payloadBytes: 0,
      body: '',
      error: err?.message || String(err)
    };
  } finally {
    clearTimeout(timer);
  }
}

function parseSitemapUrls(xmlText, rootOrigin) {
  const urls = [];
  if (!xmlText || typeof xmlText !== 'string') return urls;
  const locRe = /<loc[^>]*>([\s\S]*?)<\/loc>/gi;
  let m;
  while ((m = locRe.exec(xmlText)) !== null) {
    const raw = m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim();
    const norm = normalizePageUrl(raw);
    if (norm && shouldCrawlUrl(norm, rootOrigin)) {
      urls.push(norm);
    }
  }
  return [...new Set(urls)];
}

function isPlainTextManifest(res) {
  if (!res || !res.ok || !res.body) return false;
  const ct = (res.contentType || '').toLowerCase();
  if (ct.includes('text/html')) return false;
  const head = res.body.trim().slice(0, 180).toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return false;
  return head.length > 0;
}

function detectSpaShell(root, html) {
  const body = findByTag(root, 'body')[0] || root;
  const visibleText = getTextContent(body);
  const hasRootMount = /<div\s+id=["'](?:root|app|__next|__nuxt)["']/i.test(html);
  return visibleText.length < 160 && hasRootMount;
}

function collectOutboundAndCtaLinks(root, pageUrl, rootOrigin) {
  const candidates = [];
  const rootHost = normalizeHost(new URL(rootOrigin).hostname);

  for (const a of findByTag(root, 'a')) {
    const rawHref = getAttr(a, 'href');
    const resolved = resolveUrl(rawHref, pageUrl);
    if (!resolved) continue;

    const text = getTextContent(a).trim();
    const isCta =
      hasClass(a, /btn|button|cta|primary|action/) ||
      /\b(start|get|try|book|request|demo|pricing|trial|audit|signup|sign up|buy|subscribe)\b/i.test(text);

    let sameSite = false;
    try {
      sameSite = normalizeHost(new URL(resolved).hostname) === rootHost;
    } catch {
      sameSite = false;
    }

    if (sameSite || isCta) {
      candidates.push({
        url: resolved,
        label: text || rawHref,
        sourcePage: pageUrl,
        isCta
      });
    }
  }
  return candidates;
}

/**
 * Scan user's own live site up to maxPages, gathering HTML, site manifests, and broken CTA links.
 * @param {string} entryUrl
 * @param {{
 *   maxPages?: number,
 *   delayMs?: number,
 *   timeoutMs?: number,
 *   userAgent?: string,
 *   checkBrokenLinks?: boolean,
 *   onProgress?: (info: any) => void
 * }} [options]
 */
export async function scanOwnSite(entryUrl, options = {}) {
  let normalizedEntry = normalizePageUrl(entryUrl);
  if (!normalizedEntry) {
    throw new Error(`Invalid entry URL: ${entryUrl}`);
  }

  const parsedEntry = new URL(normalizedEntry);
  const origin = parsedEntry.origin;
  const maxPages = Math.max(1, Math.min(30, options.maxPages ?? 10));
  const defaultDelay = isLoopbackHost(parsedEntry.hostname) ? 0 : 200;
  const delayMs = options.delayMs ?? defaultDelay;
  const timeoutMs = options.timeoutMs ?? 10000;

  // Fetch site manifests in parallel
  const [robotsRes, sitemapRes, llmsRes, llmsFullRes] = await Promise.all([
    fetchHttpResource(`${origin}/robots.txt`, { timeoutMs, userAgent: options.userAgent }),
    fetchHttpResource(`${origin}/sitemap.xml`, { timeoutMs, userAgent: options.userAgent }),
    fetchHttpResource(`${origin}/llms.txt`, { timeoutMs, userAgent: options.userAgent }),
    fetchHttpResource(`${origin}/llms-full.txt`, { timeoutMs, userAgent: options.userAgent })
  ]);

  const robotsPresent = isPlainTextManifest(robotsRes);
  const sitemapPresent = sitemapRes.ok && /<(urlset|sitemapindex)\b/i.test(sitemapRes.body);
  const sitemapUrls = sitemapPresent ? parseSitemapUrls(sitemapRes.body, origin) : [];
  const llmsTxtPresent = isPlainTextManifest(llmsRes);
  const llmsFullTxtPresent = isPlainTextManifest(llmsFullRes);

  const visited = new Set();
  const queueMap = new Map();

  const enqueue = (urlStr, anchorText = '', forcedPriority = null) => {
    const norm = normalizePageUrl(urlStr);
    if (!norm || visited.has(norm) || !shouldCrawlUrl(norm, origin)) return;
    const { bucket, priority } = classifyPageBucket(norm, anchorText);
    const p = forcedPriority ?? priority;
    const existing = queueMap.get(norm);
    if (!existing || p > existing.priority) {
      queueMap.set(norm, { url: norm, bucket, priority: p });
    }
  };

  enqueue(normalizedEntry, 'homepage', 110);

  // Seed priority funnel paths if present in sitemap
  for (const smUrl of sitemapUrls.slice(0, 60)) {
    enqueue(smUrl, '');
  }

  const pages = [];
  const linkCandidates = [];
  const warnings = [];

  while (queueMap.size > 0 && pages.length < maxPages) {
    const nextItem = Array.from(queueMap.values()).sort((a, b) => b.priority - a.priority)[0];
    queueMap.delete(nextItem.url);
    if (visited.has(nextItem.url)) continue;
    visited.add(nextItem.url);

    if (pages.length > 0 && delayMs > 0) {
      await sleep(delayMs);
    }

    if (typeof options.onProgress === 'function') {
      options.onProgress({
        phase: 'crawl',
        index: pages.length + 1,
        maxPages,
        bucket: nextItem.bucket,
        url: nextItem.url
      });
    }

    const res = await fetchHttpResource(nextItem.url, { timeoutMs, userAgent: options.userAgent });
    const finalNorm = normalizePageUrl(res.finalUrl);
    if (finalNorm) visited.add(finalNorm);

    const isHtml =
      !res.contentType ||
      res.contentType.toLowerCase().includes('text/html') ||
      res.contentType.toLowerCase().includes('application/xhtml+xml');

    const root = res.ok && isHtml ? parseHtml(res.body) : null;
    const spaDetected = root ? detectSpaShell(root, res.body) : false;
    if (spaDetected) {
      warnings.push(`Sparse client-rendered SPA shell detected on ${res.finalUrl}`);
    }

    if (root) {
      const pageUrl = res.finalUrl || nextItem.url;
      for (const a of findByTag(root, 'a')) {
        const href = getAttr(a, 'href');
        const resolved = resolveUrl(href, pageUrl);
        if (resolved) {
          enqueue(resolved, getTextContent(a));
        }
      }
      linkCandidates.push(...collectOutboundAndCtaLinks(root, pageUrl, origin));
    }

    pages.push({
      url: nextItem.url,
      finalUrl: res.finalUrl || nextItem.url,
      bucket: nextItem.bucket,
      status: res.status,
      ok: res.ok && isHtml,
      ttfbMs: res.ttfbMs,
      totalMs: res.totalMs,
      redirectChain: res.redirectChain,
      headers: res.headers,
      setCookies: res.setCookies,
      contentType: res.contentType,
      payloadBytes: res.payloadBytes,
      html: res.ok && isHtml ? res.body : '',
      root,
      spaDetected,
      error: res.error
    });
  }

  // Probe common priority slugs even if unlinked in homepage nav? No, broken link checker already checks all linked CTAs!
  const linkCheck =
    options.checkBrokenLinks === false
      ? { checkedCount: 0, brokenCount: 0, brokenCtaLinks: [], brokenNavLinks: [], results: [] }
      : await checkLinks(linkCandidates, { timeoutMs: Math.min(6000, timeoutMs), maxLinks: 25 });

  return {
    meta: {
      entryUrl: normalizedEntry,
      origin,
      domain: normalizeHost(parsedEntry.hostname),
      scannedAt: new Date().toISOString(),
      maxPages
    },
    siteFiles: {
      robots: {
        present: robotsPresent,
        status: robotsRes.status,
        body: robotsPresent ? robotsRes.body : ''
      },
      sitemap: {
        present: sitemapPresent,
        status: sitemapRes.status,
        discoveredCount: sitemapUrls.length,
        urls: sitemapUrls.slice(0, 50)
      },
      llmsTxt: {
        present: llmsTxtPresent,
        status: llmsRes.status,
        body: llmsTxtPresent ? llmsRes.body : ''
      },
      llmsFullTxt: {
        present: llmsFullTxtPresent,
        status: llmsFullRes.status
      }
    },
    pages,
    linkCheck,
    warnings
  };
}
