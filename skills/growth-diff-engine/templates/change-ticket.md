# Change Ticket: [{{TICKET_ID}}] {{TITLE}}

- **Priority:** `{{PRIORITY}}` (PXL Score: `{{PXL_SCORE}}/100`)
- **Pillar:** `{{PILLAR}}` | **Severity:** `{{SEVERITY}}` | **Effort:** `{{EFFORT}}`
- **Affected URL:** `{{SOURCE_URL}}`
- **Local Code Reference:** `{{FILE_PATH}}:{{LINE_NUMBER}}`

## Problem & Observed Evidence
- **Live Evidence Snippet:** `{{EVIDENCE_SNIPPET}}`
- **Competitor Benchmark:** `{{RIVAL_BENCHMARK}}`

## Exact Code / Copy Diff

### Before
```text
{{BEFORE_SNIPPET}}
```

### After
```text
{{AFTER_SNIPPET}}
```

## QA Verification Acceptance Criteria
- [ ] {{QA_CHECK}}
- [ ] Re-run `node bin/cli.mjs verify --before baseline.json --after post-fix.json --fail-on-regression` with exit code `0`.
