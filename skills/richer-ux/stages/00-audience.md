# Stage 00: understand the audience and calibrate the rigor

Runs on every demand that creates or changes a screen. Cheap by design. Agent: `ux-audience`. Output: `{journey_dir}/00-audience.md`.

## Purpose

Decide **how much rigor** this screen deserves before spending any of it, and leave an evidence-backed file that every later stage reads. This avoids both failures: heavy ceremony for a two-person screen, and light rigor for a screen that writes to an external system.

## Inputs

- The request (text, spec, ticket, interview notes).
- Signals in the repository (read-only): tenancy, internal versus public route, roles in policy or permission files, user counts, interview and research folders, telemetry configuration, money or tax/fiscal paths, writes to external systems, irreversible actions.
- `${CLAUDE_PLUGIN_ROOT}/profiles/default.json` (and a house profile if given).

## Procedure

1. Read the signals; fill what they answer. Every value in the evidence table needs an origin (a path, `fala:`, `dado:`, `log:`, or `assumption`).
2. Ask **only** what the signals cannot answer, at most 4 questions, recommended option first:
   1. How many people use this screen and how many roles? (up to 10 / 10 to 200 / more than 200 or unknown)
   2. Can you talk to them this week? (yes, by name / with effort / no, anonymous or external)
   3. Does any step touch money, tax/fiscal data, third-party data or something irreversible?
   4. What real data exists about use? (interview or quotes / tickets / logs or telemetry / nothing)
3. Classify the level; on conflict or unknown population choose the higher level and say why.
4. Set the risk modifier. If true, record whether there is a **check number** (a figure someone reconciles against something outside the screen) and name it.
5. Resolve what runs from the profile: lenses, spec walkthrough, simulation size, human work, sustain cadence, estimated cost.
6. Write `00-audience.md` (`status: provisional` until the answers are in, then `final`).

## Levels

| Level | Audience | Human work | Sustain |
|---|---|---|---|
| N1 Departmental | up to 10 people, 1 or 2 roles, known by name, reachable | **census**: 15 to 30 minutes with each user, script from the findings | quarterly + triggers |
| N2 Internal, multi-area | 10 to 200, several roles, reachable with effort | 3 to 4 people per role before the release | monthly + triggers |
| N3 Scaled | more than 200, multi-customer B2B or B2C, anonymous or expensive | 5 per segment per round, plus A/B | per release + triggers + metrics |

## Exit criteria

- `00-audience.md` exists with `status: final`, level, `risk_modifier`, `check_number`, `profile`, resolved lenses, simulation plan, human plan and cost.
- The user has been told what will run and the order-of-magnitude cost (the first eval rounds replace these estimates with measured figures).

## Notes

- A user-supplied `--level` or `--profile` wins; record the level the agent would have proposed.
- Gates are informative until the skill's own evaluation reaches its targets; do not promise blocking.
