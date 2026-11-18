---
description: "After the code: deterministic collection, independent UX lenses in parallel, synthetic-user simulation by level, then a consolidated report (REPORT.md, KANBAN.md) with severity P0-P3 and confidence C1-C4."
argument-hint: "[--url <app url>] [--diff [<base>]] [<files or routes>] [--level N1|N2|N3] [--profile poc|product|core-fiscal] [--lang pt-BR|en] [--house <profile.json>] [--journey <dir>] [--evidence-dir <dir outside the repo>] [--storage-state <file>] [--no-sim]"
---

Run the **after-code** half of Richer-UX: stages 40 to 60. Follow `${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/SKILL.md` and read each stage file as you reach it (`${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/stages/`).

Arguments: `$ARGUMENTS`

## Parse

- **Target**: `--diff [<base>]` (the frontend files in `git diff --name-only <base>...HEAD`, default base `main`), and/or explicit files or routes. If none is given, ask what to review.
- `--url`: the running app for collection and simulation. Without it, the review is static (code only) and says so.
- `--level N1|N2|N3` and `--profile poc|product|core-fiscal`: override stage 00. `--lang pt-BR|en` (default `pt-BR`) goes to every agent. `--house <path>`: house profile over `${CLAUDE_PLUGIN_ROOT}/profiles/default.json`.
- `--journey <dir>`: a `docs/ux-journey/<slug>/` from `/ux-journey` (audience, journey, criteria). `--no-sim`: skip simulation (the report records why).
- `--evidence-dir`: where screenshots, page text and traces go. It **must be outside any git repository** (default: the system temp directory under `richer-ux/<run_id>`). `--storage-state`: a read-only robot account session for the app, saved outside the repo.
- `run_id = YYYY-MM-DD-HHMM-<slug>`; `run_dir = docs/ux-review/<run_id>/` in the target project (create it).

## Steps

1. **Audience.** If `--journey` has a final `00-audience.md`, use it. Otherwise run stage 00 exactly as `/ux-journey` does (call `ux-audience`, ask its questions, re-call until none are left). Resolve the lenses to run from the profile: level lenses, plus the risk-modifier lenses (L2 mandatory, L8 with a check number). Tell the user what will run and the estimated cost, and then continue.
2. **Stage 40 collect.** Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/collect.mjs" --out <run_dir> --url <url> --evidence-dir <evidence> --lang <lang>` (add `--actions <steps.json>` with the main actions of the job map, and `--storage-state` if given). It writes `_collect.md`. If Playwright is not available it degrades and lists what it did not collect; continue and carry that into the report.
3. **Stage 50 lenses and stage 55 simulation, in the same message so they run in parallel.** One call per lens from the resolved list, each to its agent: `ux-lens-l1-heuristics`, `ux-lens-l2-action-error`, `ux-lens-l3-cognitive-load`, `ux-lens-l4-journey-flow`, `ux-lens-l5-states`, `ux-lens-l6-language`, `ux-lens-l7-accessibility`, `ux-lens-l8-data`. Brief each with: target, `run_dir`, `level`, `risk_modifier`, `lang`, journey dir, evidence dir, house profile, and for L8 the check number. Lenses must not see each other's output. Save each reply as `{run_dir}/lens-<slug>.md` (slug as in `catalog/lenses.json`). In the same message start the simulation per `stages/55-simulate.md` when the level calls for it and a URL exists: draw personas, build the persona x perturbation x task matrix, one `ux-persona-sim` call per cell (two models at N3); save replies as `{run_dir}/sim-<cell>.md`.
4. **Stage 60 consolidate.** Call `ux-consolidator` with `run_dir`, level, risk, profile, `gate_mode`, `lenses_expected`, `journey_dir`, `lang`. It writes `REPORT.md`, `KANBAN.md`, `findings.json`, `cells.json`.
5. **P0 handling (once, no recursion).** If `reopen_requested` is true, call `ux-criteria-writer` in mode `p0` for each P0 key, show the new criteria and say the loop should reopen **once** for these. If this run is already a re-run (`rerun_of` set) report remaining P0 and stop: never reopen a second time.

## Finish

Report in the user's language: the paths of `REPORT.md` and `KANBAN.md`, counts by severity, whether anything blocks or would block (the gate is informative until the skill's own evaluation reaches its targets), the top findings, what was not collected or not run, and the real-user script. Findings from simulation are labelled `synthetic · confirm with real user`; never describe the simulation as proof that something works.
