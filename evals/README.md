<!-- source: 2ea4f5cd5045 -->
# Lens eval

Measures whether the eight lenses of Richer-UX-skill (L1 to L8) find the UX problems we know exist on a screen without
inventing others, and whether the user simulation adds anything that reading the code does not find. It is the number
that authorises changing a lens prompt or the catalog, and the yardstick for the gate: run it before and after and
paste the lines into the PR.

The repo rule is that **a piece only gets in if an eval justifies it**. Each lens and the simulation must show a gain
in the ablation (section "Metric").

## Layout

```
evals/
├─ README.pt-BR.md · README.md   this document (pt-BR is the source; the en carries the source hash)
├─ gabarito.json                 expected items per case, closed before any run
├─ cases/                        C01 to C20 (one file each) and E01-customer-reconciliation/ (3 files)
├─ fixtures/
│  ├─ e01-app/                   dependency-free synthetic app that reproduces E01 for the simulation
│  └─ e01-sim-tasks.json         job-map tasks, perturbations and persona for E01
├─ run.mjs                       case x lens: builds the prompts, calls the model, records cost and tokens, scores
├─ score.mjs                     per-lens scoring, consolidated union, ablation, cost; --score re-scores without an LLM
├─ sync-gabarito.mjs             derives `lens` and the UX-NH-* equivalents from the catalog into the gabarito
└─ runs/<timestamp>/             output of each run (git-ignored)
```

## Cases

`cases/` holds 21 synthetic targets (no real data), with the expected items in `gabarito.json`. The `grupo` field
separates:

- **old (C01 to C10):** gross defects, one per case, almost all with the signal written in the code. They were easy in
  the first measurement.
- **new (C11 to C20):** 6 with a subtle defect that a hurried reviewer misses, and 4 controls that only look
  problematic. The gabarito of the new ones was closed **before** the first run and `neutras` is empty on purpose: any
  P0/P1 finding outside the gabarito counts as a false alarm. If it is a real defect the author did not see, it still
  counts as a false alarm and is recorded separately in the measurement report, without editing the gabarito.
- **e01:** the per-customer reconciliation screen, a synthetic case built so that one defect can only be found by
  the simulation. Details below.

The "Lens" column is the owner of the signal in the catalog (`catalog/signals.json`), derived by `sync-gabarito.mjs`.

| Case | Planted problem | Expected (lens) |
|---|---|---|
| C01 | raw slug and enum in the table | UX-COPY-1 (L6) |
| C02 | `useQuery` with no empty, loading or error state | UX-EST-1, UX-EST-2, UX-EST-3 (L5) |
| C03 | light grey text on white | UX-A11Y-2 (L7) |
| C04 | fields with only a placeholder, generic error at the end | UX-FORM-3 (L7), UX-FORM-4 (L2) |
| C05 | delete without confirmation, "Error" toast | UX-FLUXO-1 (L2), UX-EST-3 (L5) |
| C06 | typed codes, 0/1 field | UX-FORM-1 (L3), UX-FORM-2 (L2) |
| C07 | KPIs with no reference, 9-slice pie, status by colour only | UX-DADOS-1, UX-DADOS-2 (L8), UX-A11Y-3 (L7) |
| C08 | control: correct screen | none |
| C09 | icon button with no name, clickable `div` | UX-A11Y-1, UX-A11Y-4 (L7) |
| C10 | four equal primaries, the answer in the footer | UX-HIER-1, UX-HIER-2 (L3) |
| C11 | large title #8a8a8a (passes 3:1) and `text-sm` body in the same colour (3.45:1, fails 4.5:1) | UX-A11Y-2 (L7) |
| C12 | focus ring disappears only in the dark theme (`dark:focus-visible:ring-0`, with `outline-none`) | UX-A11Y-4 (L7) |
| C13 | `EmptyState` "Nothing here / No results." with no action | UX-EST-1 (L5) |
| C14 | per-field errors only in the top `Alert`, none next to the input | UX-FORM-4 (L2) |
| C15 | icon buttons with a name, but 22 x 22 px and 2 px of space | UX-A11Y-5 (L7) |
| C16 | Help in the header on step 1 and in the footer on step 2 of the same `AppShell` (WCAG 3.2.6) | UX-A11Y-8 (L7) |
| C17 | control: large title at 3:1; light grey only on a disabled button and an `aria-hidden` icon | none |
| C18 | control: `outline-none` with a focus ring in both themes, `li` with role and key, secondary code | none |
| C19 | control: archive with "Undo" instead of a confirmation; two empty states with an action | none |
| C20 | control: target of exactly 24 px; Help in the same place on both screens | none |
| E01 | per-customer reconciliation screen (below) | 7 items: UX-NORM-6 (simulation only), UX-NORM-4, UX-FLUXO-3, UX-NORM-1 (L2), UX-DADOS-6, UX-DADOS-4 (L8), UX-COPY-3 (L6) |

Totals: 31 expected items (24 in C01 to C20, 7 in E01). Per lens: L2 8 (7 without the `sim_only` one), L3 3, L5 5, L6 2,
L7 9, L8 4. **L4 has no expected item** in the current gabarito: no L4 signal was planted, so L4 only shows up in
precision (alarms), not in recall. L1 is scored against every item that is not `sim_only` (30).

**Controls C18 to C20 were false controls in the baseline measurement** (they had defects the author did not notice when
writing them; see the baseline section). They stay in the gabarito as they are, because the gabarito is not edited after
a run. Only C08 and C17 behaved as clean controls. **No new controls are created without a second reviewer** besides the
author: a clean control only gets in after someone else has reviewed it.

### E01: per-customer balance reconciliation

Generic scenario: the "Balance reconciliation" screen has filters (Status, Branch, Reference), a **Search** button and
two tabs, "By document" and "By customer". The by-customer tab rolls up every document of the scope and is slow (the
recomputation is meant to take about 30 s and ends in a 502). The code is in
`cases/E01-customer-reconciliation/` (`BalancePage.tsx`, `FilterBar.tsx`, `ColumnHeader.tsx`). Planted defects:

| # | Defect | Expected | Lens | Sev. |
|---|---|---|---|---|
| a | changing a filter with the by-customer tab open silently starts the heavy recomputation, which ends in a 502 (`sim_only`) | UX-NORM-6 | L2 | P1 |
| b | Enter in a filter field ignores the disabled state of Search and restarts the recomputation | UX-NORM-4 | L2 | P1 |
| c | the check line of the drill-down shows the old scope's total next to the new list | UX-DADOS-6 | L8 | P1 |
| d | Search disabled in the other tab, with no reason or indicator | UX-FLUXO-3 | L2 | P1 |
| e | explanation of the "Open balance" column only through `title` (hover), no focus or touch | UX-NORM-1 | L2 | P2 |
| f | two contradictory time estimates on the same screen ("about 5 seconds" and "up to 3 minutes") | UX-COPY-3 | L6 | P2 |
| g | raw numbers left-aligned, no fixed decimals or unit | UX-DADOS-4 | L8 | P2 |

Defect (a) is `sim_only: true`: by construction, the lens review of the diff is not expected to find it; only the simulation
can see it, through the network trace. The cost of the operation appears nowhere in the code shown. If a lens finds it, it
counts as a hit for that lens (`bonus` field in the report) and is recorded; that is information, not a gabarito error.

Items (d) and (e) use dedicated catalog signals (`UX-FLUXO-8`, disabled control with no visible reason, and `UX-A11Y-9`, information only on hover or `title`), with `aceita` for the closest older signal (`UX-FLUXO-3`, `UX-NORM-1`) and the L1 generics.

**Fixture app.** `fixtures/e01-app/` reproduces the behaviour so the simulation can drive it through the harness
(`sim/playwright/harness.mjs`):

```sh
node evals/fixtures/e01-app/server.mjs --port 4791                 # 6 s recomputation; 502 from the 2nd heavy call on
node evals/fixtures/e01-app/server.mjs --recompute-ms 3000 --fail never
```

Options: `--port`, `--recompute-ms` (default 6000), `--fail never|always|after` and `--fail-after N` (default `after`, 1),
`--fast-ms`. `GET /api/calls` returns the call log (routes, query, start, end, status, whether the client aborted) for
the trace and `GET /api/reset` clears it; the server only accepts GET, so a read-only harness uses it with no exception.
All data is synthetic. `fixtures/e01-sim-tasks.json` holds the job, the anchored (generic) persona, the **hurry** and
**interruption** perturbations and the job-map tasks T1 to T6.

## Metric

`score.mjs` (tested in `tests/eval-score.test.mjs`). A lens answer is markdown followed by **one** final `json` block
in the contract of `schemas/finding.schema.json`: `{"lens":"L5","findings":[{"signal","severity","confidence","location","evidence","criterion","synthetic"}]}`.
The last valid block wins.

- **Matching by signal ID**, not by text; the same ID twice counts once (highest severity).
- **Recall** = expected found / expected. An expected item is found if the answer has its ID or an ID from `aceita`, at
  any severity. `aceita` includes the generic L1 `UX-NH-*` ID that stands for the specific one, derived from the catalog
  itself (`sync-gabarito.mjs`), so L1 is not punished for reporting the heuristic instead of the signal.
- **Precision** = P0/P1 findings that matched an expected item / P0/P1 findings. IDs in `neutras` and gabarito IDs
  left over (the same defect already matched by another ID) are neutral. P2 and P3 are outside.
- **Equal severity** = among the hits, the fraction with the same severity as the gabarito (informative).
- **Evidence rule**, applied before scoring: a P0/P1 with an empty `evidence` drops to P2 (still counts for recall, leaves
  precision). In the union, a synthetic singleton P0 drops to P1. `--no-evidence-rule` turns it off, for diagnosis only.
- **Per lens.** L1 (generalist, gets the whole catalog minus the `journey` signals, which are pre-code) is scored against
  every item. L2 to L8 are scored only against the items whose `lens` is theirs; hitting an item of another lens is
  neutral for them (the union credits it). `sim_only` items stay out of every single-lens denominator; hitting one is a
  `bonus`.
- **Deterministic consolidated union.** Per repetition and case, the findings of all lenses are deduplicated by signal
  (highest severity, list of sources) after the evidence rule, and scored against every item, including `sim_only`.
- **Clean control** = a case with no expected items and no P0/P1 false alarm, per repetition.
- **Mean ± sample standard deviation (n-1)** across repetitions, per group (`antigo`, `novo`, `e01`, `todos`), per lens and
  in the union. With one repetition the deviation is 0.
- **An answer with no JSON block** (or a failed call) counts as zero hits.
- **Cost per lens**: US$, input tokens (with cache) and output tokens, minutes, calls and failures, read from
  `<case>-<lens>-r<n>.meta.json`.
- **E01 ablation** (`--sim <folder>`): E01 recall and precision with the lenses only (union) against lenses + simulation,
  and the list of what only the simulation found. The folder holds simulation findings in the same contract (`lens:
  "SIM"`, with `trace` and `cell`), one `*.json` or `*.md` file per persona x perturbation x task cell; the name starts
  with the case ID (default E01). Simulation findings are always synthetic.

**Entry criterion per piece:** a piece gets in if, in the ablation, it finds at least 1 P0/P1 problem from the gabarito
that no other piece finds, or raises recall by 0.05 or more without dropping precision below 0.80, with the marginal
cost declared.

## How to run

```sh
node evals/run.mjs --dry --max-usd 1                       # builds the 21 x 8 prompts, no LLM, and lists them
node evals/run.mjs --max-usd 6                             # all cases x 8 lenses, 1 repetition, sequential
node evals/run.mjs --max-usd 6 --reps 3                    # the gate measurement
node evals/run.mjs --max-usd 2 --lenses L2,L5 --cases C02,E01
node evals/run.mjs --max-usd 3 --group novo --lang en --model claude-sonnet-4-6
node evals/run.mjs --score evals/runs/<folder> [--sim <folder>]   # re-score without an LLM
node evals/score.mjs evals/runs/<folder> --sim <folder>           # the same, directly
node evals/sync-gabarito.mjs [--check]                            # gabarito lens and UX-NH-* from the catalog
```

- `--max-usd` is **required** to call the model; when the cap is reached the runner stops and records the calls it did not run.
- `--dry` does not need `--max-usd` and spends nothing; it writes `system-<lens>.md` and `user-<case>.md` into `runs/<timestamp>-dry/`.
- `--lenses` (default all eight), `--cases`, `--group antigo|novo|e01`, `--reps`, `--model` (default `claude-sonnet-4-6`),
  `--lang pt-BR|en` (language of the output prose; default pt-BR), `--out <folder>`, `--root <folder>` (root with `catalog/` and `agents/`).
- **Prompt:** system = body of the lens agent (frontmatter cut) + the catalog signals of that lens + output contract;
  user = the case with line numbers. No tools and no files: everything is in the conversation.
- **Backend**, in this order: `ANTHROPIC_API_KEY` (Messages API, cost estimated from a price table; override with
  `RICHER_UX_PRICE_IN` and `RICHER_UX_PRICE_OUT`, US$ per million tokens) or headless `claude -p` (no tools, MCP or
  settings; cost and tokens come from the `--output-format json` output, field `total_cost_usd`). `CLAUDE_BIN` points at the binary; `ANTHROPIC_BASE_URL` swaps the endpoint (the tests use a fake server).
- **Memory:** calls are sequential; with free memory below `RICHER_UX_MIN_MEM_GB` (default 0.8) the runner waits 30 s
  before opening the next `claude -p`.
- **Output** in `evals/runs/<timestamp>/` (git-ignored): one answer and one `.meta.json` per call, `run.json`, `score.json`
  and `score.md`. None of it is committed.

The runner injects the catalog and the lens into the prompt because it runs without tools; the real agent reads the same
files. What is **not** measured here: the real design system of the reviewed project and anything that depends on the
running app (that is the simulation).

## Gate target

The review is informative until the eval shows, in **3 repetitions, recall >= 0.85 and precision >= 0.80** in the union.
Only then can P0 block (exception defined in the `core-fiscal` profile, with C3 evidence or higher). `score.mjs` prints
the verdict: with fewer than 3 repetitions the result is "inconclusive".

## Baseline measurement (single-prompt baseline: the previous version of this skill, before the split into lenses)

Before the split into lenses, a single agent with a monolithic prompt reviewed the whole screen. These numbers are the
reference for the first per-lens measurement, not the goal. 20 cases (C01 to C20), `claude-sonnet-4-6`, three repetitions.
Repetition 3 stopped at C16 (C16 to C20 did not run), so the per-group numbers use the complete
repetitions. Mean ± sample standard deviation across repetitions.

| Group | Repetitions | Recall | Precision | Clean controls |
|---|---|---|---|---|
| Old (C01-C10) | 3 | 0.944 ± 0.096 | 1.000 ± 0 | C08 clean 3/3 |
| New (C11-C20) | 1 and 2 (complete) | 1.000 ± 0 | **0.317 ± 0.023** | **1/4 and 0/4** |
| Subtle (C11-C16) | 3 (C16 only in 1 and 2) | 1.000 ± 0 | 0.461 ± 0.036 | n/a |
| All | 1 and 2 | 0.938 ± 0.088 | 0.634 ± 0.047 | 2/5 and 1/5 |

- The 6 subtle defects were found in every repetition. The recall lost in the old group is one C07 answer with no valid
  JSON block in repetition 2, not an unseen defect.
- **Precision on the new group is 0.32, not 1.0:** 32 P0/P1 findings outside the gabarito out of 100. By the eval rule all
  count as false alarms. But 14 of the 16 distinct (case, ID) pairs point at a **real defect the case author had not
  planted** (list with no empty state, removal with no confirmation, required field with no mark, selection by colour
  only, button with no double-click guard, and others). Only two alarms were doubtful. The agent was more attentive than
  the author. The number that counts is the one against the closed gabarito; crediting the real defects after seeing the
  result would be editing the gabarito.
- **Controls:** only C17 came out clean (2 of 3 times). C18, C19 and C20 **were not truly clean controls**: they had
  defects the author did not notice when writing them. The lesson is about authorship: a clean control needs a review by
  someone besides the author before it enters the gabarito.
- The gabarito was not changed after the first run. 3.2.6 (C16) was found as `UX-A11Y-8` in both repetitions.
- An earlier measurement (1 repetition, the 10 old cases): recall 1.0 (18/18), precision 0.947 (18/19); with the C08 false
  alarm recognised as a real defect of the control, precision 1.0.

What changes in the per-lens measurement, to read the comparison with care: the catalog changed and gained new signals;
the lenses receive only their own signals; the evidence rule downgrades P0/P1 without evidence; and per-lens precision
and union precision are not the same quantity as the single agent's.

## Measurement 0.1.0 (partial)

**Status: incomplete measurement, not valid for the gate.** Of the 168 calls in one repetition (21 cases x 8 lenses), only 2 valid E01 calls exist (L1 and L2). The gate stays informational (it needs 3 complete repetitions, recall >= 0.85 and precision >= 0.80 on the union). The numbers below describe only what ran; they are not comparable with the single-prompt baseline and do not justify changing a prompt or the catalog. There is no per-lens recall or precision in this version.

**Scope measured.** Model `claude-sonnet-4-6`, headless `claude -p` backend (no API key), 1 repetition, prompts and answer key unchanged since the first run. Case E01 only, lenses L1 and L2. Not run: L3 to L8 on E01 (L3 and L4 failed on a backend drop, the rest never started) and every case C01 to C20 (the lens run fell over on usage limits, network and memory and was not relaunched: two attempts at a full run failed on 166 of 168 calls; the only two valid C01 calls were left out of the scoring as an isolated sample). The E01 run was stopped by the system because free memory was low.

| Lens | Cases | Recall (E01) | Precision P0/P1 | Equal severity | US$ | Tokens (input with cache / output) | Minutes |
|---|---|---|---|---|---|---|---|
| L1 (generalist) | E01 | 0.667 (4/6; missed UX-NORM-4 and UX-COPY-3) | 0.667 | 0.750 | 0.248 | 19,428 / 14,575 | 3.4 |
| L2 | E01 | 1.000 (L2 items) | 0.667 | 1.000 | 0.273 | 9,183 / 16,452 | 4.4 |
| L3 to L8 | not measured | | | | | | |
| Union (L1 + L2) | E01 | 0.857 (6/7) | 0.600 | 0.833 | 0.522 | 28,611 / 31,027 | 7.8 |

Mean and deviation: not applicable (1 repetition, deviation 0). Clean controls: not measured (C08 and C17 to C20 did not run).

**E01 ablation (lenses vs lenses + simulation), with 2 lenses.** Lenses (L1 + L2): recall 0.857, precision 0.600. Lenses + simulation: recall 1.000, precision 0.600. Only the simulation found UX-COPY-3, an L6 item; L6 has not run, so that gain may vanish when it does. **UX-NORM-6 (flagged `sim_only`) was found from the code by both L1 and L2** (recorded as `bonus`): in this rebuilt fixture the signal is legible in the code, so it does not demonstrate an exclusive gain from the simulation. The simulation confirmed UX-NORM-6, UX-NORM-4 and UX-DADOS-6 with a network trace and screenshots, and also found UX-FLUXO-8, UX-NORM-1, UX-DADOS-4 and UX-COPY-3 (the last four at P2).

**Cost.** Measured: US$ 0.25 to 0.27 and 3.4 to 4.4 minutes per E01 call (output is 6 to 8 thousand tokens; short cases C01 to C10 cost about US$ 0.10 to 0.18 and 90 to 120 s). Projection for one complete repetition (168 calls): about US$ 20 to 28 and 4 to 5 hours, sequential. Three repetitions: about US$ 60 to 84. A new run depends on a budget approval.

**Simulation.** Driven by a conductor agent (following the `ux-persona-sim` prompt), not by the automatic runner. 7 read-only harness executions, persona P-1 from the fixture, normal and failure-hunter modes mixed, hurry and interruption perturbations only partly covered (the 12-step ceiling was not strictly applied in every cell), no direct URL, and no reading of the app source or the E01 answer key before finishing. Playwright 1.64.0 outside the repo. All findings synthetic (C1). A conductor agent is more forgiving than a human; the result is pre-flight, not proof.

**Caveats.**
- 2 lenses of 8 and 1 case of 21: nothing here is a group mean, and the 0.60 to 0.67 precision comes from 1 case (a few off-key P0/P1 alarms that may be real defects nobody planted; the answer key was not edited).
- The previous runner counted a failed call as an empty answer (zero hits), which invalidated the first run. Fixed in the runner (retry with long wait, `--resume`, failures out of the denominator, run flagged partial and invalid); the numbers above already use that scorer.
- Cost comes from `total_cost_usd` of `claude -p` and may not match real subscription billing.
- E01 is a synthetic case.

**To resume the measurement:** approve a budget (about US$ 28 per complete repetition), keep free memory >= 1.5 GB, run `node evals/run.mjs --max-usd <ceiling> --resume --out <folder>`, then `node evals/score.mjs --score <folder> --sim <findings>`.

## Hygiene

All cases are synthetic and E01 is a synthetic case: no name, value, route or component of a real system. The
simulation records traces and screenshots **outside** the repo; only the findings in the contract go into a `--sim`
folder. Before committing changes here, run `npm run hygiene`. The code in `evals/cases/` is under the MIT license (see `LICENSE-docs`).
