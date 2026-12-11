#!/usr/bin/env node
/**
 * Unified Growth Diff Engine CLI.
 * Commands:
 *   audit <url>      Audit own live site (+ optional local repo) -> Final Changes Report & patches
 *   diff <url>       Fuse own-site audit + competitor-xray JSON + CRO standards -> Competitive Diff Report
 *   verify           Compare baseline vs post-fix audit JSON -> Verification Delta Proof Report
 *   issues <json>    Generate sprint-ready github-issues.json from a saved patch-plan.json
 *   install          Install skill, rules, and workflows for claude|antigravity|cursor|codex|all
 *   validate         Run repository integrity, frontmatter, schemas, examples & adapter parity checks
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { scanOwnSite } from '../src/scanner/live-site-scanner.mjs';
import { scanLocalRepo } from '../src/scanner/local-repo-scanner.mjs';
import { ingestXrayReports } from '../src/fusion/xray-ingestor.mjs';
import { computeCompetitiveDiff } from '../src/fusion/competitive-diff-engine.mjs';
import { synthesizeChangePlan, computeLetterGrade } from '../src/fusion/change-plan-synthesizer.mjs';
import { generateTechnicalPatches } from '../src/generators/technical-patch-generator.mjs';
import { generateCroRewriteBriefs } from '../src/generators/cro-rewrite-brief-generator.mjs';
import { generateAbTestRoadmap } from '../src/generators/ab-roadmap-generator.mjs';
import { generateGithubIssues } from '../src/generators/github-issues-generator.mjs';
import { renderMarkdownFinalReport } from '../src/reporters/markdown-final-report.mjs';
import { renderHtmlDashboardReport } from '../src/reporters/html-dashboard-report.mjs';
import { verifyBeforeAfterDelta } from '../src/reporters/verification-delta-reporter.mjs';
import {
  printAuditOrDiffSummary,
  printVerificationSummary
} from '../src/reporters/terminal-printer.mjs';
import { syncDirectoryExact } from '../scripts/sync-adapters.mjs';
import { validateRepository } from '../scripts/validate-skill.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`
Growth Diff Engine v1.0.0 — Own-Site Audit, Competitive Diff, Auto-Patch & Delta Verifier

Usage:
  growth-diff-engine <command> [options]

Commands:
  audit <url>            Run 6-pillar own-site audit (+ optional --local code repo index)
  diff <url> --xray ...  Fuse own-site audit + competitor-xray JSON(s) + CRO standards
  verify                 Compare --before <plan.json> vs --after <plan.json> for delta proof
  issues <plan.json>     Generate sprint-ready github-issues.json from saved patch-plan.json
  install                Install skill & adapters for claude|antigravity|cursor|codex|all
  validate               Validate skill frontmatter, line budgets, evals, examples & parity

Options:
  --local <dir>          Local frontend/web codebase directory for exact file:line mapping
  --xray <path...>       One or more competitor-xray JSON paths (xray-report.json / battlecard.json)
  --cro-writer-path <p>  Optional local path to saimrohe11/cro-content-writer for cross-lint
  --out <path>           Output directory (audit/diff) or file path (verify/issues)
  --max-pages <n>        Maximum own-site pages to crawl (default: 10)
  --delay <ms>           Delay between HTTP requests in ms (default: 0 loopback, 200 live)
  --timeout <ms>         HTTP request timeout in ms (default: 10000)
  --audience <type>      b2c | b2b | technical (default: b2b)
  --traffic <n>          Monthly site sessions for modeled revenue upside
  --cvr <n>              Baseline conversion rate % (e.g., 1.8)
  --aov <n>              Average order / annual contract value in USD (e.g., 95)
  --before <file>        Baseline patch-plan.json for verify
  --after <file>         Post-fix patch-plan.json for verify
  --fail-on-regression   Exit code 1 if score drops or new issues appear in verify
  --target <agent>       claude | antigravity | cursor | codex | all (default: all)
  --scope <scope>        project | global (default: project)
  --dest <dir>           Custom destination directory for install
  --json                 Print machine-readable JSON to stdout
  --no-color             Disable ANSI colors
`);
}

function parseFlags(argv) {
  const positionals = [];
  const flags = {
    local: null,
    xray: [],
    croWriterPath: null,
    out: null,
    maxPages: 10,
    delay: undefined,
    timeout: 10000,
    audience: 'b2b',
    traffic: null,
    cvr: null,
    aov: null,
    before: null,
    after: null,
    failOnRegression: false,
    target: 'all',
    scope: 'project',
    dest: null,
    json: false,
    noColor: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--local' && argv[i + 1]) flags.local = argv[++i];
    else if (tok === '--xray') {
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) {
        const val = argv[++i];
        for (const piece of val.split(',')) {
          if (piece.trim()) flags.xray.push(piece.trim());
        }
      }
    } else if (tok === '--cro-writer-path' && argv[i + 1]) flags.croWriterPath = argv[++i];
    else if (tok === '--out' && argv[i + 1]) flags.out = argv[++i];
    else if (tok === '--max-pages' && argv[i + 1]) flags.maxPages = Number.parseInt(argv[++i], 10);
    else if (tok === '--delay' && argv[i + 1]) flags.delay = Number.parseInt(argv[++i], 10);
    else if (tok === '--timeout' && argv[i + 1]) flags.timeout = Number.parseInt(argv[++i], 10);
    else if (tok === '--audience' && argv[i + 1]) flags.audience = argv[++i].toLowerCase();
    else if (tok === '--traffic' && argv[i + 1]) flags.traffic = Number.parseFloat(argv[++i]);
    else if (tok === '--cvr' && argv[i + 1]) flags.cvr = Number.parseFloat(argv[++i]);
    else if (tok === '--aov' && argv[i + 1]) flags.aov = Number.parseFloat(argv[++i]);
    else if (tok === '--before' && argv[i + 1]) flags.before = argv[++i];
    else if (tok === '--after' && argv[i + 1]) flags.after = argv[++i];
    else if (tok === '--target' && argv[i + 1]) flags.target = argv[++i].toLowerCase();
    else if (tok === '--scope' && argv[i + 1]) flags.scope = argv[++i].toLowerCase();
    else if (tok === '--dest' && argv[i + 1]) flags.dest = argv[++i];
    else if (tok === '--fail-on-regression') flags.failOnRegression = true;
    else if (tok === '--json') flags.json = true;
    else if (tok === '--no-color') flags.noColor = true;
    else if (!tok.startsWith('--')) positionals.push(tok);
  }

  return { positionals, flags };
}

async function executeAuditOrDiff(mode, positionals, flags) {
  const targetUrl = positionals[0];
  if (!targetUrl) {
    console.error(`Error: \`${mode}\` requires a target URL. Example: growth-diff-engine ${mode} https://yoursite.com`);
    return 1;
  }

  if (mode === 'diff' && flags.xray.length === 0) {
    console.error('Error: `diff` requires at least one --xray <xray-report.json> path.');
    return 1;
  }

  const outDir = path.resolve(flags.out || './growth-output');
  const fixesDir = path.join(outDir, 'generated-fixes');
  fs.mkdirSync(fixesDir, { recursive: true });

  const siteScan = await scanOwnSite(targetUrl, {
    maxPages: flags.maxPages,
    delayMs: flags.delay,
    timeoutMs: flags.timeout,
    onProgress: (ev) => {
      if (!flags.json && ev.phase === 'crawl') {
        process.stderr.write(`  [${ev.index}/${ev.maxPages}] (${ev.bucket}) ${ev.url}\n`);
      }
    }
  });

  const localRepoIndex = flags.local ? scanLocalRepo(flags.local) : null;
  const competitors = flags.xray.length > 0 ? ingestXrayReports(flags.xray) : [];

  const patchPlan = await synthesizeChangePlan({
    siteScan,
    localRepoIndex,
    competitors,
    audience: flags.audience,
    croWriterPath: flags.croWriterPath,
    traffic: flags.traffic,
    cvr: flags.cvr,
    aov: flags.aov
  });

  const technicalPatches = generateTechnicalPatches(patchPlan, siteScan);
  const rewriteBriefs = generateCroRewriteBriefs(patchPlan);
  const abRoadmap = generateAbTestRoadmap(patchPlan);
  const githubIssues = generateGithubIssues(patchPlan);

  const markdownReport = renderMarkdownFinalReport(patchPlan, {
    technicalPatches,
    rewriteBriefs,
    abRoadmap,
    githubIssues
  });
  const htmlDashboard = renderHtmlDashboardReport(patchPlan, {
    technicalPatches,
    rewriteBriefs,
    abRoadmap
  });

  fs.writeFileSync(path.join(outDir, 'patch-plan.json'), JSON.stringify(patchPlan, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'final-changes-report.md'), markdownReport, 'utf8');
  fs.writeFileSync(path.join(outDir, 'final-changes-report.html'), htmlDashboard, 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'llms.txt'), technicalPatches.llmsTxt, 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'schema-patch.jsonld'), technicalPatches.schemaJsonLd, 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'meta-tags-patch.html'), technicalPatches.metaTagsHtml, 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'ab-test-roadmap.md'), abRoadmap.markdown, 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'github-issues.json'), JSON.stringify(githubIssues, null, 2), 'utf8');
  fs.writeFileSync(path.join(fixesDir, 'cro-rewrite-briefs.json'), JSON.stringify(rewriteBriefs, null, 2), 'utf8');

  if (flags.json) {
    console.log(JSON.stringify({ patchPlan, githubIssuesCount: githubIssues.length, outDir }, null, 2));
  } else {
    printAuditOrDiffSummary(patchPlan, { noColor: flags.noColor, outDir });
  }
  return 0;
}

function handleVerify(flags) {
  if (!flags.before || !flags.after) {
    console.error('Error: `verify` requires --before <baseline-plan.json> and --after <post-fix-plan.json>.');
    return 1;
  }

  const beforePath = path.resolve(flags.before);
  const afterPath = path.resolve(flags.after);
  if (!fs.existsSync(beforePath) || !fs.existsSync(afterPath)) {
    console.error('Error: Baseline or post-fix JSON file not found.');
    return 1;
  }

  const beforePlan = JSON.parse(fs.readFileSync(beforePath, 'utf8'));
  let afterPlan = JSON.parse(fs.readFileSync(afterPath, 'utf8'));

  // If --xray is supplied during verify and afterPlan ran in standalone mode, enrich afterPlan competitively
  if (flags.xray.length > 0 && afterPlan.mode !== 'competitive_diff' && afterPlan.audits) {
    const competitors = ingestXrayReports(flags.xray);
    const enrichedDiff = computeCompetitiveDiff({
      siteScan: { meta: afterPlan.target },
      conversionAudit: afterPlan.audits.conversion,
      copyAudit: afterPlan.audits.copy,
      seoGeoAudit: afterPlan.audits.seoGeo,
      perfAudit: afterPlan.audits.perfMobile,
      a11yTrackingAudit: afterPlan.audits.a11yTracking,
      competitors
    });
    const convS = afterPlan.audits.conversion.score;
    const copyS = afterPlan.audits.copy.score;
    const seoS = afterPlan.audits.seoGeo.score;
    const perfS = afterPlan.audits.perfMobile.score;
    const a11yS = afterPlan.audits.a11yTracking.score;
    const compS = enrichedDiff.score;
    const newTotal = Math.min(100, Math.max(0, Math.round(convS + copyS + seoS + perfS + a11yS + compS)));

    afterPlan = {
      ...afterPlan,
      mode: 'competitive_diff',
      competitiveDiff: enrichedDiff,
      scorecard: {
        ...afterPlan.scorecard,
        overallScore: newTotal,
        overallGrade: computeLetterGrade(newTotal),
        pillarBreakdown: [
          { id: 'conversion', label: 'Conversion Funnel & Friction', rawScore: convS, rawMax: 25, weightedScore: convS, weightedMax: 25 },
          { id: 'copy', label: 'Copy Quality & Anti-Slop', rawScore: copyS, rawMax: 25, weightedScore: copyS, weightedMax: 25 },
          { id: 'seo_geo', label: 'Technical SEO & GEO (AI Search)', rawScore: seoS, rawMax: 15, weightedScore: seoS, weightedMax: 15 },
          { id: 'perf_mobile', label: 'Performance, Mobile & Security', rawScore: perfS, rawMax: 10, weightedScore: perfS, weightedMax: 10 },
          { id: 'a11y_tracking', label: 'Accessibility (WCAG 2.1 AA) & Attribution', rawScore: a11yS, rawMax: 10, weightedScore: a11yS, weightedMax: 10 },
          { id: 'competitive', label: 'Competitive Positioning Delta', rawScore: compS, rawMax: 15, weightedScore: compS, weightedMax: 15, status: 'active' }
        ]
      }
    };
  }

  const delta = verifyBeforeAfterDelta(beforePlan, afterPlan);

  const outPath = path.resolve(flags.out || './verification-delta.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, delta.markdown, 'utf8');

  if (flags.json) {
    console.log(JSON.stringify({ ...delta, outPath }, null, 2));
  } else {
    printVerificationSummary(delta, { noColor: flags.noColor, outPath });
  }

  if (flags.failOnRegression && !delta.passedRegressionCheck) {
    return 1;
  }
  return 0;
}

function handleIssues(positionals, flags) {
  const inputPath = positionals[0];
  if (!inputPath) {
    console.error('Error: `issues` requires a saved patch-plan.json path.');
    return 1;
  }
  const absIn = path.resolve(inputPath);
  if (!fs.existsSync(absIn)) {
    console.error(`Error: File not found: ${absIn}`);
    return 1;
  }
  const patchPlan = JSON.parse(fs.readFileSync(absIn, 'utf8'));
  const issues = generateGithubIssues(patchPlan);
  const outPath = path.resolve(flags.out || './generated-fixes/github-issues.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(issues, null, 2), 'utf8');

  if (flags.json) {
    console.log(JSON.stringify(issues, null, 2));
  } else {
    console.log(`Generated ${issues.length} sprint-ready GitHub issue tickets at: ${outPath}`);
  }
  return 0;
}

function handleInstall(flags) {
  const validTargets = new Set(['claude', 'antigravity', 'cursor', 'codex', 'all']);
  if (!validTargets.has(flags.target)) {
    console.error(`Invalid --target "${flags.target}". Choose claude, antigravity, cursor, codex, or all.`);
    return 1;
  }
  if (!['project', 'global'].includes(flags.scope)) {
    console.error(`Invalid --scope "${flags.scope}". Choose project or global.`);
    return 1;
  }

  const baseDir = flags.dest
    ? path.resolve(flags.dest)
    : flags.scope === 'global'
      ? os.homedir()
      : process.cwd();

  const srcSkill = path.join(REPO_ROOT, 'skills', 'growth-diff-engine');
  const installed = [];
  const want = (t) => flags.target === 'all' || flags.target === t;

  if (want('claude')) {
    const dest = path.join(baseDir, '.claude', 'skills', 'growth-diff-engine');
    const files = syncDirectoryExact(srcSkill, dest);
    installed.push(`${dest} (${files.length} files)`);
  }

  if (want('antigravity')) {
    const agyBase =
      flags.scope === 'global' && !flags.dest
        ? path.join(baseDir, '.gemini', 'antigravity')
        : path.join(baseDir, '.agent');
    const files = syncDirectoryExact(srcSkill, path.join(agyBase, 'skills', 'growth-diff-engine'));
    installed.push(`${path.join(agyBase, 'skills', 'growth-diff-engine')} (${files.length} files)`);

    const rulesDest = path.join(agyBase, 'rules');
    const wfDest = path.join(agyBase, 'workflows');
    fs.mkdirSync(rulesDest, { recursive: true });
    fs.mkdirSync(wfDest, { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.agent', 'rules', 'growth-change-governance.md'),
      path.join(rulesDest, 'growth-change-governance.md')
    );
    for (const wf of ['growth-audit.md', 'growth-diff.md', 'growth-patch.md', 'growth-verify.md']) {
      fs.copyFileSync(path.join(REPO_ROOT, '.agent', 'workflows', wf), path.join(wfDest, wf));
    }
    installed.push(`${agyBase}/rules & workflows`);
  }

  if (want('cursor')) {
    const cursorRulesDest = path.join(baseDir, '.cursor', 'rules');
    fs.mkdirSync(cursorRulesDest, { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.cursor', 'rules', 'growth-diff-engine.mdc'),
      path.join(cursorRulesDest, 'growth-diff-engine.mdc')
    );
    installed.push(path.join(cursorRulesDest, 'growth-diff-engine.mdc'));
  }

  if (want('codex')) {
    const codexDest = path.join(baseDir, '.codex', 'skills', 'growth-diff-engine');
    const files = syncDirectoryExact(srcSkill, codexDest);
    installed.push(`${codexDest} (${files.length} files)`);
  }

  console.log(`\nInstalled Growth Diff Engine (${flags.scope} scope, target=${flags.target}):`);
  for (const item of installed) console.log(`  - ${item}`);
  console.log('');
  return 0;
}

export async function runCli(argv = process.argv.slice(2)) {
  const command = argv[0];
  if (!command || command === '--help' || command === '-h') {
    printHelp();
    return 0;
  }
  if (command === '--version' || command === '-v') {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    console.log(pkg.version);
    return 0;
  }

  const rest = argv.slice(1);
  if (command === 'validate') {
    const res = validateRepository(REPO_ROOT);
    for (const chk of res.checks) {
      console.log(`${chk.ok ? '[PASS]' : '[FAIL]'} ${chk.msg}`);
    }
    return res.valid ? 0 : 1;
  }

  const { positionals, flags } = parseFlags(rest);
  if (command === 'audit') return executeAuditOrDiff('audit', positionals, flags);
  if (command === 'diff') return executeAuditOrDiff('diff', positionals, flags);
  if (command === 'verify') return handleVerify(flags);
  if (command === 'issues') return handleIssues(positionals, flags);
  if (command === 'install') return handleInstall(flags);

  console.error(`Unknown command: ${command}`);
  printHelp();
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  runCli()
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`Fatal error: ${err.message}`);
      process.exit(1);
    });
}
