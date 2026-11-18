<!-- source: 694a3a4ac083 -->
# UXA criteria and human confirmation

Before code, the skill turns the user's work into verifiable UX acceptance criteria.

## Job and journey (`ux-journey` agent)

1. **Job statement** without a solution: verb, object and context ("check the balance per customer before closing the
   month").
2. **Short job map** (steps listed in `skills/richer-ux/stages/10-journey.md`), only the steps the screen
   touches. The forgotten ones (confirm, monitor, modify) are where internal tools tend to fail.
3. **Outcomes** per step: direction, metric and object ("minimize the time spent waiting without knowing whether it
   hung").
4. **Journey map**: `Step | Does | Needs | Emotion −2..+2 | Pain | Opportunity`, with the critical step highlighted.
5. Every claim carries its origin (`quote:`, `data:`, `log:`) or is marked `assumption`. An assumption that changes the
   screen becomes a question.
6. **Cost of the action** at each step: time, load on an external system, reversibility. An expensive operation hidden
   behind an innocent click is the most common failure the journey does not record.

## Criterion format (UXA)

Testable by someone who did not read the journey:

```
UXA-n · job step / outcome · signal(s) it prevents · Given / When / Then
      · verification: e2e | inspection | simulation cell | measurement
      · status: hypothesis | confirmed by <who> on <date>
```

Rules:

- a UXA cites at least one signal from the catalog (`catalog/signals.json`);
- "easy to use" is not a criterion;
- a business rule is not a UXA: the question goes to a human;
- whoever writes the criterion (`ux-criteria-writer`) is a different agent from the one that found the problem.

The structured format is in `schemas/criterion.schema.json`.

## AI calibrates, a human confirms

```
real data ─► ux-journey builds job, journey and UXA ─► confirmation package ─► human
      confirms / edits / rejects each item ─► "confirmed" UXA enters the spec as an acceptance criterion
      no answer by the deadline ─► UXA enters as a "hypothesis"
```

- **Who confirms**: N1, the key user; if the customer is unavailable, whoever interviewed them, **citing the quote or
  the source data**. N2, the product owner and the customer owner. N3, PM or UX researcher. Never the agent that wrote
  it, nor whoever implements it.
- **How**: a self-contained, one-screen package (job, critical step, UXA) with confirm, edit or reject per item. In
  this repository the package is the `CONFIRMATION.md` file, with a `confirmed_by` field.
- **Deadline**: up to 2 business days. After that the pending item goes up to the request owner.
- **No confirmation**: the UXA becomes a test, but a failure counts at most as P2 and does not block; the journey is
  marked "unconfirmed" in the report. This stops the AI from owning the criterion by silence.

## What is never simulated

"Do they need this?", which business rule applies, what happens in a business exception, satisfaction. The skill
returns a conversation script for the real person.

## Synthetic walkthrough on the spec (N2 and N3)

Before code, personas walk through the spec in failure-hunter mode ("where would a human hesitate?"). This catches
wrong mental models and tasks with no coverage; the finding becomes a new UXA or a question.
