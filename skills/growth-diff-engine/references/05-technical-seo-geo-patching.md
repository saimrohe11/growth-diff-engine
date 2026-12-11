# Playbook 05: Technical SEO, GEO (`/llms.txt`) & Core Web Vitals Patching

> **Source Modules:** `src/auditors/seo-geo-auditor.mjs`, `src/auditors/perf-mobile-auditor.mjs`, `src/generators/technical-patch-generator.mjs`

Search visibility in 2026 requires passing both traditional Google indexing checks and Generative Engine Optimization (GEO) discovery for ChatGPT, Perplexity, and Gemini—while keeping initial page loads fast and layout-shift-free.

---

## 1. Generative Engine Optimization (GEO): `/llms.txt`

AI answer engines fetch `/llms.txt` as a structured Markdown index of your site. `live-site-scanner.mjs` verifies that `/llms.txt` returns `HTTP 200 OK` with **non-HTML** content (`text/plain` or `text/markdown`, NOT an SPA fallback `index.html`).

### Standard `llms.txt` Structure (`generated-fixes/llms.txt`)
```markdown
# BrandName

> Concise 1-sentence value summary citing target buyer, mechanism, and outcome.

## Core Pages
- [Homepage](https://yourbrand.com/)
- [Pricing](https://yourbrand.com/pricing)
- [Customers](https://yourbrand.com/customers)

## Pricing & Offer Summary
- Tiers detected: Starter, Growth, Enterprise
- Trials / Guarantees: 14-day free trial, 30-day money-back guarantee
```

**Deployment Rules:**
1. Place at root public directory (`/public/llms.txt` in Next.js/Vite/Astro or root static dir).
2. Ensure CDN/SPA rewrite rules do **not** serve `index.html` for `/llms.txt`.
3. Never include banned AI-slop adjectives or unverified claims inside `/llms.txt`.

---

## 2. Valid JSON-LD `@graph` (`generated-fixes/schema-patch.jsonld`)

Rich schema links your corporate entity, website, software/product pricing offer, and buyer objection FAQs in one `@graph` array:
- `Organization` (`@id: origin/#organization`, `name`, `url`, `sameAs`)
- `WebSite` (`@id: origin/#website`, `publisher`)
- `SoftwareApplication` or `Product` (includes `offers.price` & `priceCurrency` when numeric pricing is detected)
- `FAQPage` (structured objection-handling Q&A matching visible on-page FAQs)

**Validation Gate:** Always parse the generated JSON-LD block via `JSON.parse()` before deploying. Never emit trailing commas or fabricated `aggregateRating` numbers—leave `[INSERT: ...]` placeholders for unverified external links.

---

## 3. Meta Tags, Canonical & Social Cards (`generated-fixes/meta-tags-patch.html`)

| Tag | Optimal Target | Conversion / Crawl Impact |
| --- | --- | --- |
| `<meta name="viewport">` | `width=device-width, initial-scale=1` | Required for mobile usability & responsive tap targets |
| `<title>` | `30–60` characters | Prevents SERP truncation while preserving brand + value prop |
| `<meta name="description">` | `120–160` characters | Drives organic SERP CTR with concrete offer + trial cues |
| `<link rel="canonical">` | Absolute HTTPS canonical URL | Prevents UTM/query-string duplicate indexing |
| OpenGraph (`og:title`, `og:description`, `og:image`, `og:url`) | Present on every funnel page | Controls Slack/LinkedIn/X share previews |
| Twitter (`twitter:card = summary_large_image`) | Present with title + desc + image | Maximizes social referral click-throughs |

---

## 4. Core Web Vitals & Security Header Quick Wins

1. **Render-Blocking Head Scripts (`FCP`/`LCP`):** Never place synchronous `<script src="...">` inside `<head>`. Add `defer`, `async`, or `type="module"`.
2. **Cumulative Layout Shift (`CLS`):** Declare explicit `width` and `height` attributes on every `<img>` element (`aspect-ratio` preserved before image decode).
3. **Below-the-Fold Lazy Loading:** Add `loading="lazy" decoding="async"` on images below the hero fold (`idx >= 1` outside `<header>`), while keeping the hero LCP image eager.
4. **Security Response Headers:** Configure CDN/reverse proxy headers:
   - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
   - `Content-Security-Policy` (scoped to trusted script/style origins)
   - `X-Frame-Options: DENY` (or `SAMEORIGIN`)
   - `X-Content-Type-Options: nosniff`
