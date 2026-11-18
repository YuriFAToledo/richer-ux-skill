---
description: "Before the code: calibrate the audience, build the job and journey for a new or changed screen, write UX acceptance criteria (UXA), and package them for human confirmation."
argument-hint: "<demand text | --slug <slug>> [--level N1|N2|N3] [--profile poc|product|core-fiscal] [--lang pt-BR|en] [--house <profile.json>]"
---

Run the **before-code** half of Richer-UX: stages 00 to 30. Follow the skill at `${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/SKILL.md` and read each stage file as you reach it (`${CLAUDE_PLUGIN_ROOT}/skills/richer-ux/stages/`).

Arguments: `$ARGUMENTS`

## Parse

- The demand: free text, or `--slug <slug>` pointing at existing material (interview notes, spec, ticket). Derive a kebab-case `slug` from the demand when none is given.
- `--lang pt-BR|en` (default `pt-BR`): the language of everything written for people. Pass `--lang <value>` to every agent you call.
- `--level` and `--profile`: user overrides of what stage 00 proposes. `--house <path>`: a house profile layered over `${CLAUDE_PLUGIN_ROOT}/profiles/default.json`.
- Output directory: `journey_dir = docs/ux-journey/<slug>/` in the target project (create it).

## Steps

1. **Stage 00 audience** (`stages/00-audience.md`). Call the `ux-audience` agent with the demand, `journey_dir`, `--lang`, the overrides and the house profile. If its JSON block has `questions`, ask them (at most 4 in one call, recommended option first, all context inside each question) with the interactive question tool; if it is not available, ask in plain text and wait. Call the agent again with `answers` until `questions` is empty. Show the user the level, the risk modifier and what will run (lenses, simulation, human work, cost).
2. **Stage 10 journey** (`stages/10-journey.md`). Call `ux-journey` with `journey_dir`. Show the job statement, the critical step and the open questions. Business-rule questions go to the user now; do not move on with a rule question that blocks the screen.
3. **Stage 20 criteria** (`stages/20-criteria.md`). Call `ux-criteria-writer` (mode `journey`). It is a different agent from the one that drew the journey, on purpose.
4. **Spec walkthrough** (levels N2 and N3 only, see `stages/55-simulate.md`, spec mode). Generate personas (`node "${CLAUDE_PLUGIN_ROOT}/scripts/sample-personas.mjs"` with a declared distribution and a recorded seed, or personas anchored in real people at N1) and call `ux-persona-sim` in `spec` mode, failure-hunter. Turn what it finds into new criteria with `ux-criteria-writer` (mode `walkthrough`) or into questions.
5. **Stage 30 confirm** (`stages/30-confirm.md`). Write `CONFIRMATION.md` in `journey_dir`: one self-contained page (job, critical step, each criterion with Confirm / Edit / Refuse, business questions), with the `confirmed_by` field and the deadline from the profile (`confirmation.deadline_business_days`, default 2). Never confirm on anyone's behalf.

## Finish

Report in the user's language: where the files are, level and risk modifier, how many criteria were written and their status, what is waiting for whom (the confirmer, with the deadline), and the open business questions. Criteria still `hypothesis` after the deadline escalate to the owner of the request; until confirmed, a failing criterion is at most P2 and never blocks.

Do not write code and do not start the review: that is `/ux-review`, after the code exists.
