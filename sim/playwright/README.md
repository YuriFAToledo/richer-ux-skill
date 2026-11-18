# Read-only simulation harness

`harness.mjs` lets an agent drive a real app as a synthetic user **without being able to change anything**. It is
the tool behind stage 55 (simulate). It has no state and no dependencies: Playwright is an **optional peer** that
this package does not install.

## Setup

Either point at an existing Playwright package directory:

```sh
export RICHER_UX_PLAYWRIGHT=/path/to/node_modules/playwright
```

or make `playwright` (or `playwright-core`) importable from where you run the harness. Without it the harness
exits with code 3 and says so; nothing else in the skill needs it, and `scripts/collect.mjs` degrades the same way.

## Usage

```sh
node sim/playwright/harness.mjs run \
  --url https://app.example.test/reports \
  --steps steps.json \
  --out /tmp/richer-ux/2026-01-01-0900/p-1-hurry-t3 \
  --max-steps 12
```

`--out` **must be outside any git repository** (the target project, this plugin, anything passed with
`--repo-root`). Screenshots, page text and network calls may contain real data, so they never go in a repo.

Because the CLI has no state, an agent drives it by **replay**: write `steps.json`, run, read the trace, append the
next step, run again from scratch. Keep the list short, and remember that each replay repeats the earlier reads.

### steps.json

A list of `{action, target, value}`:

| action | target | value |
|---|---|---|
| `goto` | | the initial URL only (other URLs are refused unless `--allow-goto`) |
| `click` | visible text or `role:name` | optional `"double"` for a double click |
| `type` | visible text or `role:name` of the field | text to type |
| `press` | | key name (`Enter`, `Tab`, `Escape`) |
| `select` | visible text or `role:name` of the select | option label |
| `wait` | optional visible text to wait for | milliseconds (capped by `--max-wait-ms`) |
| `back` | | |
| `snapshot` | | optional label; captures the current state without acting |

Targets are **what a person sees**: `Save`, `button:Save`, `textbox:Customer`. DOM selectors (`#id`, `.class`,
`//xpath`, `css=`, `data-testid`) are rejected on purpose: a persona does not read hidden DOM.

Example:

```json
[
  { "action": "click", "target": "tab:By customer" },
  { "action": "select", "target": "combobox:Status", "value": "Invoiced" },
  { "action": "wait", "target": "Results", "value": 30000 },
  { "action": "snapshot", "value": "after-filter" }
]
```

### What it writes

For step 0 (the initial page) and each step `N`, in `<out>/step-NN/`:

- `visible-text.txt`: what the user can read (`innerText`, hidden content excluded)
- `aria.yml`: accessibility tree snapshot, when the Playwright version supports it
- `network.json`: every request since the previous step: method, url, status, duration, whether it was blocked
- `screenshot.png`
- `step.json`: the step, its result (`ok`, `error`, `timeout`, `refused`), elapsed ms, blocked writes, slowest request

And at the root: `trace.json` (everything, plus console errors) and `trace.md` (one line per step). A trace line
with `blocked writes` means the click would have written; that is a stop condition, not a defect by itself.

## Safety rules (enforced in code, covered by tests)

1. `POST`, `PUT`, `PATCH`, `DELETE` and any non-safe method are **aborted at the network layer** and logged in the
   trace. `--allow-read-post <regex>` (repeatable) lets matching **POST** urls through for read-style endpoints
   (search, GraphQL queries). It never re-enables PUT, PATCH or DELETE. A regex that matches a mutation endpoint
   defeats the protection: scope it narrowly.
2. `goto` to anything other than the initial URL is refused (`--allow-goto` to override), because a person
   arriving through the UI does not type deep links.
3. `--out` inside a git repository is refused.
4. Service workers are blocked, downloads are off, and the step budget (`--max-steps`, default 25) stops runs
   that loop. Running out of budget is recorded as `truncated`, never as success.
5. WebSocket traffic is not intercepted; the harness is a guard rail for ordinary HTTP, not a sandbox. Use a
   read-only robot account on the target system as the first line of defence.

## Other options

`--storage-state <file>` (a Playwright storage state saved outside the repo, for a robot account),
`--viewport 1280x800`, `--color-scheme light|dark`, `--timeout <ms>`, `--full-page`, `--headed`,
`--continue-on-error`, `--dry-run` (validate everything and print the plan without launching a browser).

Exit codes: `0` ran to the end, `1` stopped on a step error/refusal or runtime failure, `2` usage error or a
refused configuration, `3` Playwright not available.
