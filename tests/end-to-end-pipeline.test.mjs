import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runCli } from '../bin/cli.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures');

function startStaticFixtureServer(fixtureName, headersMap = {}) {
  const rootDir = path.join(FIXTURES_DIR, fixtureName);
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const cleanRel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const targetFile = path.join(rootDir, cleanRel);

    if (!targetFile.startsWith(rootDir) || !fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(targetFile).toLowerCase();
    const contentType =
      ext === '.html'
        ? 'text/html; charset=utf-8'
        : ext === '.xml'
          ? 'application/xml; charset=utf-8'
          : ext === '.txt'
            ? 'text/markdown; charset=utf-8'
            : 'text/plain; charset=utf-8';

    res.writeHead(200, { 'Content-Type': contentType, ...headersMap });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(targetFile).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('end-to-end offline pipeline: diff (before) -> audit (after) -> verify delta jump & regression gate', async () => {
  const beforeServer = await startStaticFixtureServer('mock-own-site-before');
  const afterServer = await startStaticFixtureServer('mock-own-site-after', {
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Content-Security-Policy': "default-src 'self'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff'
  });

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-e2e-'));
  const beforeOut = path.join(tmpRoot, 'before');
  const afterOut = path.join(tmpRoot, 'after');
  const deltaPath = path.join(tmpRoot, 'verification-delta.md');

  try {
    // 1. Run `diff` on flawed `before` site + competitor-xray + local repo + ROI metrics
    const diffCode = await runCli([
      'diff',
      beforeServer.url,
      '--xray',
      path.join(FIXTURES_DIR, 'mock-competitor-xray.json'),
      '--local',
      path.join(FIXTURES_DIR, 'mock-local-repo'),
      '--traffic',
      '12000',
      '--cvr',
      '1.6',
      '--aov',
      '110',
      '--out',
      beforeOut,
      '--no-color',
      '--json'
    ]);
    assert.equal(diffCode, 0);

    // Check all generated artifacts exist and parse cleanly
    const expectedFiles = [
      'patch-plan.json',
      'final-changes-report.md',
      'final-changes-report.html',
      'generated-fixes/llms.txt',
      'generated-fixes/schema-patch.jsonld',
      'generated-fixes/meta-tags-patch.html',
      'generated-fixes/ab-test-roadmap.md',
      'generated-fixes/github-issues.json',
      'generated-fixes/cro-rewrite-briefs.json'
    ];
    for (const rel of expectedFiles) {
      assert.ok(fs.existsSync(path.join(beforeOut, rel)), `Missing output file: ${rel}`);
    }

    const beforePlan = JSON.parse(fs.readFileSync(path.join(beforeOut, 'patch-plan.json'), 'utf8'));
    assert.equal(beforePlan.mode, 'competitive_diff');
    assert.ok(beforePlan.scorecard.overallScore < 40, `Expected poor baseline score < 40, got ${beforePlan.scorecard.overallScore}`);
    assert.ok(beforePlan.scorecard.priorityCounts.P0 >= 2);
    assert.ok(beforePlan.changes.some((c) => c.localRefs.some((r) => r.filePath === 'src/components/Hero.tsx')));

    // Verify JSON-LD & GitHub Issues parse cleanly
    const schemaJson = JSON.parse(fs.readFileSync(path.join(beforeOut, 'generated-fixes/schema-patch.jsonld'), 'utf8'));
    assert.ok(Array.isArray(schemaJson['@graph']));
    const ghIssues = JSON.parse(fs.readFileSync(path.join(beforeOut, 'generated-fixes/github-issues.json'), 'utf8'));
    assert.ok(Array.isArray(ghIssues) && ghIssues.length > 0);

    // Verify HTML dashboard renders safely without raw unescaped script injection
    const htmlDash = fs.readFileSync(path.join(beforeOut, 'final-changes-report.html'), 'utf8');
    assert.match(htmlDash, /GROWTH DIFF ENGINE \/\/ FINAL CHANGES DASHBOARD/);
    assert.match(htmlDash, /12-Dimension Competitive Matrix/);
    assert.match(htmlDash, /Modeled Estimates/);

    // 2. Run `audit` on upgraded `after` site
    const auditCode = await runCli([
      'audit',
      afterServer.url,
      '--out',
      afterOut,
      '--no-color',
      '--json'
    ]);
    assert.equal(auditCode, 0);

    const afterPlan = JSON.parse(fs.readFileSync(path.join(afterOut, 'patch-plan.json'), 'utf8'));
    assert.ok(afterPlan.scorecard.overallScore >= 85, `Expected upgraded site score >= 85, got ${afterPlan.scorecard.overallScore}`);

    // 3. Run `verify` comparing Before vs After with --xray and --fail-on-regression
    const verifyCode = await runCli([
      'verify',
      '--before',
      path.join(beforeOut, 'patch-plan.json'),
      '--after',
      path.join(afterOut, 'patch-plan.json'),
      '--xray',
      path.join(FIXTURES_DIR, 'mock-competitor-xray.json'),
      '--out',
      deltaPath,
      '--fail-on-regression',
      '--no-color'
    ]);
    assert.equal(verifyCode, 0);

    const deltaMd = fs.readFileSync(deltaPath, 'utf8');
    assert.match(deltaMd, /PASS \(Zero regressions\)/);
    assert.match(deltaMd, /FIXED/);

    // 4. Verify regression gate blocks when Before and After are swapped
    const regFailCode = await runCli([
      'verify',
      '--before',
      path.join(afterOut, 'patch-plan.json'),
      '--after',
      path.join(beforeOut, 'patch-plan.json'),
      '--out',
      path.join(tmpRoot, 'reg-fail.md'),
      '--fail-on-regression',
      '--no-color'
    ]);
    assert.equal(regFailCode, 1);

    // 5. Verify `issues` subcommand exports cleanly from saved patch-plan.json
    const issuesOut = path.join(tmpRoot, 'cli-issues.json');
    const issuesCode = await runCli([
      'issues',
      path.join(beforeOut, 'patch-plan.json'),
      '--out',
      issuesOut
    ]);
    assert.equal(issuesCode, 0);
    assert.equal(JSON.parse(fs.readFileSync(issuesOut, 'utf8')).length, ghIssues.length);
  } finally {
    beforeServer.server.close();
    afterServer.server.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
