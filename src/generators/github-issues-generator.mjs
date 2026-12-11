/**
 * Sprint-Ready GitHub Issues Generator.
 * Produces structured github-issues.json ready for `gh issue create` or sprint board import,
 * complete with priority labels, PXL score, local file:line references, evidence quotes, and QA criteria.
 */

const PILLAR_LABEL_MAP = {
  conversion: 'cro',
  copy: 'copywriting',
  seo_geo: 'seo-geo',
  perf_mobile: 'performance',
  a11y_tracking: 'a11y-tracking',
  competitive: 'competitive-diff'
};

/**
 * Generate sprint-ready GitHub issue objects from master patch plan.
 * @param {any} patchPlan
 */
export function generateGithubIssues(patchPlan) {
  const changes = patchPlan.changes || [];

  return changes.map((chg) => {
    const labels = [
      `priority:${chg.priority}`,
      PILLAR_LABEL_MAP[chg.pillar] || 'growth',
      'growth-diff-engine'
    ];
    if (chg.severity === 'critical') labels.push('revenue-blocker');

    const localFiles = (chg.localRefs || []).map((r) => `${r.filePath}:${r.lineNumber}`);
    const bodyLines = [
      `### Problem Summary (${chg.ticketId} · ${chg.bucketLabel} · PXL ${chg.pxlScore}/100)`,
      '',
      `**Severity:** \`${chg.severity.toUpperCase()}\` | **Pillar:** \`${chg.pillar}\``,
      '',
      '### Observed Evidence',
      `- **Affected URL:** ${chg.sourceUrl || patchPlan.target?.entryUrl}`,
      `- **Evidence Quote:** ${chg.evidenceSnippet}`,
      `- **Competitor Benchmark:** ${chg.rivalBenchmark}`,
      ''
    ];

    if (localFiles.length > 0) {
      bodyLines.push('### Local Code Target (`file:line`)');
      for (const ref of chg.localRefs) {
        bodyLines.push(`- \`${ref.filePath}:${ref.lineNumber}\` — \`${ref.textSnippet}\``);
      }
      bodyLines.push('');
    }

    bodyLines.push('### Recommended Fix');
    bodyLines.push(chg.recommendedFix);
    bodyLines.push('');
    bodyLines.push('### QA Acceptance Criteria');
    bodyLines.push(`- [ ] ${chg.qaCheck}`);
    bodyLines.push('- [ ] Re-run `node bin/cli.mjs verify --before baseline.json --after post-fix.json` with zero regressions.');

    return {
      ticketId: chg.ticketId,
      title: `[${chg.priority}] ${chg.title}`,
      priority: chg.priority,
      pxlScore: chg.pxlScore,
      severity: chg.severity,
      pillar: chg.pillar,
      labels: [...new Set(labels)],
      affectedUrl: chg.sourceUrl || patchPlan.target?.entryUrl,
      localFiles,
      body: bodyLines.join('\n')
    };
  });
}
