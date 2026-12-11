/**
 * Self-Contained Interactive Dark-Mode HTML Dashboard Reporter.
 * Obsidian (#09090B) + Elevated Zinc (#111114) + Crimson (#DC2626 / #EF4444) aesthetic.
 * Features:
 *   - Pure inline SVG radial score gauge & 6-pillar progress bars
 *   - Pure inline SVG Own Site vs. Competitor side-by-side bar comparison chart
 *   - Interactive P0-P3 priority filters, pillar selector, and keyword search (vanilla JS)
 *   - Expandable change cards with local file:line badges, evidence & QA criteria
 *   - Copy-to-clipboard code viewer for llms.txt, schema-patch.jsonld, meta-tags-patch.html, & A/B roadmap
 *   - Print-friendly @media print CSS
 *   - Zero external CDNs; strict HTML-escaping on all scraped inputs to prevent XSS.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(num) {
  return `$${Math.round(Number(num || 0)).toLocaleString('en-US')}`;
}

function buildRadialGaugeSvg(score, grade) {
  const clamped = Math.max(0, Math.min(100, Number(score || 0)));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const strokeColor = clamped >= 80 ? '#10B981' : clamped >= 60 ? '#F59E0B' : '#EF4444';

  return `<svg width="156" height="156" viewBox="0 0 156 156" role="img" aria-label="Overall Growth Score ${clamped} out of 100">
    <circle cx="78" cy="78" r="${radius}" fill="none" stroke="#27272A" stroke-width="12" />
    <circle cx="78" cy="78" r="${radius}" fill="none" stroke="${strokeColor}" stroke-width="12"
      stroke-linecap="round" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}"
      transform="rotate(-90 78 78)" />
    <text x="78" y="75" text-anchor="middle" font-size="34" font-weight="800" fill="#FAFAFA">${clamped}</text>
    <text x="78" y="96" text-anchor="middle" font-size="12" font-weight="600" fill="#A1A1AA">/ 100 · GRADE ${escapeHtml(grade)}</text>
  </svg>`;
}

function buildComparisonChartSvg(patchPlan) {
  const diff = patchPlan.competitiveDiff;
  if (!diff || diff.mode !== 'competitive_diff' || !diff.competitorsSummary?.length) {
    return '';
  }

  const lead = diff.competitorsSummary[0];
  const ownCopy = patchPlan.audits?.copy?.croLintScore ?? 0;
  const ownConv = Math.round(((patchPlan.audits?.conversion?.score ?? 0) / 25) * 100);
  const ownSeo = Math.round(((patchPlan.audits?.seoGeo?.score ?? 0) / 15) * 100);

  const metrics = [
    { label: 'Copy Quality', own: ownCopy, rival: lead.scores?.copyStrengthScore ?? 0 },
    { label: 'Conversion Funnel', own: ownConv, rival: lead.scores?.conversionArchitectureScore ?? 0 },
    { label: 'SEO & GEO', own: ownSeo, rival: lead.scores?.seoGeoReadinessScore ?? 0 }
  ];

  const rows = metrics
    .map((m, idx) => {
      const y = 26 + idx * 54;
      const ownW = Math.round((Math.min(100, m.own) / 100) * 260);
      const rivalW = Math.round((Math.min(100, m.rival) / 100) * 260);
      return `<g transform="translate(0, ${y})">
        <text x="0" y="14" font-size="12" font-weight="600" fill="#E4E4E7">${escapeHtml(m.label)}</text>
        <rect x="135" y="2" width="260" height="11" rx="4" fill="#18181B" />
        <rect x="135" y="2" width="${ownW}" height="11" rx="4" fill="#EF4444" />
        <text x="404" y="12" font-size="11" font-weight="700" fill="#FAFAFA">${m.own}</text>
        <rect x="135" y="18" width="260" height="11" rx="4" fill="#18181B" />
        <rect x="135" y="18" width="${rivalW}" height="11" rx="4" fill="#52525B" />
        <text x="404" y="28" font-size="11" font-weight="600" fill="#A1A1AA">${m.rival}</text>
      </g>`;
    })
    .join('\n');

  return `<svg viewBox="0 0 460 198" width="100%" height="198" role="img" aria-label="Own Site vs Competitor Comparison Chart">
    <g transform="translate(135, 8)">
      <rect x="0" y="0" width="10" height="10" rx="2" fill="#EF4444" />
      <text x="16" y="9" font-size="11" fill="#FAFAFA">Your Site (${escapeHtml(patchPlan.target?.domain)})</text>
      <rect x="160" y="0" width="10" height="10" rx="2" fill="#52525B" />
      <text x="176" y="9" font-size="11" fill="#A1A1AA">${escapeHtml(lead.domain)}</text>
    </g>
    ${rows}
  </svg>`;
}

/**
 * Render self-contained interactive dark-mode HTML executive report.
 * @param {any} patchPlan
 * @param {{ technicalPatches?: any, abRoadmap?: any, rewriteBriefs?: any[] }} [artifacts]
 */
export function renderHtmlDashboardReport(patchPlan, artifacts = {}) {
  const sc = patchPlan.scorecard || {};
  const diff = patchPlan.competitiveDiff || {};
  const roi = patchPlan.roiModel || null;
  const changes = patchPlan.changes || [];
  const tech = artifacts.technicalPatches || {};
  const abRoadmapMd = artifacts.abRoadmap?.markdown || '';

  const pillarBarsHtml = (sc.pillarBreakdown || [])
    .map((p) => {
      if (p.status === 'standalone_redistributed') {
        return `<div class="pillar-row">
          <div class="pillar-meta"><span>${escapeHtml(p.label)}</span><span class="muted">Standalone Mode (15 pts redistributed)</span></div>
          <div class="bar-track"><div class="bar-fill bar-muted" style="width:0%"></div></div>
        </div>`;
      }
      const pct = p.weightedMax > 0 ? Math.round((p.weightedScore / p.weightedMax) * 100) : 0;
      const barCls = pct >= 80 ? 'bar-ok' : pct >= 60 ? 'bar-warn' : 'bar-bad';
      return `<div class="pillar-row">
        <div class="pillar-meta"><span>${escapeHtml(p.label)}</span><strong>${p.weightedScore} / ${p.weightedMax} (${pct}%)</strong></div>
        <div class="bar-track"><div class="bar-fill ${barCls}" style="width:${pct}%"></div></div>
      </div>`;
    })
    .join('\n');

  const roiHtml = roi
    ? `<section class="card">
        <div class="section-head">
          <h2>Modeled Revenue Upside <span class="pill pill-outline">Modeled Estimates</span></h2>
          <p class="muted">Inputs: ${roi.inputs.monthlyTraffic.toLocaleString('en-US')} monthly visits · ${roi.inputs.baselineCvrPct}% baseline CVR · ${formatMoney(roi.inputs.aov)} AOV</p>
        </div>
        <div class="grid-3">
          ${roi.scenarios
            .map(
              (s) => `<div class="subcard">
                <div class="muted small">${escapeHtml(s.tier)}</div>
                <div class="big-num">+${formatMoney(s.monthlyRevenueDelta)}<span class="small muted">/mo</span></div>
                <div class="crimson-text small">+${formatMoney(s.annualRevenueDelta)}/yr · ${s.projectedCvrPct}% CVR</div>
                <div class="formula">${escapeHtml(s.formula)}</div>
              </div>`
            )
            .join('\n')}
        </div>
        <p class="disclaimer">${escapeHtml(roi.disclaimer)}</p>
      </section>`
    : '';

  const diffHtml =
    diff.mode === 'competitive_diff'
      ? `<section class="card">
          <div class="section-head">
            <h2>12-Dimension Competitive Matrix</h2>
            <div class="pill-row">
              <span class="pill pill-win">WIN ${diff.summary.wins}</span>
              <span class="pill pill-tie">TIE ${diff.summary.ties}</span>
              <span class="pill pill-lose">LOSE ${diff.summary.loses}</span>
            </div>
          </div>
          <div class="grid-2-asym">
            <div>${buildComparisonChartSvg(patchPlan)}</div>
            <div class="subcard">
              <h3>Market White-Space</h3>
              ${
                diff.whiteSpaceOpportunities?.length > 0
                  ? `<ul class="compact-list">${diff.whiteSpaceOpportunities
                      .map((w) => `<li><strong>${escapeHtml(w.area)}:</strong> ${escapeHtml(w.opportunity)}</li>`)
                      .join('')}</ul>`
                  : '<p class="muted">No unclaimed category white-space detected; differentiate via faster proof & copy.</p>'
              }
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Dimension</th><th>Your Site</th><th>Competitor Benchmark</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                ${diff.dimensions
                  .map(
                    (d) => `<tr>
                      <td><strong>${escapeHtml(d.dimension)}</strong></td>
                      <td>${escapeHtml(d.ownValue)}</td>
                      <td>${escapeHtml(d.competitorBenchmark)}</td>
                      <td><span class="pill pill-${d.status.toLowerCase()}">${escapeHtml(d.status)}</span></td>
                      <td class="muted">${escapeHtml(d.actionDirective)}</td>
                    </tr>`
                  )
                  .join('\n')}
              </tbody>
            </table>
          </div>
        </section>`
      : '';

  const changeCardsHtml = changes
    .map((chg) => {
      const localBadges = (chg.localRefs || [])
        .map((r) => `<span class="code-badge">${escapeHtml(r.filePath)}:${r.lineNumber}</span>`)
        .join(' ');
      const searchCorpus = escapeHtml(
        `${chg.ticketId} ${chg.title} ${chg.pillar} ${chg.evidenceSnippet} ${chg.recommendedFix}`
      ).toLowerCase();

      return `<details class="change-card" data-priority="${escapeHtml(chg.priority)}" data-pillar="${escapeHtml(chg.pillar)}" data-search="${searchCorpus}" ${chg.priority === 'P0' ? 'open' : ''}>
        <summary>
          <div class="chg-left">
            <span class="prio-badge prio-${escapeHtml(chg.priority.toLowerCase())}">${escapeHtml(chg.priority)}</span>
            <span class="ticket-id">${escapeHtml(chg.ticketId)}</span>
            <span class="chg-title">${escapeHtml(chg.title)}</span>
          </div>
          <div class="chg-right">
            <span class="pill pill-outline">${escapeHtml(chg.pillar)}</span>
            <span class="pxl-pill">PXL ${chg.pxlScore}/100</span>
          </div>
        </summary>
        <div class="chg-body">
          <div class="kv-grid">
            <div><span class="kv-label">Affected URL:</span> <span class="mono">${escapeHtml(chg.sourceUrl)}</span></div>
            <div><span class="kv-label">Severity / Effort:</span> ${escapeHtml(chg.severity.toUpperCase())} · ${escapeHtml(chg.effort)}</div>
            ${localBadges ? `<div><span class="kv-label">Local Source:</span> ${localBadges}</div>` : ''}
            <div><span class="kv-label">Rival Benchmark:</span> ${escapeHtml(chg.rivalBenchmark)}</div>
          </div>
          <div class="diff-box">
            <div class="diff-before">
              <div class="diff-tag">BEFORE // EVIDENCE</div>
              <p>${escapeHtml(chg.evidenceSnippet)}</p>
            </div>
            <div class="diff-after">
              <div class="diff-tag">AFTER // RECOMMENDED FIX</div>
              <p>${escapeHtml(chg.recommendedFix)}</p>
            </div>
          </div>
          <div class="qa-line"><strong>QA Verification:</strong> ${escapeHtml(chg.qaCheck)}</div>
        </div>
      </details>`;
    })
    .join('\n');

  const patchTabs = [
    { id: 'llms', label: 'llms.txt', content: tech.llmsTxt || '# Run diff/audit with --out to generate llms.txt' },
    { id: 'jsonld', label: 'schema-patch.jsonld', content: tech.schemaJsonLd || '{}' },
    { id: 'meta', label: 'meta-tags-patch.html', content: tech.metaTagsHtml || '<!-- Meta tags patch -->' },
    { id: 'ab', label: 'ab-test-roadmap.md', content: abRoadmapMd || '# 30-Day A/B Roadmap' }
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Growth Diff Engine — Final Changes Report (${escapeHtml(patchPlan.target?.domain || 'Audit')})</title>
  <style>
    :root {
      --bg: #09090B;
      --card: #111114;
      --surface: #18181B;
      --border: #27272A;
      --text: #FAFAFA;
      --muted: #A1A1AA;
      --crimson: #DC2626;
      --crimson-bright: #EF4444;
      --ok: #10B981;
      --warn: #F59E0B;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
      padding: 28px 20px 64px;
    }
    .container { max-width: 1180px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }
    .hero-header {
      background: linear-gradient(135deg, #111115 0%, #09090B 65%);
      border: 1px solid var(--border);
      border-top: 2px solid var(--crimson);
      border-radius: 14px;
      padding: 24px 28px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
    }
    .eyebrow { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; letter-spacing: 1.4px; color: var(--crimson-bright); font-weight: 700; }
    h1 { margin: 6px 0 8px; font-size: 28px; letter-spacing: -0.5px; }
    h2 { margin: 0 0 10px; font-size: 19px; }
    h3 { margin: 0 0 10px; font-size: 15px; }
    .muted { color: var(--muted); }
    .small { font-size: 13px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; word-break: break-all; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 22px 24px; }
    .subcard { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
    .grid-2 { display: grid; grid-template-columns: 200px 1fr; gap: 24px; align-items: center; }
    .grid-2-asym { display: grid; grid-template-columns: 1.2fr 1fr; gap: 18px; align-items: start; margin-bottom: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    @media (max-width: 820px) { .grid-2, .grid-2-asym, .grid-3 { grid-template-columns: 1fr; } }
    .pillar-row { margin-bottom: 12px; }
    .pillar-row:last-child { margin-bottom: 0; }
    .pillar-meta { display: flex; justify-content: space-between; font-size: 13.5px; margin-bottom: 5px; }
    .bar-track { height: 9px; background: var(--surface); border-radius: 999px; overflow: hidden; border: 1px solid var(--border); }
    .bar-fill { height: 100%; border-radius: 999px; }
    .bar-ok { background: var(--ok); }
    .bar-warn { background: var(--warn); }
    .bar-bad { background: var(--crimson-bright); }
    .bar-muted { background: #3F3F46; }
    .kpi-strip { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
    .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .pill-outline { border: 1px solid var(--border); color: var(--muted); background: var(--surface); }
    .pill-win { background: rgba(16,185,129,0.16); color: #34D399; border: 1px solid rgba(16,185,129,0.4); }
    .pill-tie { background: rgba(245,158,11,0.16); color: #FBBF24; border: 1px solid rgba(245,158,11,0.4); }
    .pill-lose { background: rgba(239,68,68,0.16); color: #F87171; border: 1px solid rgba(239,68,68,0.4); }
    .pill-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .section-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
    .big-num { font-size: 24px; font-weight: 800; margin: 4px 0; }
    .crimson-text { color: var(--crimson-bright); font-weight: 600; }
    .formula { font-family: ui-monospace, monospace; font-size: 11px; color: var(--muted); margin-top: 8px; word-break: break-word; }
    .disclaimer { font-size: 12px; color: var(--muted); margin: 12px 0 0; font-style: italic; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 10px; border-bottom: 1px solid var(--border); vertical-align: top; }
    th { color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 0.6px; }
    .filter-bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 16px; }
    .filter-btns { display: flex; flex-wrap: wrap; gap: 6px; }
    button.btn-filter {
      background: var(--surface); color: var(--muted); border: 1px solid var(--border);
      padding: 6px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    button.btn-filter.active { background: var(--crimson); color: #fff; border-color: var(--crimson); }
    select, input[type="search"] {
      background: var(--surface); color: var(--text); border: 1px solid var(--border);
      padding: 7px 11px; border-radius: 8px; font-size: 13px;
    }
    .change-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 10px; overflow: hidden; }
    .change-card summary {
      list-style: none; cursor: pointer; padding: 14px 16px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
    }
    .change-card summary::-webkit-details-marker { display: none; }
    .chg-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .chg-right { display: flex; align-items: center; gap: 8px; }
    .prio-badge { padding: 2px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 800; }
    .prio-p0 { background: rgba(220,38,38,0.22); color: #FCA5A5; border: 1px solid #DC2626; }
    .prio-p1 { background: rgba(245,158,11,0.20); color: #FDE68A; border: 1px solid #D97706; }
    .prio-p2 { background: rgba(59,130,246,0.20); color: #93C5FD; border: 1px solid #2563EB; }
    .prio-p3 { background: rgba(161,161,170,0.16); color: #D4D4D8; border: 1px solid #52525B; }
    .ticket-id { font-family: ui-monospace, monospace; font-size: 12px; color: var(--muted); }
    .chg-title { font-weight: 700; font-size: 14.5px; }
    .pxl-pill { font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; color: #FAFAFA; background: #27272A; padding: 3px 9px; border-radius: 6px; }
    .chg-body { padding: 0 16px 16px; border-top: 1px solid var(--border); }
    .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px 16px; padding: 12px 0; font-size: 13px; }
    .kv-label { color: var(--muted); font-weight: 600; }
    .code-badge { font-family: ui-monospace, monospace; font-size: 12px; background: #09090B; border: 1px solid #3F3F46; padding: 2px 7px; border-radius: 5px; color: #F87171; }
    .diff-box { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 8px 0 12px; }
    @media (max-width: 720px) { .diff-box { grid-template-columns: 1fr; } }
    .diff-before, .diff-after { padding: 12px; border-radius: 8px; font-size: 13px; }
    .diff-before { background: rgba(220,38,38,0.08); border: 1px solid rgba(220,38,38,0.35); }
    .diff-after { background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.35); }
    .diff-before p, .diff-after p { margin: 6px 0 0; }
    .diff-tag { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.7px; }
    .diff-before .diff-tag { color: #F87171; }
    .diff-after .diff-tag { color: #34D399; }
    .qa-line { font-size: 13px; background: #09090B; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--border); }
    .patch-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; align-items: center; }
    .code-panel { background: #09090B; border: 1px solid var(--border); border-radius: 10px; padding: 14px; overflow-x: auto; font-family: ui-monospace, monospace; font-size: 12.5px; color: #E4E4E7; max-height: 360px; white-space: pre-wrap; }
    .btn-copy { margin-left: auto; background: var(--surface); color: var(--text); border: 1px solid var(--border); padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 12.5px; font-weight: 600; }
    .compact-list { margin: 0; padding-left: 18px; font-size: 13px; }
    .compact-list li { margin-bottom: 8px; }
    @media print {
      body { background: #fff; color: #111; padding: 0; }
      .card, .subcard, .hero-header, .change-card { background: #fff; border-color: #d4d4d8; color: #111; }
      .filter-bar, .btn-copy { display: none; }
      .muted, .kv-label { color: #52525b; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="hero-header">
      <div>
        <div class="eyebrow">GROWTH DIFF ENGINE // FINAL CHANGES DASHBOARD</div>
        <h1>${escapeHtml(patchPlan.target?.domain || 'Brand Audit')}</h1>
        <div class="muted small">Entry URL: <span class="mono">${escapeHtml(patchPlan.target?.entryUrl)}</span> · Mode: <strong>${escapeHtml(patchPlan.mode)}</strong> · Generated ${escapeHtml(patchPlan.generatedAt)}</div>
        <div class="kpi-strip">
          <span class="pill prio-p0">P0 Ship Today: ${sc.priorityCounts?.P0 ?? 0}</span>
          <span class="pill prio-p1">P1 This Week: ${sc.priorityCounts?.P1 ?? 0}</span>
          <span class="pill prio-p2">P2 This Sprint: ${sc.priorityCounts?.P2 ?? 0}</span>
          <span class="pill prio-p3">P3 A/B Tests: ${sc.priorityCounts?.P3 ?? 0}</span>
        </div>
      </div>
      <div>${buildRadialGaugeSvg(sc.overallScore, sc.overallGrade)}</div>
    </header>

    <section class="card">
      <h2>6-Pillar Growth Scorecard</h2>
      <div class="grid-2">
        <div class="subcard">
          <div class="muted small">Crawled Pages</div>
          <div class="big-num">${patchPlan.target?.pagesSucceeded ?? 0} / ${patchPlan.target?.pagesCrawled ?? 0}</div>
          <div class="muted small">Local Files Indexed: ${patchPlan.target?.localFilesIndexed ?? 0}</div>
          <div class="muted small">Total Findings: ${sc.totalFindings ?? 0}</div>
        </div>
        <div>${pillarBarsHtml}</div>
      </div>
    </section>

    ${roiHtml}
    ${diffHtml}

    <section class="card">
      <div class="section-head">
        <h2>Prioritized Final Changes Backlog</h2>
        <span class="muted small" id="visible-count">Showing ${changes.length} of ${changes.length} items</span>
      </div>
      <div class="filter-bar">
        <div class="filter-btns" id="prio-filters">
          <button type="button" class="btn-filter active" data-prio="ALL">All (${changes.length})</button>
          <button type="button" class="btn-filter" data-prio="P0">P0 (${sc.priorityCounts?.P0 ?? 0})</button>
          <button type="button" class="btn-filter" data-prio="P1">P1 (${sc.priorityCounts?.P1 ?? 0})</button>
          <button type="button" class="btn-filter" data-prio="P2">P2 (${sc.priorityCounts?.P2 ?? 0})</button>
          <button type="button" class="btn-filter" data-prio="P3">P3 (${sc.priorityCounts?.P3 ?? 0})</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <select id="pillar-filter" aria-label="Filter by pillar">
            <option value="ALL">All Pillars</option>
            <option value="conversion">Conversion</option>
            <option value="copy">Copy Quality</option>
            <option value="seo_geo">SEO &amp; GEO</option>
            <option value="perf_mobile">Perf &amp; Mobile</option>
            <option value="a11y_tracking">A11y &amp; Tracking</option>
            <option value="competitive">Competitive Diff</option>
          </select>
          <input id="search-input" type="search" placeholder="Search issues, URLs, fixes..." aria-label="Search changes" />
        </div>
      </div>
      <div id="changes-list">
        ${changeCardsHtml}
      </div>
    </section>

    <section class="card">
      <h2>Ready-to-Deploy Generated Patches</h2>
      <div class="patch-tabs">
        ${patchTabs
          .map(
            (t, i) => `<button type="button" class="btn-filter ${i === 0 ? 'active' : ''}" data-tab="${escapeHtml(t.id)}">${escapeHtml(t.label)}</button>`
          )
          .join('')}
        <button type="button" class="btn-copy" id="copy-patch-btn">Copy Active Patch</button>
      </div>
      ${patchTabs
        .map(
          (t, i) => `<pre class="code-panel" id="panel-${escapeHtml(t.id)}" style="display:${i === 0 ? 'block' : 'none'}">${escapeHtml(t.content)}</pre>`
        )
        .join('\n')}
    </section>
  </div>

  <script>
    (function () {
      var activePrio = 'ALL';
      var activePillar = 'ALL';
      var query = '';
      var cards = Array.prototype.slice.call(document.querySelectorAll('.change-card'));
      var countEl = document.getElementById('visible-count');

      function applyFilters() {
        var shown = 0;
        cards.forEach(function (card) {
          var pOk = activePrio === 'ALL' || card.getAttribute('data-priority') === activePrio;
          var pilOk = activePillar === 'ALL' || card.getAttribute('data-pillar') === activePillar;
          var qOk = !query || (card.getAttribute('data-search') || '').indexOf(query) !== -1;
          var vis = pOk && pilOk && qOk;
          card.style.display = vis ? 'block' : 'none';
          if (vis) shown += 1;
        });
        if (countEl) countEl.textContent = 'Showing ' + shown + ' of ' + cards.length + ' items';
      }

      document.querySelectorAll('#prio-filters .btn-filter').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('#prio-filters .btn-filter').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          activePrio = btn.getAttribute('data-prio') || 'ALL';
          applyFilters();
        });
      });

      var pillarSel = document.getElementById('pillar-filter');
      if (pillarSel) {
        pillarSel.addEventListener('change', function () {
          activePillar = pillarSel.value || 'ALL';
          applyFilters();
        });
      }

      var searchEl = document.getElementById('search-input');
      if (searchEl) {
        searchEl.addEventListener('input', function () {
          query = (searchEl.value || '').trim().toLowerCase();
          applyFilters();
        });
      }

      var activeTab = 'llms';
      document.querySelectorAll('[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeTab = btn.getAttribute('data-tab');
          document.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          document.querySelectorAll('.code-panel').forEach(function (p) { p.style.display = 'none'; });
          var panel = document.getElementById('panel-' + activeTab);
          if (panel) panel.style.display = 'block';
        });
      });

      var copyBtn = document.getElementById('copy-patch-btn');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var panel = document.getElementById('panel-' + activeTab);
          if (!panel) return;
          var txt = panel.textContent || '';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              copyBtn.textContent = 'Copied!';
              setTimeout(function () { copyBtn.textContent = 'Copy Active Patch'; }, 1600);
            });
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}
