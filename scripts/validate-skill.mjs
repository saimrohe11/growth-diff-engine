#!/usr/bin/env node
/**
 * Repository Integrity, Schema, Line Budget, Example Artifact & Adapter Parity Validator.
 * Verifies:
 *  - YAML frontmatter & <380 line budget on skills/growth-diff-engine/SKILL.md
 *  - All 7 reference playbooks + 3 templates present & non-empty
 *  - All internal Markdown links resolve cleanly
 *  - Valid JSON manifests & evals (rubric sum = 100 across 8 dimensions, 8 benchmark cases)
 *  - Valid example artifacts & zero localhost leakage in examples/
 *  - Zero unfinished placeholder markers across source/skill/test files
 *  - Byte-for-byte parity between skills/growth-diff-engine/ and .agent/skills/growth-diff-engine/
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

const EXPECTED_REFERENCES = [
  '01-six-pillar-site-audit.md',
  '02-competitive-gap-synthesis.md',
  '03-cro-rewrite-orchestration.md',
  '04-pxl-priority-and-roi-math.md',
  '05-technical-seo-geo-patching.md',
  '06-tracking-and-a11y-fixes.md',
  '07-safe-patching-and-verify.md'
];

const EXPECTED_TEMPLATES = [
  'final-changes-report.md',
  'change-ticket.md',
  'verification-delta-report.md'
];

const PLACEHOLDER_REGEX = new RegExp('\\b(?:' + 'TO' + 'DO|' + 'TB' + 'D|FIX' + 'ME)\\b');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function listFilesRecursive(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? path.join(relBase, entry.name) : entry.name;
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(abs, rel));
    } else if (entry.isFile()) {
      results.push(rel.replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

function parseFrontmatter(mdContent) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(mdContent);
  if (!match) return null;
  const block = match[1];
  const keys = {};
  for (const line of block.split(/\r?\n/)) {
    const m = /^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (m) keys[m[1]] = m[2].trim();
  }
  return { raw: block, keys };
}

function extractRelativeLinks(mdContent) {
  const links = [];
  const re = /\[[^\]]+\]\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(mdContent)) !== null) {
    const target = m[1].trim().split('#')[0];
    if (!target) continue;
    if (/^(https?:|mailto:|file:|#)/i.test(target)) continue;
    links.push(target);
  }
  return links;
}

/**
 * Validate complete repository integrity.
 * @param {string} [rootDir]
 */
export function validateRepository(rootDir = REPO_ROOT) {
  const errors = [];
  const checks = [];

  const pass = (msg) => checks.push({ ok: true, msg });
  const fail = (msg) => {
    checks.push({ ok: false, msg });
    errors.push(msg);
  };

  // 1. Canonical SKILL.md frontmatter + line budget (< 380 lines)
  const skillPath = path.join(rootDir, 'skills', 'growth-diff-engine', 'SKILL.md');
  if (!fs.existsSync(skillPath)) {
    fail('Missing canonical skills/growth-diff-engine/SKILL.md');
  } else {
    const skillText = fs.readFileSync(skillPath, 'utf8');
    const lineCount = skillText.split(/\r?\n/).length;
    if (lineCount >= 380) {
      fail(`SKILL.md exceeds 380-line progressive disclosure budget (${lineCount} lines)`);
    } else {
      pass(`SKILL.md line budget valid (${lineCount}/380 lines)`);
    }

    const fm = parseFrontmatter(skillText);
    if (!fm || fm.keys.name !== 'growth-diff-engine' || !fm.keys.description || !fm.keys.license) {
      fail('SKILL.md YAML frontmatter missing required fields (name: growth-diff-engine, description, license)');
    } else {
      pass('SKILL.md YAML frontmatter valid');
    }

    for (const relLink of extractRelativeLinks(skillText)) {
      const resolved = path.resolve(path.dirname(skillPath), relLink);
      if (!fs.existsSync(resolved)) {
        fail(`Broken relative link in SKILL.md: ${relLink}`);
      }
    }
  }

  // 2. References & Templates presence + internal links
  const refDir = path.join(rootDir, 'skills', 'growth-diff-engine', 'references');
  for (const refFile of EXPECTED_REFERENCES) {
    const p = path.join(refDir, refFile);
    if (!fs.existsSync(p) || fs.statSync(p).size < 200) {
      fail(`Missing or empty reference playbook: ${refFile}`);
    } else {
      const text = fs.readFileSync(p, 'utf8');
      for (const relLink of extractRelativeLinks(text)) {
        const resolved = path.resolve(path.dirname(p), relLink);
        if (!fs.existsSync(resolved)) {
          fail(`Broken relative link in ${refFile}: ${relLink}`);
        }
      }
    }
  }
  if (!errors.some((e) => e.includes('reference playbook'))) {
    pass(`All ${EXPECTED_REFERENCES.length} reference playbooks verified`);
  }

  const tplDir = path.join(rootDir, 'skills', 'growth-diff-engine', 'templates');
  for (const tplFile of EXPECTED_TEMPLATES) {
    const p = path.join(tplDir, tplFile);
    if (!fs.existsSync(p) || fs.statSync(p).size < 100) {
      fail(`Missing or empty template: ${tplFile}`);
    }
  }
  if (!errors.some((e) => e.includes('template'))) {
    pass(`All ${EXPECTED_TEMPLATES.length} templates verified`);
  }

  // 3. JSON manifests & Evals
  const jsonFiles = [
    'package.json',
    '.claude-plugin/plugin.json',
    '.claude-plugin/marketplace.json',
    'evals/rubric.json',
    'evals/benchmark-cases.json'
  ];

  for (const jf of jsonFiles) {
    const abs = path.join(rootDir, jf);
    if (!fs.existsSync(abs)) {
      fail(`Missing required JSON file: ${jf}`);
      continue;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
      if (jf === 'evals/rubric.json') {
        const dims = parsed.dimensions || [];
        const sum = dims.reduce((acc, d) => acc + (d.maxPoints || 0), 0);
        if (dims.length !== 8 || sum !== 100) {
          fail(`evals/rubric.json must have 8 dimensions summing to 100 (got ${dims.length} dims, sum ${sum})`);
        }
      }
      if (jf === 'evals/benchmark-cases.json') {
        if (!Array.isArray(parsed.cases) || parsed.cases.length < 8) {
          fail('evals/benchmark-cases.json must contain at least 8 scenarios');
        }
      }
    } catch (err) {
      fail(`Invalid JSON in ${jf}: ${err.message}`);
    }
  }
  if (!errors.some((e) => e.includes('JSON') || e.includes('evals/'))) {
    pass('All manifests and evaluation schemas valid');
  }

  // 4. Example Artifacts & Zero localhost leakage
  const exampleFiles = [
    'examples/sample-final-changes-report.md',
    'examples/sample-final-changes-report.html',
    'examples/sample-verification-delta.md',
    'examples/generated-fixes/llms.txt',
    'examples/generated-fixes/schema-patch.jsonld',
    'examples/generated-fixes/meta-tags-patch.html',
    'examples/generated-fixes/github-issues.json',
    'examples/generated-fixes/ab-test-roadmap.md'
  ];
  let examplesOk = true;
  for (const ef of exampleFiles) {
    const abs = path.join(rootDir, ef);
    if (!fs.existsSync(abs) || fs.statSync(abs).size < 40) {
      fail(`Missing or empty example artifact: ${ef}`);
      examplesOk = false;
      continue;
    }
    const content = fs.readFileSync(abs, 'utf8');
    if (/localhost|127\.0\.0\.1/i.test(content)) {
      fail(`Example artifact ${ef} contains leaked localhost/127.0.0.1 URL`);
      examplesOk = false;
    }
    if (ef.endsWith('.jsonld') || ef.endsWith('.json')) {
      try {
        JSON.parse(content);
      } catch (err) {
        fail(`Invalid JSON in example artifact ${ef}: ${err.message}`);
        examplesOk = false;
      }
    }
  }
  if (examplesOk) {
    pass(`All ${exampleFiles.length} generated example artifacts valid and sanitized`);
  }

  // 5. Adapter parity: skills/growth-diff-engine/ vs .agent/skills/growth-diff-engine/
  const canonRoot = path.join(rootDir, 'skills', 'growth-diff-engine');
  const mirrorRoot = path.join(rootDir, '.agent', 'skills', 'growth-diff-engine');
  const canonFiles = listFilesRecursive(canonRoot);
  const mirrorFiles = listFilesRecursive(mirrorRoot);

  if (JSON.stringify(canonFiles) !== JSON.stringify(mirrorFiles)) {
    fail(
      'Adapter parity mismatch between skills/growth-diff-engine/ and .agent/skills/growth-diff-engine/ — run `node scripts/sync-adapters.mjs`'
    );
  } else {
    let parityOk = true;
    for (const rel of canonFiles) {
      const h1 = sha256File(path.join(canonRoot, rel));
      const h2 = sha256File(path.join(mirrorRoot, rel));
      if (h1 !== h2) {
        fail(`File hash mismatch in .agent/skills/growth-diff-engine/${rel} — run sync-adapters.mjs`);
        parityOk = false;
      }
    }
    if (parityOk && canonFiles.length > 0) {
      pass(`Adapter parity verified (${canonFiles.length} identical files)`);
    }
  }

  // 6. Placeholder scan across src, bin, scripts, skills, tests
  const codeDirs = ['src', 'bin', 'scripts', 'skills', 'tests'];
  let placeholderHits = 0;
  for (const dir of codeDirs) {
    const absDir = path.join(rootDir, dir);
    for (const rel of listFilesRecursive(absDir)) {
      const fileAbs = path.join(absDir, rel);
      const text = fs.readFileSync(fileAbs, 'utf8');
      if (PLACEHOLDER_REGEX.test(text)) {
        fail(`Unfinished placeholder marker found in ${dir}/${rel}`);
        placeholderHits += 1;
      }
    }
  }
  if (placeholderHits === 0) {
    pass('Zero unfinished placeholder markers across source/skill/test files');
  }

  // 7. Required adapters & docs
  const requiredFiles = [
    '.agent/rules/growth-change-governance.md',
    '.agent/workflows/growth-audit.md',
    '.agent/workflows/growth-diff.md',
    '.agent/workflows/growth-patch.md',
    '.agent/workflows/growth-verify.md',
    '.cursor/rules/growth-diff-engine.mdc',
    '.github/workflows/ci.yml',
    'assets/banner.svg',
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md',
    'README.md',
    'ARCHITECTURE.md',
    'CONTRIBUTING.md',
    'CHANGELOG.md',
    'LICENSE',
    'install.sh'
  ];
  let allDocsPresent = true;
  for (const rf of requiredFiles) {
    if (!fs.existsSync(path.join(rootDir, rf))) {
      fail(`Missing required repository file: ${rf}`);
      allDocsPresent = false;
    }
  }
  if (allDocsPresent) {
    pass(`All ${requiredFiles.length} required multi-agent adapters & project docs present`);
  }

  return {
    valid: errors.length === 0,
    checks,
    errors
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const res = validateRepository(REPO_ROOT);
  for (const chk of res.checks) {
    console.log(`${chk.ok ? '[PASS]' : '[FAIL]'} ${chk.msg}`);
  }
  if (!res.valid) {
    console.error(`\nValidation failed with ${res.errors.length} error(s).`);
    process.exit(1);
  }
  console.log('\nValidation passed cleanly (100% pass).');
}
