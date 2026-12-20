<!-- source: 37e339eb79a8 -->
# Profiles and integration

This skill is meant to be adopted by any delivery pipeline without the pipeline having to copy it.

## Default profile and house profile

`profiles/default.json` defines levels, lenses per level, the risk modifier, gates per profile and deadlines. Adopters
create a **house profile** on top, with extra rules and overrides, without editing the default.
`profiles/example-house.json` shows the mechanism with HOUSE-1 to HOUSE-3, example rules of a house profile (design opinion, not consensus).

Resolution: house profile values override the defaults; lists of extra rules are added together; the severity of a
house rule that becomes P0 uses criterion (f) of the severity table.

## Gates per profile and level

| Profile | N1 | N2 | N3 |
|---|---|---|---|
| `poc` | informational; Stage 0, L5 and L6 | informational | informational |
| `product` | P0 blocks if confidence is C3 or higher, or if confirmed | P0 blocks | P0 blocks; P1 on a main flow needs owner acceptance |
| `core-fiscal` | P0 blocks; L2 and L8 mandatory; human census before release | same as N1 plus N2 rules | same as N2 plus N3 rules |

## Informational gate phase

**The gate starts informational in every profile.** "Blocks" only takes effect after the skill's eval reaches recall of
at least 0.85 and precision of at least 0.80, over 3 repetitions. Exception: the `core-fiscal` profile with evidence of
confidence C3 or higher (a lying state or a measured business error) may block right away.

## How a pipeline adopts it

1. **Pin the version by tag.** Install with `/plugin marketplace add YuriFAToledo/richer-ux-skill#v0.1.0`. Updating is an
   explicit decision, not a side effect.
2. **House profile on top.** Keep the profile in your own repository and point the pipeline at it; do not edit
   `profiles/default.json` in a fork.
3. **Where it plugs in.** Before implementation: Stage 0, job, journey, UXA, confirmation, and confirmed UXA enter the
   spec as acceptance criteria. After implementation and green tests: collection, lenses, simulation and consolidator,
   before the final review and the PR.
4. **Where findings go.** P0 reopens the cycle once; P1 to P3 become cards on the team board from `KANBAN.md`.
5. **Start informational.** Post the report on the PR without blocking, measure the hit rate, and only then turn
   blocking on.
6. **Do not duplicate what exists.** A design-system reviewer keeps handling tokens and components; a UX linter runs
   once during collection and counts as deterministic evidence; an existing click-through test receives the UXA with
   e2e verification.

## Language

Prompts are in English; `--lang pt-BR|en` sets the agents' output language. The catalog is bilingual as data.
