# Stage 50: independent lenses

Agents: `ux-lens-l1-heuristics`, `ux-lens-l2-action-error`, `ux-lens-l3-cognitive-load`, `ux-lens-l4-journey-flow`, `ux-lens-l5-states`, `ux-lens-l6-language`, `ux-lens-l7-accessibility`, `ux-lens-l8-data`. Output: one `{run_dir}/lens-<slug>.md` per lens, each ending in a JSON block that validates against `schemas/finding.schema.json`.

## Rules of the stage

- **One agent per lens, in parallel (one message), read-only** (Read, Grep, Glob). No lens sees another's output: independence is what makes convergence meaningful.
- **Two passes**: describe the screen and the task first, then hunt violations.
- **One owner lens per signal.** A lens reads the catalog entries whose `lens` is its own and reports only those. **L1 is the generalist**: it may cite any id and lists the heuristic or specialist signal it converges with in `converges_with`; convergence with a specialist raises confidence instead of duplicating the card.
- **Evidence required per lens**: L1 screen + element + heuristic + frequency, difficulty and persistence; L2 the action, state before and after, and the failure behaviour; L3 a count or a measurement (no number, no finding); L4 a navigation trace or state-handling code; L5 a screenshot of each provoked state or the missing code branch; L6 the literal visible text and where; L7 an axe or contrast result or a keyboard trace plus the WCAG criterion number; L8 the displayed value, the expected value or its source, and steps to reproduce.
- A lens does **not** repeat anything in `_collect.md`.
- Lens output is a proposal. Severity and confidence are decided by the consolidator.

## Which lenses run

From `00-audience.md` (resolved from the profile):

| Level | Lenses |
|---|---|
| N1 | L4, L5, L6 (+ L2, L8 with the risk modifier) |
| N2 | L1, L2, L4, L5, L6, L7 (+ L8 with the risk modifier) |
| N3 | L1 to L8, with L1 run on two models |

The risk modifier makes L2 mandatory and adds L8 when there is a check number.

## Brief to each lens

`target` (files, diff or screen), `run_dir`, `level`, `risk_modifier`, `lang`, `journey_dir` (if any), `evidence_dir` (action traces and screenshots from collection), the house profile, and for L8 the check number.

## Saving and validating

The orchestrator saves each reply verbatim as `{run_dir}/lens-<slug>.md` (slug from `catalog/lenses.json`). A reply with no JSON block, or one that does not validate, is recorded by the consolidator as a limitation; it is never silently dropped.

## Exit criteria

Every resolved lens has a saved section; the list of lenses that ran is passed to the consolidator as `lenses_expected`.
