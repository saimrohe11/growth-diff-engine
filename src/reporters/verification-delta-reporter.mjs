/**
 * Before/After Regression Verifier & Delta Proof Reporter.
 * Compares baseline patch-plan.json vs post-fix patch-plan.json (+ optional competitor X-Ray),
 * computes per-pillar deltas, resolved/remaining/regressed findings, and emits verification-delta.md.
 */

function signed(val) {
  const rounded = Number(Number(val).toFixed(1));
  return rounded > 0 ? `+${rounded}` : `${rounded}`;
}

/**
 * Compare baseline vs post-fix audit plans and return regression metrics + Markdown report.
 * @param {any} beforePlan
 * @param {any} afterPlan
 */
export function verifyBeforeAfterDelta(beforePlan, afterPlan) {
  const beforeScore = Number(beforePlan?.scorecard?.overallScore ?? 0);
  const afterScore = Number(afterPlan?.scorecard?.overallScore ?? 0);
  const overallDelta = afterScore - beforeScore;

  const beforeGrade = beforePlan?.scorecard?.overallGrade || 'F';
  const afterGrade = afterPlan?.scorecard?.overallGrade || 'F';

  // Pillar deltas (compare rawScore/rawMax if audit modes differ so weights remain apples-to-apples)
  const mixedModes = beforePlan?.mode !== afterPlan?.mode;
  const afterPillarsMap = new Map(
    (afterPlan?.scorecard?.pillarBreakdown || []).map((p) => [p.id, p])
  );
  const pillarDeltas = (beforePlan?.scorecard?.pillarBreakdown || []).map((bp) => {
    const ap = afterPillarsMap.get(bp.id);
    if (bp.status === 'standalone_redistributed' || ap?.status === 'standalone_redistributed') {
      return {
        id: bp.id,
        label: bp.label,
        beforeWeighted: Number(bp.rawScore ?? bp.weightedScore ?? 0),
        afterWeighted: Number(ap?.rawScore ?? ap?.weightedScore ?? 0),
        weightedMax: bp.rawMax || ap?.rawMax || 15,
        delta: 0,
        status: 'N/A'
      };
    }
    const useRaw = mixedModes && Number.isFinite(bp.rawScore) && Number.isFinite(ap?.rawScore);
    const bVal = Number(useRaw ? bp.rawScore : (bp.weightedScore ?? 0));
    const aVal = Number(useRaw ? ap.rawScore : (ap?.weightedScore ?? 0));
    const maxVal = Number(useRaw ? (ap?.rawMax ?? bp.rawMax) : (ap?.weightedMax ?? bp.weightedMax));
    const delta = Number((aVal - bVal).toFixed(1));
    return {
      id: bp.id,
      label: bp.label,
      beforeWeighted: bVal,
      afterWeighted: aVal,
      weightedMax: maxVal,
      delta,
      status: delta > 0 ? 'IMPROVED' : delta < 0 ? 'REGRESSED' : 'UNCHANGED'
    };
  });

  // Issue resolution diff
  const beforeIds = new Map((beforePlan?.changes || []).map((c) => [c.id, c]));
  const afterIds = new Map((afterPlan?.changes || []).map((c) => [c.id, c]));

  const fixedIssues = [];
  const remainingIssues = [];
  const regressions = [];

  for (const [id, chg] of beforeIds.entries()) {
    if (!afterIds.has(id)) fixedIssues.push(chg);
    else remainingIssues.push(afterIds.get(id));
  }
  for (const [id, chg] of afterIds.entries()) {
    if (!beforeIds.has(id)) regressions.push(chg);
  }

  const fixedP0P1Count = fixedIssues.filter((i) => i.priority === 'P0' || i.priority === 'P1').length;
  const regressedPillars = pillarDeltas.filter((p) => p.status === 'REGRESSED');
  const passedRegressionCheck = overallDelta >= 0 && regressions.length === 0 && regressedPillars.length === 0;

  // Competitive shift if available
  const beforeWinLose = beforePlan?.competitiveDiff?.summary || null;
  const afterWinLose = afterPlan?.competitiveDiff?.summary || null;

  const lines = [];
  lines.push(`# Verification Delta Proof Report (${afterPlan?.target?.domain || beforePlan?.target?.domain || 'Site'})`);
  lines.push('');
  lines.push(
    `> **Baseline:** ${beforeScore}/100 (Grade ${beforeGrade}) -> **Post-Fix:** ${afterScore}/100 (Grade ${afterGrade}) (**${signed(overallDelta)} pts**)`
  );
  lines.push(
    `> **Regression Gate:** ${passedRegressionCheck ? 'PASS (Zero regressions)' : 'FAIL (Score dropped or new issues introduced)'}`
  );
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('## 1. Score & Priority Delta Summary');
  lines.push('');
  lines.push(`- **Overall Growth Score:** ${beforeScore}/100 (${beforeGrade}) -> **${afterScore}/100 (${afterGrade})** (**${signed(overallDelta)} pts**)`);
  lines.push(`- **Resolved Issues:** ${fixedIssues.length} fixed (${fixedP0P1Count} P0/P1 blockers resolved)`);
  lines.push(`- **Remaining Issues:** ${remainingIssues.length}`);
  lines.push(`- **Newly Introduced Regressions:** ${regressions.length}`);
  lines.push('');

  lines.push('## 2. Six-Pillar Before vs. After Breakdown');
  lines.push('');
  lines.push('| Pillar | Before | After | Delta | Status |');
  lines.push('| --- | ---: | ---: | ---: | --- |');
  for (const p of pillarDeltas) {
    if (p.status === 'N/A') {
      lines.push(`| ${p.label} | N/A | N/A | 0 | Standalone |`);
    } else {
      lines.push(`| ${p.label} | ${p.beforeWeighted}/${p.weightedMax} | ${p.afterWeighted}/${p.weightedMax} | **${signed(p.delta)}** | ${p.status} |`);
    }
  }
  lines.push('');

  if (beforeWinLose && afterWinLose && afterPlan?.competitiveDiff?.mode === 'competitive_diff') {
    lines.push('## 3. Competitive Standing Shift (`Win / Tie / Lose`)');
    lines.push('');
    lines.push(
      `- **Before:** ${beforeWinLose.wins} WIN / ${beforeWinLose.ties} TIE / ${beforeWinLose.loses} LOSE`
    );
    lines.push(
      `- **After:** **${afterWinLose.wins} WIN / ${afterWinLose.ties} TIE / ${afterWinLose.loses} LOSE**`
    );
    lines.push('');
  }

  lines.push('## 4. Resolved Issues Proof List');
  lines.push('');
  if (fixedIssues.length === 0) {
    lines.push('- No baseline issues were resolved between these snapshots.');
  } else {
    for (const f of fixedIssues) {
      lines.push(`- **[FIXED · ${f.priority}] ${f.title}** (\`${f.id}\`)`);
    }
  }
  lines.push('');

  if (regressions.length > 0) {
    lines.push('## 5. Newly Detected Regressions');
    lines.push('');
    for (const r of regressions) {
      lines.push(`- **[REGRESSION · ${r.priority}] ${r.title}** — ${r.evidenceSnippet}`);
    }
    lines.push('');
  }

  if (remainingIssues.length > 0) {
    lines.push(`## ${regressions.length > 0 ? '6' : '5'}. Remaining Open Backlog (${remainingIssues.length})`);
    lines.push('');
    for (const rem of remainingIssues) {
      lines.push(`- **[${rem.priority}] ${rem.title}** (PXL ${rem.pxlScore}/100)`);
    }
    lines.push('');
  }

  return {
    beforeScore,
    afterScore,
    beforeGrade,
    afterGrade,
    overallDelta,
    passedRegressionCheck,
    pillarDeltas,
    fixedIssues,
    remainingIssues,
    regressions,
    markdown: lines.join('\n')
  };
}
