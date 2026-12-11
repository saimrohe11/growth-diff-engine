## Summary
Describe the analyzer, generator, reporter, or skill improvement in this PR.

## Verification Checklist
- [ ] Zero external runtime dependencies added (`package.json` runtime `dependencies` remains empty)
- [ ] `node scripts/sync-adapters.mjs` executed cleanly
- [ ] `node scripts/validate-skill.mjs` passes with 0 errors
- [ ] `node --test tests/*.test.mjs` passes offline in < 5 seconds
