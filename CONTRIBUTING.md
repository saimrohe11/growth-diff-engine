# Contributing to `growth-diff-engine`

Contributions to diagnostic auditors, MarTech signatures, patch generators, and evaluation benchmarks are welcome.

## Ground Rules

1. **Zero External Runtime Dependencies:** `src/`, `bin/`, `scripts/`, and `tests/` must exclusively use built-in Node.js v18+ ESM modules.
2. **Cross-Platform Safety:** Always use `node:path` (`path.join`, `path.resolve`), normalize line endings cleanly, and use `pathToFileURL` for dynamic imports so Windows PowerShell, macOS, and Linux CI behave identically.
3. **Deterministic Offline Tests:** All tests under `tests/` must run cleanly offline against local `node:http` servers and fixtures without external network access.
4. **Canonical Skill Sync:** Whenever you modify `skills/growth-diff-engine/`, run `node scripts/sync-adapters.mjs`.

## Pull Request Verification Sequence

Run these commands locally before pushing:

```bash
node scripts/sync-adapters.mjs
node scripts/validate-skill.mjs
node --test tests/*.test.mjs
```
