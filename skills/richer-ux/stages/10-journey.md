# Stage 10: job and journey

Agent: `ux-journey`. Input: `00-audience.md` and the real data it lists. Output: `{journey_dir}/10-journey.md`.

## Purpose

Describe the person's **work**, not the screen, so the criteria can protect what the person is trying to get done. Everything that is said about people carries an origin.

## Procedure

1. **Job statement**: one line, verb + object + context, no solution in it. Example shape: "reconcile open balances by customer before closing the month".
2. **Job map**, short: from the universal job map (define, locate, prepare, confirm, execute, monitor, modify, conclude), keep only the steps the screen touches. Say which of the usually-forgotten ones (confirm, monitor, modify) the screen must serve, and whether anyone planned for them. Internal tools fail there.
3. **Outcomes per step**: direction + metric + object ("minimize the time spent not knowing whether it froze").
4. **Journey map**: `Step | Does | Needs | Emotion (-2..+2) | Pain | Opportunity`, critical step highlighted, and how the future state changes that row.
5. **Cost of the action, per step**: time (typical and worst), load on other systems, reversibility. A journey that does not record what an action costs cannot protect against it: a step that re-reads a large dataset, calls a slow external system or cannot be undone changes what the screen must do (say before, show elapsed time, allow cancel). Unknown and heavy: mark `assumption` and open a measurement question.
6. **What the screen answers**: one sentence.
7. **Open questions**: assumptions that change the screen (to confirm or measure) and business-rule questions (to a human, never answered here).

## Origin tags

Every claim: `fala:<ref>` (a quote), `dado:<ref>` (a document or dataset), `log:<ref>` (a usage record) or `assumption` (`suposição` in pt-BR). An assumption that changes the screen becomes a question. Prefer fewer sourced statements to many inferred ones.

## Depth by level

N1: job statement and 3 to 6 steps. N2: full map with pains and outcomes per role. N3: one map per segment, with the data that distinguishes the segments.

## Exit criteria

- Job statement without a solution in it; critical step named; cost of action filled for every step; every claim tagged; open questions listed. Business-rule questions have been put to the user.
