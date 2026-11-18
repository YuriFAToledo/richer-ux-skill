# Stage 55: synthetic-user simulation

Agent: `ux-persona-sim`. Scripts: `scripts/sample-personas.mjs`, `sim/playwright/harness.mjs`. Output: `{run_dir}/sim-<cell>.md` plus evidence **outside the repo**. Two uses: a **walkthrough on the spec** before code (levels N2 and N3), and a **live run on the app** after code.

## The position this stage takes

Synthetic users are a thesis under evaluation. We hypothesise that models used as simulated participants are more competent and more agreeable than real people: that they finish tasks humans fail and report fewer failure points. The eval measures this; until it does, treat the hypothesis as the reason for the safeguards below. Simulated participants may still be useful as tireless low-confidence evaluators and as regression detectors, and this repository's own eval measures how useful. They never replace real users, and a problem they do not find is not a problem that is absent.

## The protocol (8 steps)

1. **Proportionality gate.** With a small, reachable audience (N1) the human is a cheap census; the simulation is pre-flight and regression. If the question is a concept, a business rule or satisfaction, do not simulate: hand back a conversation script for real users.
2. **Personas from data, not from temperature.** Persona = role + goal + constraints + familiarity + tools + start point; no personality adjectives. N1: one persona per real person, anchored in what they said. N2 and N3: declare a trait distribution from real data and **draw it in code**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/sample-personas.mjs" --distribution dist.json --n <k> --seed <seed>`; record the seed. Temperature only varies the wording. Personas validate against `schemas/persona.schema.json`.
3. **Matrix persona x perturbation x task.** Perturbations: hurry (step ceiling), interruption and resume, double click, typing error, distrust (refuses a step the screen does not explain), low familiarity (no shortcuts, no direct URL), short memory. Tasks come from the **job map**, not from the happy path.
4. **Guard against LLM optimism.** Every cell runs in **normal mode** and in **failure-hunter mode** ("record where you would hesitate, what you did not understand, where you would give up"). The agent does not read source code or hidden DOM, uses no direct URL, has a step ceiling, and a loop counts as a blocker, not as timing data.
5. **Trace as evidence.** Steps, hesitations, backtracks, screenshots, network calls and timings. A finding without a trace step or a screen is discarded.
6. **Safety.** The harness is read-only: write methods are aborted and logged; exceptions only through explicit read-POST regexes; a read-only robot account, one session; evidence outside the repository.
7. **Relative measures.** Success, steps, deviation from the expected path and where it got stuck compare versions; they never estimate the human rate. **Stop** when the curve of unique, de-duplicated problems flattens; to get more, change stratum or model, never raise n inside the same stratum.
8. **Label.** Every finding carries `synthetic · confirm with real user`.

## Size by level

| Level | Spec walkthrough | Live simulation |
|---|---|---|
| N1 | no | 1 persona per real person x 2 perturbations |
| N2 | 2 personas, failure-hunter | 2 to 4 personas x 2 to 3 perturbations |
| N3 | matrix of 4 to 6 personas x 3 perturbations | 6 to 10 personas stratified by trait x 3 perturbations, on 2 models |

Simulation is the most expensive item (about half the total at N2 and N3): size from the profile, not from enthusiasm.

## Spec mode

No app: personas walk the spec or prototype in failure-hunter mode and report where a human would hesitate, what they would not understand and which task has no coverage. Evidence is the spec location and the exact sentence. Findings become new criteria (`ux-criteria-writer`, mode `walkthrough`) or questions.

## Live mode

For each cell: write `steps.json` under the evidence directory, run `node "${CLAUDE_PLUGIN_ROOT}/sim/playwright/harness.mjs" run --url <url> --steps <file> --out <evidence_dir>/<cell>/run-<k> --max-steps <n>`, read the trace, append the next step, replay. See `sim/playwright/README.md`. Without Playwright the stage reports that it could not run and why; the review continues with lenses only.

## Exit criteria

One saved section per cell with its JSON block (lens `SIM`, `synthetic: true`, `cell`, `trace`); seeds and models recorded; the report records how many cells ran and the label.
