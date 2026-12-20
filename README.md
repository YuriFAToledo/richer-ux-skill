<!-- source: e2024e9783d2 -->
# Richer-UX-skill

UX and user-journey review for Claude Code. It understands who uses the product, turns the work into testable UX
acceptance criteria, evaluates the real app through independent lenses and synthetic users, and re-evaluates over
time. Everything ends in an acceptance criterion or a card, never in a loose opinion.

English · [Português (source)](README.pt-BR.md)

> **Status: informational gate until the eval reaches its target.** The skill produces reports and cards, but does
> not block delivery until its own evaluation reaches recall of 0.85 and precision of 0.80 over 3 repetitions.
> See `docs/en/perfis-e-integracao.md`.

## What it is and what it is not

**It is**: a Claude Code plugin with agents, commands and a bilingual catalog of UX signals, covering before code
(journey and criteria), after code (lenses and simulation) and sustainment.

**It is not**:

- a design system reviewer (tokens, components, spacing);
- a linter: deterministic checks come in as pre-collected evidence;
- a replacement for real users: synthetic findings are labeled "synthetic, confirm", and the skill never concludes
  that a problem does not exist just because the agents did not find it;
- a decider of business rules: rule questions go to a human;
- aesthetic criticism: pretty or ugly is not a finding; friction, errors and unfinished tasks are.

The catalog comes from Kavex's engineering practice; nothing house-specific is in this repository.

## Overview

```
                 STAGE 0: UNDERSTAND THE USER  (always; cheap)
                 audience + risk  ──►  level N1 | N2 | N3
                          │
   BEFORE CODE            ▼
   job (JTBD) ─► journey map ─► UXA criteria ─► [human confirms] ─► spec / tasks
                          │                     (synthetic walkthrough on the spec at N2/N3)
   AFTER CODE             ▼
   deterministic collection (UX linter, axe, contrast, timings)
          │
          ├─► independent lenses (1 agent per lens, none sees the others) ─┐
          └─► user simulation on the real app (trace + capture)  ──────────┤
                                                                           ▼
                    consolidator: dedup, severity P0–P3, confidence C1–C4, evidence rule
                                   │                 │                  │
                                 P0 ─► new UXA,    P1–P3 ─► KANBAN     confirmed finding ─► regression
                                 reopens the cycle  (criterion ready)   cell (persona×perturbation×task)
   SUSTAINMENT
   calendar by level · complaint · metric worsened · big change ─► same pipeline, with "drift"
```

## Levels and risk modifier

| Level | Audience | Rigor |
|---|---|---|
| **N1 Departmental** | up to 10 people, reachable | short journey, 5 to 10 criteria, lenses L4, L5, L6, human census |
| **N2 Internal, multi-area** | 10 to 200 people | full map, 10 to 20 criteria, lenses L1, L2, L4 to L7 |
| **N3 Scaled** | over 200 or anonymous | map per segment, L1 to L8, stratified simulation |

**Risk modifier**, independent of the level: if the screen touches money, tax data, writes to an external system or
performs an irreversible action, the Action and error lens (L2) is mandatory, the Data lens (L8) joins when there is a
reconciliation number, and P0 blocks at any level (after the informational phase). Details in
`docs/en/etapa-0-e-niveis.md`.

## The 8 lenses

L1 Heuristics · L2 Action and error · L3 Cognitive load · L4 Journey and flow · L5 States · L6 Language ·
L7 Accessibility (WCAG 2.2 AA) · L8 Data and numbers. Every catalog signal has one owning lens; each lens runs
isolated from the others. See `docs/en/lentes.md` and `catalog/lenses.json`.

## Simulation with guardrails

Personas anchored in data and drawn in code, a persona × perturbation × task matrix, a "failure-hunter" mode against
model optimism, read-only navigation (writes blocked by default), the trace as evidence, and every finding labeled
`synthetic · confirm with a real user`. The synthetic users approach is a **thesis under evaluation**: it stays in the
skill only if the eval shows a gain. See `docs/en/simulacao.md`.

## Severity and confidence

- **P0** only with a named objective criterion: (a) the main task cannot be completed; (b) induces a business error
  involving money, tax data or an irreversible action; (c) loses or destroys work without confirmation; (d) a state
  that lies; (e) a WCAG level A blocker; (f) a blocking rule of the house profile. P1 to P3 by friction.
- **Confidence** is separate: C1 synthetic singleton · C2 reproduced · C3 measured or deterministic · C4 confirmed by
  a real user.
- **Evidence rule**: P0 or P1 without reproducible evidence drops to P2; a synthetic-only singleton P0 drops to P1.

See `docs/en/consolidacao-e-severidade.md`.

## Installation

```
/plugin marketplace add YuriFAToledo/richer-ux-skill
/plugin install richer-ux-skill@richer-ux-skill
```

To pin the version (recommended in pipelines), use the tag:

```
/plugin marketplace add YuriFAToledo/richer-ux-skill#v0.1.0
/plugin install richer-ux-skill@richer-ux-skill
```

## Commands

| Command | When | What it does |
|---|---|---|
| `/ux-journey` | before code | Stage 0, job, journey, UXA criteria and a confirmation package |
| `/ux-review` | after code | collection, lenses, simulation and consolidation into `REPORT.md` and `KANBAN.md` |
| `/ux-sustain` | sustainment | re-evaluation on a calendar or trigger, with drift |

All accept `--lang pt-BR|en` (default pt-BR) for the output language. Prompts are in English.

## Profiles

`profiles/default.json` defines levels, lenses per level, the risk modifier, gates (`poc`, `product`, `core-fiscal`)
and deadlines. Each team creates a **house profile** on top, with extra rules and overrides, without editing the
default; `profiles/example-house.json` shows the mechanism. See `docs/en/perfis-e-integracao.md`.

## Example

A synthetic end-to-end example (Stage 0, 5 criteria, 3 findings, a synthetic persona and `KANBAN.md`):
`examples/expense-approval.en.md`.

## Development

```
npm test            # tests (node --test)
npm run check       # catalog, i18n and translation sync
npm run hygiene     # forbidden-terms scan
npm run eval:dry    # dry-run eval with a cost ceiling
```

Zero dependencies. Node 22. Contributing: `docs/en/contribuindo.md` (a piece only gets in if the eval justifies it).

## Licenses

Code, prompts (`agents/`, `skills/`, `commands/`), schemas, profiles and scripts: [MIT](LICENSE). Catalog, documentation, examples, READMEs, the eval gabarito: [CC BY 4.0](LICENSE-docs), which lists the exact scope. The eval cases (`evals/cases/`, `.tsx` code) are [MIT](LICENSE).
Bibliographic sources are cited by reference only in `catalog/sources.md`; no excerpt of third-party work is
reproduced.
