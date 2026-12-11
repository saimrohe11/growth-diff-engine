import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateRepository, REPO_ROOT } from '../scripts/validate-skill.mjs';
import { runCli } from '../bin/cli.mjs';

test('validateRepository passes all skill, schema, example, and adapter parity checks', () => {
  const res = validateRepository(REPO_ROOT);
  assert.equal(res.valid, true, `Validation errors:\n${res.errors.join('\n')}`);
});

test('cli install cleanly copies adapters into a temporary workspace', async () => {
  const tmpDest = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-install-'));
  try {
    const code = await runCli(['install', '--target', 'all', '--scope', 'project', '--dest', tmpDest]);
    assert.equal(code, 0);
    assert.ok(fs.existsSync(path.join(tmpDest, '.claude', 'skills', 'growth-diff-engine', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(tmpDest, '.agent', 'skills', 'growth-diff-engine', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(tmpDest, '.agent', 'workflows', 'growth-diff.md')));
    assert.ok(fs.existsSync(path.join(tmpDest, '.cursor', 'rules', 'growth-diff-engine.mdc')));
    assert.ok(fs.existsSync(path.join(tmpDest, '.codex', 'skills', 'growth-diff-engine', 'SKILL.md')));
  } finally {
    fs.rmSync(tmpDest, { recursive: true, force: true });
  }
});
