# Stage 20: UX acceptance criteria (UXA)

Agent: `ux-criteria-writer` (a different agent from the journey author and, later, from whoever found a problem). Input: `10-journey.md`. Output: `{journey_dir}/20-criteria.md`. Schema: `schemas/criterion.schema.json`.

## Format (fixed)

```
UXA-<n> · <job step> / <outcome> · <signal id(s) it prevents>
  Given <state>, When <action>, Then <observable result>.
  verification: e2e | inspection | simulation cell | measurement · status: hypothesis | confirmed by <who> on <date>
```

Generic example: `UXA-3 · Wait / minimize time not knowing whether it froze · UX-EST-2 · Given a long lookup in progress on the customer reconciliation screen, When the loading state is shown, Then elapsed seconds and "Cancel" appear, the search control is disabled and no bar shows a percentage the system does not measure · verification: e2e · status: hypothesis`.

## Rules

- At least one real signal id per criterion (catalog or `HOUSE-n`).
- Testable by someone who has not read the journey. "Easy to use" is not a criterion.
- **A business rule is not a UXA**: it is a question for a human.
- A step marked heavy or irreversible in the journey's cost-of-action table becomes a criterion (no heavy operation from a light-looking control without saying so; cancel; no half-applied state on leave).
- Cover every outcome of the job map, the critical step first; list what is uncovered.
- Count by level: N1 5 to 10, N2 10 to 20, N3 15 to 30 per flow.
- Status is `hypothesis` when written. Only a human confirms.
- Verification by nature: `e2e` (include the network observation when the criterion is about requests), `inspection`, `simulation cell` (`P-<n>/<perturbation>/T<n>`) or `measurement`.

## Other modes

The same agent writes new criteria later: `walkthrough` (from the spec walkthrough at N2 and N3), `p0` (one new criterion per P0 finding, written into the review's run directory) and `sustain`. Numbering continues after the highest existing UXA.

## Exit criteria

`20-criteria.md` and its JSON block validate against the schema; business questions and uncovered outcomes are listed; every criterion is `hypothesis`.
