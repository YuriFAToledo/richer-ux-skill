<!-- source: 8b4d1c88ef4d -->
# Sustainment

A screen approved today degrades over time: data grows, rules change, the audience changes. The `/ux-sustain` command
re-evaluates on a calendar or on a trigger, with the same pipeline, and the report marks **drift** (new, resolved,
persistent).

| Trigger | What runs | Output |
|---|---|---|
| Calendar (N1 quarterly, N2 monthly, N3 per release) | regression cells and lenses L1 and L5 on the most used screens | report with drift |
| A complaint or ticket citing a screen | a persona anchored in the complainant, the complaint's task and the screen's lenses | a finding with a trace; if the skill had not seen it, the case enters the eval |
| A metric worsened (task time, abandonment, errors, repeated tickets) past a threshold | simulation on the affected flow and L4 | a hypothesis of cause and a card |
| A big change (new route, many screens in the diff, design system swap) | the full pipeline for the level | same as post-implementation |

## A loop that measures the skill against the world

Every real complaint the skill did not predict becomes an **eval case**. That is what measures the skill against the
world and not only against the answer key the team wrote. See `contribuindo.md`.

## Thresholds and calendar

Deadlines per level live in `profiles/default.json` and can be overridden by the house profile
(`perfis-e-integracao.md`). Metric thresholds are defined by whoever adopts the skill; the skill does not invent
business numbers.
