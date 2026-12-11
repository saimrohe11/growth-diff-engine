#!/usr/bin/env node
/**
 * Syncs canonical skill directory (skills/growth-diff-engine/) -> .agent/skills/growth-diff-engine/
 * cleanly and deterministically so multi-agent adapters stay byte-for-byte identical.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * Recursively copy directory contents after clearing stale target files.
 * @param {string} srcDir
 * @param {string} destDir
 * @returns {string[]}
 */
export function syncDirectoryExact(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Canonical source directory does not exist: ${srcDir}`);
  }

  fs.rmSync(destDir, { recursive: true, force: true });
  fs.mkdirSync(destDir, { recursive: true });

  const copied = [];
  const walk = (currentSrc, relBase = '') => {
    const entries = fs.readdirSync(currentSrc, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const srcPath = path.join(currentSrc, entry.name);
      const relPath = relBase ? path.join(relBase, entry.name) : entry.name;
      const dstPath = path.join(destDir, relPath);
      if (entry.isDirectory()) {
        fs.mkdirSync(dstPath, { recursive: true });
        walk(srcPath, relPath);
      } else if (entry.isFile()) {
        fs.copyFileSync(srcPath, dstPath);
        copied.push(relPath.replace(/\\/g, '/'));
      }
    }
  };

  walk(srcDir);
  return copied;
}

/**
 * Sync canonical skills/growth-diff-engine/ to .agent/skills/growth-diff-engine/.
 * @param {string} [rootDir]
 */
export function syncAdapters(rootDir = REPO_ROOT) {
  const canonical = path.join(rootDir, 'skills', 'growth-diff-engine');
  const agentMirror = path.join(rootDir, '.agent', 'skills', 'growth-diff-engine');
  const files = syncDirectoryExact(canonical, agentMirror);
  return { canonical, agentMirror, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const res = syncAdapters();
  console.log(`Synced ${res.files.length} files: skills/growth-diff-engine/ -> .agent/skills/growth-diff-engine/`);
  for (const f of res.files) {
    console.log(`  - ${f}`);
  }
}
