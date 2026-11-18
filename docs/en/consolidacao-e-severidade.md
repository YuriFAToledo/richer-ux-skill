<!-- source: 44ac72251c4d -->
# Consolidation and severity

The consolidator (`ux-consolidator`) reads `_collect.md`, the lens sections and the simulation trace, and writes
`REPORT.md` (narrative for a meeting) and `KANBAN.md` (flat ordered list) under `docs/ux-review/{run_id}/`.

## Deduplication

By (location, defect), recording how many lenses or personas found each one. A singleton is not discarded.

## Severity

Severity is assigned by a judge blind to the origin, not by the agent that found the issue (agents inflate).

| Sev. | Objective criterion |
|---|---|
| **P0** | (a) the main job task cannot be completed, reproduced; (b) the screen induces a business error involving money, tax data or an irreversible action (shows an incomplete total as complete, writes without the approval step); (c) loses work or destroys without confirmation or undo; (d) a state that lies: endless loading with no exit, invented progress in an operation that guides a decision, success shown on a failure; (e) a WCAG level A blocker for someone who exists in the audience; (f) a blocking rule of the house profile |
| **P1** | the task succeeds, but with high friction, risk of error or hidden cost (one click triggers a heavy operation without warning) |
| **P2** | minor friction, inconsistency, avoidable cognitive load |
| **P3** | polish |

## Confidence (separate from severity)

| Level | Meaning |
|---|---|
| C1 | synthetic singleton |
| C2 | reproduced in 2 or more lenses, personas, rounds or models |
| C3 | measured or deterministic |
| C4 | confirmed by a real user |

## Evidence rule

- P0 or P1 without reproducible evidence (screen, trace or measurement, confidence C2 or higher; or deterministic C3)
  **drops to P2**.
- P0 also requires the criterion (a) to (f) to be named.
- A P0 that is synthetic-only and a singleton **drops to P1** until reproduced.

## Where a finding goes

- **P0**: the `ux-criteria-writer` drafts a new UXA and the cycle reopens once (no recursion).
- **P1 to P3**: a card in `KANBAN.md` already carrying the Given/When/Then criterion and the verification.
- **Confirmed finding (C2 or higher)**: a simulation regression cell.
- **Question about a rule or a concept**: goes to a human, never becomes a card.

Finding format: `schemas/finding.schema.json`; report header: `schemas/report-frontmatter.schema.json`.
