/**
 * Broken CTA & Critical Internal Link Verifier.
 * Issues polite HEAD requests (falling back to GET on 405/501) capped at 25 URLs per run
 * to catch 404/5xx dead conversion links as P0 Critical Revenue Leaks.
 */

const DEFAULT_USER_AGENT =
  'GrowthDiffEngine/1.0 (+https://github.com/saimrohe11/growth-diff-engine; own-site-audit)';

/**
 * Probe a single URL with HEAD, falling back to GET if HEAD is unsupported.
 * @param {string} targetUrl
 * @param {{ timeoutMs?: number, userAgent?: string }} [options]
 */
export async function checkSingleLink(targetUrl, options = {}) {
  const timeoutMs = options.timeoutMs ?? 6000;
  const userAgent = options.userAgent || DEFAULT_USER_AGENT;

  const probe = async (method) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
    try {
      const res = await fetch(targetUrl, {
        method,
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8'
        }
      });
      // Immediately cancel response stream to avoid downloading large bodies
      if (res.body && typeof res.body.cancel === 'function') {
        res.body.cancel().catch(() => {});
      }
      return {
        status: res.status,
        finalUrl: res.url || targetUrl,
        error: null
      };
    } catch (err) {
      return {
        status: 0,
        finalUrl: targetUrl,
        error: err?.message || String(err)
      };
    } finally {
      clearTimeout(timer);
    }
  };

  let res = await probe('HEAD');
  if (res.status === 405 || res.status === 501) {
    res = await probe('GET');
  }

  let health = 'ok';
  if (res.status === 0 || res.status === 404 || res.status === 410 || res.status >= 500) {
    health = 'broken';
  } else if (res.status === 401 || res.status === 403 || res.status === 429) {
    health = 'restricted';
  } else if (res.status >= 400) {
    health = 'broken';
  }

  return {
    url: targetUrl,
    finalUrl: res.finalUrl,
    status: res.status,
    health,
    error: res.error
  };
}

/**
 * Verify unique CTA destinations and critical internal links (capped at 25 URLs).
 * @param {Array<{ url: string, label?: string, sourcePage?: string, isCta?: boolean }>} linkCandidates
 * @param {{ maxLinks?: number, timeoutMs?: number, concurrency?: number, userAgent?: string }} [options]
 */
export async function checkLinks(linkCandidates, options = {}) {
  const maxLinks = Math.min(25, options.maxLinks ?? 25);
  const concurrency = Math.max(1, Math.min(4, options.concurrency ?? 3));

  // Prioritize CTA links before general nav links when deduplicating
  const sorted = (linkCandidates || [])
    .filter((item) => item && typeof item.url === 'string' && /^https?:\/\//i.test(item.url))
    .slice()
    .sort((a, b) => Number(Boolean(b.isCta)) - Number(Boolean(a.isCta)));

  const uniqueMap = new Map();
  for (const item of sorted) {
    if (!uniqueMap.has(item.url)) {
      uniqueMap.set(item.url, {
        url: item.url,
        label: item.label || '',
        sourcePage: item.sourcePage || '',
        isCta: Boolean(item.isCta)
      });
    } else if (item.isCta) {
      uniqueMap.get(item.url).isCta = true;
      if (!uniqueMap.get(item.url).label && item.label) {
        uniqueMap.get(item.url).label = item.label;
      }
    }
    if (uniqueMap.size >= maxLinks) break;
  }

  const queue = Array.from(uniqueMap.values());
  const results = [];
  let cursor = 0;

  const worker = async () => {
    while (cursor < queue.length) {
      const idx = cursor;
      cursor += 1;
      const item = queue[idx];
      const probeResult = await checkSingleLink(item.url, options);
      results.push({
        ...item,
        ...probeResult
      });
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, queue.length)) }, () => worker()));

  const brokenLinks = results.filter((r) => r.health === 'broken');
  const brokenCtaLinks = brokenLinks.filter((r) => r.isCta);
  const brokenNavLinks = brokenLinks.filter((r) => !r.isCta);

  return {
    checkedCount: results.length,
    brokenCount: brokenLinks.length,
    brokenCtaLinks,
    brokenNavLinks,
    results
  };
}
