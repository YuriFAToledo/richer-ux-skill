<!-- source: 65485a20f619 -->
# Synthetic user simulation

> Status: **thesis under evaluation.** Simulation exists in this skill to find what reading code and static captures
> cannot, and it stays only if the eval shows a gain in ablation (see `contribuindo.md`).

The protocol, with its guardrails:

1. **Proportionality gate.** With a small, reachable population (N1), the human is a cheap census. The synthetic user
   is pre-flight and regression, not evidence that it works.
2. **Personas from data, not from temperature.** Persona = role, goal, constraints, familiarity, tools and starting
   point. N1: one persona per real person, anchored in what they said. N2 and N3: a trait distribution declared from
   real data and **drawn in code** (`scripts/sample-personas.mjs`, with a recorded seed). Temperature only varies the
   wording; personality adjectives are not used.
3. **Persona × perturbation × task matrix.** Perturbations: haste (step limit), interruption and resume, double click,
   typing error, distrust (refuses a step without explanation), low familiarity (no shortcuts or direct URL), short
   memory. Tasks come from the job map, not from the happy path.
4. **Guard against model optimism.** Models tend to complete tasks more often than people do. Every round has a normal
   mode and a **failure-hunter** mode ("record where you would hesitate, what you did not understand, where you would
   give up"). The agent does not read code or hidden DOM, does not use direct URLs and has a step ceiling; an agent
   loop counts as a block, not as timing data.
5. **The trace is the evidence.** Steps, hesitations, backtracking, screenshot, network calls and timings. A finding
   without a trace or a screen is discarded.
6. **Safety.** Navigation is **read-only**: write methods (POST, PUT, PATCH, DELETE) are aborted by default in the
   `sim/playwright/` harness, with an explicit list of read exceptions. Robot user, single session. The app may use real
   data read-only; recorded evidence stays **outside the repository** and nothing real enters the public repository.
7. **Relative measures.** Success, steps, path deviation and where it got stuck compare versions; they are never an
   estimate of the human rate. Stop when the curve of unique problems flattens; to gain more, change stratum or model,
   do not increase n.
8. **Label.** Every finding is tagged `synthetic · confirm with a real user`.

## What simulation does not do

It does not conclude that a problem does not exist because the agents did not find it. It does not measure
satisfaction, intent to use or the value of a concept. It does not decide business rules.

## Regression

A confirmed finding (confidence C2 or higher) becomes a **regression cell** (persona × perturbation × task) that runs
again as an acceptance test on the next version.
