<!-- source: 08d0a723607f -->
# Stage 0 and levels

Stage 0 runs on every request that creates or changes a screen. It is cheap and decides how much rigor the rest of the
pipeline uses. An agent (`ux-audience`) reads signals from the repository and the request, answers what it can and
asks only what is missing (up to 4 questions, recommended option first). The output is `00-audience.md`: level, risk
modifier, a named population and the sources of real data for personas.

## Questions (only those the signals do not answer)

1. How many people use this screen, and how many distinct roles? (up to 10 / 10 to 200 / over 200 or unknown)
2. Can you talk to them this week? (yes, by name / with effort / no, they are anonymous or external)
3. Does any step touch money, tax data, third-party data, or is it irreversible?
4. What real data exists about usage? (interview or quotes, support tickets, logs or telemetry, nothing)

## Signals the agent reads before asking

Multi-tenant or single tenant; internal or public route; roles in a profile table or in an access policy; count of
active users; interviews and request notes; code paths that handle money; writes to external systems; existing
telemetry.

## Levels

| Level | Audience | Example |
|---|---|---|
| **N1 Departmental** | up to 10 people, 1 to 2 roles, known by name and reachable | An accounting team using a reconciliation screen |
| **N2 Internal, multi-area** | 10 to 200 people, several roles, reachable with effort | An internal dashboard used by Tax, Finance and IT |
| **N3 Scaled** | over 200, multi-customer B2B or B2C, anonymous or costly to recruit | A product sold to many companies |

## Risk modifier

Independent of the level. If the screen touches money, tax data, writes to an external system or performs an
irreversible action:

- the Action and error lens (L2) is mandatory;
- the Data lens (L8) joins when there is a reconciliation number;
- P0 blocks at any level (subject to the informational gate phase, see `perfis-e-integracao.md`).

This avoids the paradox of light rigor for a two-person screen that writes to an external system.

## What each level runs

| Stage | N1 | N2 | N3 |
|---|---|---|---|
| Stage 0 | yes | yes | yes |
| Job and journey | job statement and 3 to 6 steps | full map with pains and outcomes | map per segment |
| UXA criteria | 5 to 10 | 10 to 20 | 15 to 30 per flow |
| Who confirms | key user (or whoever interviewed them) | product owner and customer owner | PM or UX researcher |
| Synthetic walkthrough on the spec | no | 2 personas, failure-hunter mode | matrix of 4 to 6 personas by 3 perturbations |
| Lenses after code | L4, L5, L6 (+L2, L8 with risk) | L1, L2, L4, L5, L6, L7 (+L8) | L1 to L8, L1 on 2 models |
| Simulation in the app | 1 persona per real person, 2 perturbations | 2 to 4 personas, 2 to 3 perturbations | 6 to 10 stratified personas, 3 perturbations, 2 models |
| Real humans | census: 15 to 30 min with each user | 3 to 4 people per role before release | 5 per segment per round, plus A/B testing |
| Sustainment | quarterly and by trigger | monthly and by trigger | per release, by trigger and by metric |
| Estimated cost* | about 0.3 to 0.6 M tokens | about 1 to 2 M tokens | about 3 to 6 M tokens |

\* Order of magnitude. The first eval round measures the real cost and replaces this row. Simulation is the most
expensive item (about half of the total at N2 and N3). `profiles/default.json` keeps this table as data.
