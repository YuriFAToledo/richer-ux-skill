# Stage 60: consolidate

Agent: `ux-consolidator`. Reads `_collect.md`, `lens-*.md`, `sim-*.md`. Writes `REPORT.md`, `KANBAN.md`, `findings.json`, `cells.json` into `docs/ux-review/{run_id}/`.

## What it does

1. **Validates** every input; a missing lens or an invalid JSON block is recorded as a limitation, never dropped.
2. **Turns collection failures into findings** (contrast, axe, target size, slow actions): confidence C3.
3. **De-duplicates by (location, defect)**, keeping every source in `found_by`. A singleton is not discarded.
4. **Judges severity blind to origin**: first on a table with no lens, persona or proposed severity (defect, location, evidence, catalog default), then re-attaches origins. Agents inflate severity; this is why the judge is separate.
5. **Confidence, separate from severity**: C1 synthetic singleton; C2 reproduced in two or more independent lenses, personas, rounds or models; C3 measured or deterministic; C4 confirmed by a real user.
6. **Evidence rule**: P0 or P1 without reproducible evidence falls to P2; a P0 must name criterion (a) to (f) or becomes P1; a synthetic-only singleton P0 falls to P1 until it reproduces; a failure of an unconfirmed criterion is at most P2.
7. **Destinations**:
   - P0 becomes a **new UXA** (the criteria writer, mode `p0`) and the loop reopens **once**, with no recursion.
   - P1 to P3 become KANBAN cards already carrying Given / When / Then and the verification.
   - C2 or better becomes a **regression cell** (persona x perturbation x task) that re-runs as an acceptance test on the next version.
   - Rule or concept questions go to a human, never to a card.
8. **Gate**: in informative mode, lists what would block; the profile's exception for core-fiscal (P0 with C3 or better under criteria (b) or (d)) blocks immediately.

## Severity (objective)

P0: (a) the main task cannot be completed, reproduced; (b) the screen induces a business error with money, tax/fiscal data or an irreversible action; (c) loses work or destroys without confirmation or undo; (d) a state that lies; (e) WCAG level A blocker for someone in the audience; (f) a blocking rule of the house profile. P1: task completes with high friction, error risk or hidden cost. P2: minor friction, inconsistency, avoidable load. P3: polish.

## After it returns

- If `reopen_requested`: call `ux-criteria-writer` (mode `p0`) for each P0 key, show the new criteria, and ask the host pipeline or the user to reopen **once**. A run that is already a re-run (`rerun_of` set) reports remaining P0 and stops.
- Show the user: paths, counts, what blocks or would block, the top findings, what was not collected or run, and the real-user script.

## Exit criteria

Four files written; frontmatter validates against `schemas/report-frontmatter.schema.json`; counts agree across REPORT, KANBAN and `findings.json`; no P0 or P1 without reproducible evidence; no rule question turned into a card.
