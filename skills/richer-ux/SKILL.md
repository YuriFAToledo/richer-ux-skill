---
name: richer-ux
description: "UX and user-journey skill: calibrate rigor to the audience, map the job and journey and write testable UX acceptance criteria before code, review a built screen or diff with independent lenses (heuristics, action and error, cognitive load, flow, states, language, accessibility, data) plus synthetic-user simulation, consolidate findings by severity and confidence, and re-evaluate over time. Use when asked to design or specify a screen, map a user journey, write UX acceptance criteria, review a screen or frontend diff for usability, simulate users on a UI, or schedule UX sustain checks."
---

# Richer-UX

A skill that ends every UX conversation in a **testable acceptance criterion or a board card**, never in loose opinion.

1. It understands who uses the screen and calibrates how much rigor the screen deserves (stage 00).
2. Before code, it turns the person's work into a job, a journey and UX acceptance criteria that a human confirms (stages 10 to 30).
3. After code, it evaluates the real app with independent lenses and with synthetic users, and consolidates the result (stages 40 to 60).
4. In sustain, it re-runs the same pipeline on a calendar or a trigger and reports drift (stage 70).

## What it is not

- Not a design-system reviewer (tokens, components, spacing conformance belong to a design-system gate).
- Not a linter: deterministic checks (axe, contrast, timings) are collected once as evidence and not re-reported.
- **Not a replacement for real users.** Simulated findings are labelled `synthetic · confirm with real user` (pt-BR: `sintético · confirmar com usuário real`). The skill never concludes that a problem is absent because the agents did not find it, and never measures satisfaction, intent to use or concept value. The simulation approach is a thesis under evaluation, measured by this repository's own eval.
- Does not decide business rules: rule questions go to a human.
- Not aesthetics: ugly or beautiful is not a finding; friction, error and an unfinished task are.

## Commands

| Command | When | Stages |
|---|---|---|
| `/ux-journey` | before the code | 00 audience, 10 journey, 20 criteria, (55 spec walkthrough at N2 and N3), 30 confirm |
| `/ux-review` | after the code | 40 collect, 50 lenses and 55 simulation in parallel, 60 consolidate |
| `/ux-sustain` | over time | 70 sustain (re-runs the same pipeline on a trigger) |

Every command takes `--lang pt-BR|en` (default `pt-BR`): the language of the **output** for people. Prompts, schemas, ids, JSON keys and enum values are English always.

## Stages

Read each stage file when you reach it: `${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/stages/`.

| Stage | File | Agent or script | Output |
|---|---|---|---|
| 00 audience | `00-audience.md` | `ux-audience` | `00-audience.md` (level, risk modifier, what runs) |
| 10 journey | `10-journey.md` | `ux-journey` | `10-journey.md` (job, job map, outcomes, journey map, cost of action) |
| 20 criteria | `20-criteria.md` | `ux-criteria-writer` | `20-criteria.md` (UXA) |
| 30 confirm | `30-confirm.md` | the command | `CONFIRMATION.md` |
| 40 collect | `40-collect.md` | `scripts/collect.mjs` | `_collect.md` |
| 50 review | `50-review.md` | `ux-lens-l1` ... `ux-lens-l8` | `lens-<slug>.md` per lens |
| 55 simulate | `55-simulate.md` | `scripts/sample-personas.mjs`, `ux-persona-sim`, `sim/playwright/harness.mjs` | `sim-<cell>.md`, evidence outside the repo |
| 60 consolidate | `60-consolidate.md` | `ux-consolidator` | `REPORT.md`, `KANBAN.md`, `findings.json`, `cells.json` |
| 70 sustain | `70-sustain.md` | the same pipeline | REPORT with drift |

## Files and where they go

- Before code: `docs/ux-journey/<slug>/` in the **target project** (`00-audience.md`, `10-journey.md`, `20-criteria.md`, `CONFIRMATION.md`).
- After code: `docs/ux-review/<run_id>/` in the target project, `run_id = YYYY-MM-DD-HHMM-<slug>`.
- **Evidence** (screenshots, page text, network records, traces): **outside any repository**, by default under the system temp directory in `richer-ux/<run_id>`. It may contain real data. Nothing real ever goes in a repository, a card or this plugin.
- Plugin data (read-only for agents): `${CLAUDE_PLUGIN_ROOT}/catalog/signals.json` and `lenses.json` (one **owner lens per signal**), `${CLAUDE_PLUGIN_ROOT}/profiles/default.json`, `${CLAUDE_PLUGIN_ROOT}/schemas/*.schema.json`.

## The ideas that hold it together

**Audience first.** Rigor follows who uses the screen: N1 departmental (up to 10 people, reachable), N2 internal multi-area (10 to 200), N3 scaled (more than 200 or anonymous). A **risk modifier** (money, tax/fiscal data, writes to an external system, irreversible actions) is independent of level: lens L2 becomes mandatory, L8 joins when there is a check number, and a P0 blocks at any level once the gate is active.

**One owner lens per signal.** Each lens reads the catalog entries whose `lens` is its own and reports only those. L1 is the generalist: it may cite any signal and flags convergence with the specialist, which raises confidence instead of duplicating the card. Lenses are read-only, independent of each other, and each does two passes: first describe the screen and the task, then hunt violations.

**Severity is judged blind; confidence is separate.** The consolidator assigns P0 to P3 from objective criteria without knowing who found the defect. P0 means: (a) the main task cannot be completed, reproduced; (b) the screen induces a business error with money, tax/fiscal data or an irreversible action; (c) loses work or destroys without confirmation or undo; (d) a state that lies (endless loading, invented progress, success on a failure); (e) a WCAG level A blocker for someone in the audience; (f) a blocking rule of the house profile. Confidence: C1 synthetic singleton, C2 reproduced independently, C3 measured or deterministic, C4 confirmed by a real user.

**Evidence rule.** A P0 or P1 without reproducible evidence (C2 or better, or C3 deterministic) falls to P2. A P0 must name its criterion (a) to (f). A P0 that is only synthetic and a singleton falls to P1 until it reproduces.

**Destinations.** P0 becomes a new criterion written by a different agent and the loop reopens **once** (no recursion). P1 to P3 become board cards with Given / When / Then. A confirmed finding (C2 or better) also becomes a regression cell (persona x perturbation x task). Rule or concept questions go to a human, never to a card.

**Humans confirm.** The AI calibrates; a human confirms the criteria within the profile's deadline (default 2 business days). At N1 the conductor may confirm if they cite the quote or data behind it. Without confirmation a criterion is a hypothesis: a failing hypothesis is at most P2 and never blocks.

**Gates start informative.** Nothing blocks until this repository's own evaluation reaches recall 0.85 and precision 0.80 over 3 repetitions (exception: the core-fiscal profile blocks a P0 with confidence C3 or better for criteria (b) and (d)). See `profiles/default.json`.

## House profiles

A team can layer its own rules over the defaults: a profile file with `"extends": "default"` can override levels, gates and deadlines and add `house_signals` (`HOUSE-n`, owned by a lens, optionally `blocking`, which makes a violation P0 criterion (f)). See `profiles/example-house.json`. Pass it with `--house <path>`.

## Rules for any agent running this skill

- Prompts stay English; the output language comes from `--lang`.
- Never reproduce text from books or articles; cite the work and section instead.
- Never write evidence into a repository. Never run a write against the app under review: the harness aborts them.
- Cite only signal ids that exist in the catalog (or `HOUSE-n` from the profile in use).
- When something was not collected or not run, say so in the report; silence about a gap reads as a clean bill of health.
