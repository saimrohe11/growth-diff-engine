/**
 * Markdown Final Changes Report Renderer.
 * Outputs executive + developer-ready final-changes-report.md combining
 * scorecard, modeled ROI impact, 12-dimension competitive matrix, P0-P3 backlog
 * with exact file:line mappings, CRO rewrite briefs, and generated patch inventory.
 */

function escapePipe(str) {
  return String(str || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function formatMoney(num) {
  return `$${Math.round(Number(num || 0)).toLocaleString('en-US')}`;
}

/**
 * Render complete Markdown Final Changes Report.
 * @param {any} patchPlan
 * @param {{ rewriteBriefs?: any[], technicalPatches?: any, abRoadmap?: any, githubIssues?: any[] }} [artifacts]
 */
export function renderMarkdownFinalReport(patchPlan, artifacts = {}) {
  const sc = patchPlan.scorecard || {};
  const diff = patchPlan.competitiveDiff || {};
  const roi = patchPlan.roiModel || null;
  const changes = patchPlan.changes || [];
  const rewriteBriefs = artifacts.rewriteBriefs || [];
  const lines = [];

  lines.push(`# Growth Diff Engine — Final Changes Report (${patchPlan.target?.domain || 'Site Audit'})`);
  lines.push('');
  lines.push(
    `> **Target URL:** ${patchPlan.target?.entryUrl} | **Mode:** \`${patchPlan.mode}\` | **Generated:** ${patchPlan.generatedAt}`
  );
  if (patchPlan.target?.localRepoDir) {
    lines.push(
      `> **Local Repo Indexed:** \`${patchPlan.target.localRepoDir}\` (${patchPlan.target.localFilesIndexed} files mapped with exact \`file:line\` refs)`
    );
  }
  lines.push('');
  lines.push('---');
  lines.push('');

  // 1. Executive Scorecard
  lines.push('## 1. Executive Growth Scorecard');
  lines.push('');
  lines.push(
    `**Overall Growth Readiness Score:** **${sc.overallScore}/100 (Grade ${sc.overallGrade})** · ` +
      `**P0:** ${sc.priorityCounts?.P0 ?? 0} · **P1:** ${sc.priorityCounts?.P1 ?? 0} · ` +
      `**P2:** ${sc.priorityCounts?.P2 ?? 0} · **P3:** ${sc.priorityCounts?.P3 ?? 0}`
  );
  lines.push('');
  lines.push('| Pillar | Raw Score | Weighted Score | Weight Share | Status |');
  lines.push('| --- | ---: | ---: | ---: | --- |');
  for (const p of sc.pillarBreakdown || []) {
    if (p.status === 'standalone_redistributed') {
      lines.push(`| ${p.label} | N/A | N/A | 0% | Standalone (15 pts redistributed to Conv & Copy) |`);
    } else {
      const pct = p.weightedMax > 0 ? Math.round((p.weightedScore / p.weightedMax) * 100) : 0;
      const badge = pct >= 80 ? 'Strong' : pct >= 60 ? 'Needs Work' : 'Critical Gap';
      lines.push(`| ${p.label} | ${p.rawScore}/${p.rawMax} | **${p.weightedScore}/${p.weightedMax}** | ${p.weightedMax}% | ${badge} (${pct}%) |`);
    }
  }
  lines.push('');

  // 2. Modeled Revenue Impact
  if (roi) {
    lines.push('## 2. Modeled Revenue Impact *(Modeled Estimates)*');
    lines.push('');
    lines.push(
      `Baseline inputs: **${roi.inputs.monthlyTraffic.toLocaleString('en-US')} monthly visits**, ` +
        `**${roi.inputs.baselineCvrPct}% CVR** (${roi.baseline.monthlyConversions} conv/mo), ` +
        `**${formatMoney(roi.inputs.aov)} AOV** -> **${formatMoney(roi.baseline.monthlyRevenue)}/mo** (${formatMoney(roi.baseline.annualRevenue)}/yr).`
    );
    lines.push('');
    lines.push('| Scenario | Projected CVR | Monthly Revenue Delta | Annual Revenue Delta | Transparent Formula |');
    lines.push('| --- | ---: | ---: | ---: | --- |');
    for (const s of roi.scenarios) {
      lines.push(
        `| ${s.tier} | ${s.projectedCvrPct}% | **+${formatMoney(s.monthlyRevenueDelta)}/mo** | **+${formatMoney(s.annualRevenueDelta)}/yr** | \`${escapePipe(s.formula)}\` |`
      );
    }
    lines.push('');
    lines.push(`> *Disclaimer: ${roi.disclaimer}*`);
    lines.push('');
  }

  // 3. 12-Dimension Competitive Matrix
  if (diff.mode === 'competitive_diff') {
    lines.push('## 3. 12-Dimension Competitive Win / Tie / Lose Matrix');
    lines.push('');
    lines.push(
      `Compared against **${diff.competitorDomains.join(', ')}** — ` +
        `**WIN:** ${diff.summary.wins} · **TIE:** ${diff.summary.ties} · **LOSE:** ${diff.summary.loses}`
    );
    lines.push('');
    lines.push('| Dimension | Your Site | Competitor Benchmark | Status | Strategic Action |');
    lines.push('| --- | --- | --- | :---: | --- |');
    for (const d of diff.dimensions) {
      lines.push(
        `| ${d.dimension} | ${escapePipe(d.ownValue)} | ${escapePipe(d.competitorBenchmark)} | **${d.status}** | ${escapePipe(d.actionDirective)} |`
      );
    }
    lines.push('');

    if (diff.unfairAdvantages?.length > 0) {
      lines.push('### Your Unfair Advantages (Amplify in Hero & Ads)');
      for (const adv of diff.unfairAdvantages) {
        lines.push(`- **${adv.dimension}:** ${adv.ownValue} (${adv.deltaSummary})`);
      }
      lines.push('');
    }

    if (diff.whiteSpaceOpportunities?.length > 0) {
      lines.push('### Market White-Space Opportunities (Unclaimed by Rivals)');
      for (const ws of diff.whiteSpaceOpportunities) {
        lines.push(`- **${ws.area}** (${ws.status}): ${ws.opportunity}`);
      }
      lines.push('');
    }

    if (diff.martechGapTools?.length > 0) {
      lines.push('### MarTech & Attribution Blind Spots');
      lines.push(
        `Tools detected on rivals but absent on your site: ${diff.martechGapTools
          .slice(0, 8)
          .map((t) => `\`${t.name}\` (${t.usedBy.join(', ')})`)
          .join(', ')}.`
      );
      lines.push('');
    }
  }

  // 4. Prioritized Final Changes Backlog
  lines.push('## 4. Prioritized Final Changes Backlog (`P0` -> `P3`)');
  lines.push('');

  const groups = [
    { tier: 'P0', heading: 'P0 — Ship Today (Critical Revenue & Conversion Blockers)' },
    { tier: 'P1', heading: 'P1 — Ship This Week (High-PXL Conversion, Copy & Tracking Fixes)' },
    { tier: 'P2', heading: 'P2 — Ship This Sprint (Technical SEO, Performance & Secondary A11y)' },
    { tier: 'P3', heading: 'P3 — 30-Day A/B Experiment Backlog' }
  ];

  for (const grp of groups) {
    const items = changes.filter((c) => c.priority === grp.tier);
    lines.push(`### ${grp.heading} (${items.length})`);
    lines.push('');
    if (items.length === 0) {
      lines.push('- No issues ranked in this priority tier.');
      lines.push('');
      continue;
    }

    for (const item of items) {
      lines.push(`#### [${item.ticketId}] ${item.title}`);
      lines.push(
        `- **Pillar:** \`${item.pillar}\` | **Severity:** \`${item.severity.toUpperCase()}\` | **PXL Score:** **${item.pxlScore}/100** | **Effort:** ${item.effort}`
      );
      lines.push(`- **Affected URL:** ${item.sourceUrl}`);
      if (item.localRefs && item.localRefs.length > 0) {
        lines.push(
          `- **Local \`file:line\`:** ${item.localRefs.map((r) => `\`${r.filePath}:${r.lineNumber}\``).join(', ')}`
        );
      }
      lines.push(`- **Observed Evidence:** \`${item.evidenceSnippet}\``);
      lines.push(`- **Rival Benchmark:** ${item.rivalBenchmark}`);
      lines.push(`- **Recommended Fix:** ${item.recommendedFix}`);
      lines.push(`- **QA Verification Check:** ${item.qaCheck}`);
      lines.push('');
    }
  }

  // 5. Section-by-Section CRO Rewrite Briefs
  if (rewriteBriefs.length > 0) {
    lines.push('## 5. Section-by-Section `cro-content-writer` Rewrite Briefs');
    lines.push('');
    for (const brief of rewriteBriefs) {
      lines.push(`### ${brief.section} (\`${brief.priority}\`)`);
      lines.push(`- **Current Live Copy:** ${brief.currentLiveCopy}`);
      lines.push(`- **Exact Flaws:** ${brief.exactFlaws.join('; ')}`);
      lines.push(`- **Rival Claim:** ${brief.competitorClaim}`);
      lines.push(`- **Counter-Positioning Angle:** ${brief.counterPositioningAngle}`);
      lines.push(`- **\`cro-content-writer\` Prompt:** \`${brief.croContentWriterPrompt}\``);
      lines.push('');
    }
  }

  // 6. Auto-Generated Patch Inventory
  lines.push('## 6. Auto-Generated Ready-to-Deploy Patch Files');
  lines.push('');
  lines.push('| File | Purpose | Deployment Target |');
  lines.push('| --- | --- | --- |');
  lines.push('| `generated-fixes/llms.txt` | AI-Search / GEO site summary grounded in crawled pages | Domain root `/llms.txt` |');
  lines.push('| `generated-fixes/schema-patch.jsonld` | Valid JSON-LD `@graph` (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`) | `<head>` `<script type="application/ld+json">` |');
  lines.push('| `generated-fixes/meta-tags-patch.html` | Optimized Title (30–60c), Meta Desc (120–160c), Canonical, OG, Twitter, Viewport | Document `<head>` |');
  lines.push('| `generated-fixes/ab-test-roadmap.md` | 5 CXL PXL prioritized 30-day experiments with Control/Variant/Guardrail KPIs | Growth / Experimentation Sprint |');
  lines.push('| `generated-fixes/github-issues.json` | Sprint-ready engineering tickets with labels and `file:line` pointers | GitHub Issues / Project Tracker |');
  lines.push('');

  return lines.join('\n');
}
