---
description: "Sustain: re-evaluate a screen on a schedule or on a trigger (complaint, metric regression, large change) with the same pipeline, and report drift against the previous run."
argument-hint: "--trigger calendar|complaint|metric|change [--screen <route or name>] [--complaint <text or file>] [--metric <description>] [--since <run_id>] [--url <app url>] [--lang pt-BR|en] [--house <profile.json>] [--evidence-dir <dir outside the repo>]"
---

Run the **sustain** half of Richer-UX (stage 70). Follow `${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/SKILL.md` and read `${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/stages/70-sustain.md`.

Arguments: `$ARGUMENTS`

`--lang pt-BR|en` (default `pt-BR`) is the language of everything written for people; pass `--lang <value>` to every agent you call. `--house <path>` layers a house profile over `${CLAUDE_PLUGIN_ROOT}/profiles/default.json`. `--evidence-dir` must be outside any git repository.

## Triggers

| Trigger | What runs | Output |
|---|---|---|
| `calendar` (N1 quarterly, N2 monthly, N3 per release) | The regression cells from earlier runs, plus lenses L1 and L5 on the most used screens | REPORT with **drift**: new, resolved, persistent |
| `complaint` (a ticket or message naming a screen) | A persona anchored on the complainant, the complaint's task, and the screen's lenses | Finding with a trace; if the skill had not seen it, the case is proposed as an eval case |
| `metric` (task time, abandonment, error rate or repeated tickets above a threshold) | Simulation on the affected flow, plus L4 | Cause hypothesis and a card |
| `change` (new route, more screens in the diff than the profile threshold, design-system swap) | The full pipeline of the level, as `/ux-review` | Same as after the code |

## Steps

1. Resolve the project's audience from the latest `docs/ux-journey/*/00-audience.md` (or run stage 00 if there is none) to get the level and the cadence. If `--trigger` is missing, ask which one (a single question, recommended option first).
2. Find the previous run: `--since <run_id>` or the latest `docs/ux-review/*/` for the same screen. Read its `findings.json` and `cells.json`.
3. Run the trigger's pipeline using the `/ux-review` steps (collect, lenses, simulation, consolidate) with the reduced scope in the table. Set `rerun_of` to the previous run id. For `complaint`, build one persona anchored on the complainant's words (`fala:` or `log:`), never invented traits.
4. Ask `ux-consolidator` for drift: match findings by `key`; **new** (not before), **resolved** (before, gone and the cell passes), **persistent**. The REPORT frontmatter carries `drift`.
5. For each regression cell that now fails, treat it as a regression of an accepted criterion: it is at least P1 and names the criterion it breaks.
6. If the complaint or metric revealed something the skill did not previously catch, write the case summary (anonymized, no real data) so it can be added to the evaluation set. This is how the skill is measured against the world instead of against its own answer key.

## Finish

Report in the user's language: trigger, scope run, drift counts, regressions of accepted criteria, new findings with confidence, and the candidate eval case. Evidence stays outside the repo; simulated findings stay labelled `synthetic · confirm with real user`.
