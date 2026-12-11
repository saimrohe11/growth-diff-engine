/**
 * Colorized Terminal Scorecard & Summary Printer.
 * Respects --no-color and NO_COLOR environment variable.
 */

function colors(noColor) {
  const disable = Boolean(noColor || process.env.NO_COLOR);
  if (disable) {
    return { reset: '', bold: '', dim: '', red: '', green: '', yellow: '', cyan: '' };
  }
  return {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    cyan: '\x1b[36m'
  };
}

export function printAuditOrDiffSummary(patchPlan, { noColor = false, outDir = '' } = {}) {
  const c = colors(noColor);
  const sc = patchPlan.scorecard;
  const sColor = sc.overallScore >= 80 ? c.green : sc.overallScore >= 60 ? c.yellow : c.red;

  console.log('');
  console.log(`${c.bold}GROWTH DIFF ENGINE // FINAL CHANGES SCORECARD${c.reset}`);
  console.log('='.repeat(72));
  console.log(`Target:  ${patchPlan.target.entryUrl} (${patchPlan.target.pagesSucceeded}/${patchPlan.target.pagesCrawled} pages)`);
  console.log(`Mode:    ${patchPlan.mode}${patchPlan.competitiveDiff.competitorDomains?.length ? ` vs. ${patchPlan.competitiveDiff.competitorDomains.join(', ')}` : ''}`);
  console.log(`Score:   ${sColor}${c.bold}${sc.overallScore}/100 (Grade ${sc.overallGrade})${c.reset}`);
  console.log(
    `Backlog: P0=${sc.priorityCounts.P0}  P1=${sc.priorityCounts.P1}  P2=${sc.priorityCounts.P2}  P3=${sc.priorityCounts.P3}`
  );
  console.log('-'.repeat(72));

  for (const p of sc.pillarBreakdown) {
    if (p.status === 'standalone_redistributed') {
      console.log(`  ${p.label.padEnd(38)} ${c.dim}[standalone redistributed]${c.reset}`);
    } else {
      console.log(`  ${p.label.padEnd(38)} ${String(p.weightedScore).padStart(4)} / ${p.weightedMax}`);
    }
  }

  if (patchPlan.roiModel) {
    const exp = patchPlan.roiModel.scenarios[1];
    console.log('-'.repeat(72));
    console.log(
      `Modeled Upside (${exp.tier}): +$${exp.monthlyRevenueDelta.toLocaleString('en-US')}/mo (+$${exp.annualRevenueDelta.toLocaleString('en-US')}/yr)`
    );
  }

  if (patchPlan.changes.length > 0) {
    console.log('-'.repeat(72));
    console.log(`${c.bold}Top Priority Actions:${c.reset}`);
    for (const chg of patchPlan.changes.slice(0, 6)) {
      const pCol = chg.priority === 'P0' ? c.red : chg.priority === 'P1' ? c.yellow : c.cyan;
      const loc = chg.localRefs?.[0] ? ` (${chg.localRefs[0].filePath}:${chg.localRefs[0].lineNumber})` : '';
      console.log(`  ${pCol}[${chg.priority}]${c.reset} ${chg.ticketId} (PXL ${chg.pxlScore}) ${chg.title}${c.dim}${loc}${c.reset}`);
    }
  }

  if (outDir) {
    console.log('-'.repeat(72));
    console.log(`Output written to: ${outDir}`);
  }
  console.log('');
}

export function printVerificationSummary(delta, { noColor = false, outPath = '' } = {}) {
  const c = colors(noColor);
  const sign = delta.overallDelta > 0 ? `+${delta.overallDelta}` : `${delta.overallDelta}`;
  const statusCol = delta.passedRegressionCheck ? c.green : c.red;

  console.log('');
  console.log(`${c.bold}GROWTH DIFF ENGINE // VERIFICATION DELTA PROOF${c.reset}`);
  console.log('='.repeat(72));
  console.log(`Score Shift: ${delta.beforeScore}/100 (${delta.beforeGrade}) -> ${delta.afterScore}/100 (${delta.afterGrade}) [${sign} pts]`);
  console.log(`Fixed:       ${delta.fixedIssues.length} | Remaining: ${delta.remainingIssues.length} | Regressions: ${delta.regressions.length}`);
  console.log(`Gate:        ${statusCol}${c.bold}${delta.passedRegressionCheck ? 'PASS' : 'FAIL'}${c.reset}`);
  if (outPath) console.log(`Report:      ${outPath}`);
  console.log('');
}
