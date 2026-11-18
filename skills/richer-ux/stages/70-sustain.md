# Stage 70: sustain

Command: `/ux-sustain`. Same pipeline as the review, with a reduced scope per trigger and a **drift** comparison against the previous run.

## Triggers

| Trigger | What runs | Output |
|---|---|---|
| Calendar: N1 quarterly, N2 monthly, N3 per release | The regression cells from earlier runs, plus L1 and L5 on the most used screens | REPORT with drift: new, resolved, persistent |
| A complaint or ticket naming a screen | A persona anchored on the complainant, the complaint's task and the screen's lenses | Finding with a trace; if the skill had not seen it, the case enters the eval |
| A metric got worse (task time, abandonment, error rate, repeated tickets) above a threshold | Simulation on the affected flow plus L4 | Cause hypothesis and a card |
| A large change (new route, more screens in the diff than the profile threshold, design-system swap) | The full pipeline of the level | Same as after the code |

The cadence and the threshold come from the profile (`sustain` in `profiles/default.json`).

## Drift

Match findings by `key` (signal + normalized location):

- **new**: not in the previous `findings.json`;
- **resolved**: present before and gone, and its regression cell passes;
- **persistent**: present in both.

The REPORT frontmatter carries `drift: {new, resolved, persistent}` and `rerun_of: <previous run_id>`. A regression cell of an **accepted** criterion that now fails is a regression: at least P1, naming the criterion.

## The loop that measures the skill against the world

Every real complaint the skill did not predict becomes an evaluation case (anonymized, with no real data). This is what measures the skill against reality instead of against an answer key written by its own authors.

## Rules

- Complaint personas are anchored on the complainant's own words (`fala:`, `log:`), never on invented traits.
- Evidence stays outside any repository. Simulated findings stay labelled `synthetic · confirm with real user`.
- A calendar run never reopens a loop by itself: it opens cards and, for a P0, a new criterion for the owner to schedule.

## Exit criteria

REPORT with drift written; regressions of accepted criteria listed; candidate eval case proposed when the trigger revealed a gap.
