# Stage 40: deterministic collection

Script: `scripts/collect.mjs`. Output: `{run_dir}/_collect.md`. Runs once and is shared by every lens.

## Purpose

Measure what a script can measure, once, so no lens spends tokens re-deriving it and none reports it twice. Everything here has confidence **C3** (measured). The consolidator turns the failures into findings; the lenses may reference them but never repeat them.

## What it collects

With Playwright (an **optional peer** that this package does not install; set `RICHER_UX_PLAYWRIGHT` or make `playwright` importable):

- axe-core violations (WCAG 2.2 A/AA tags) when `axe-core` is findable (`RICHER_UX_AXE` or the target project's dependencies);
- text contrast in **both** color schemes (light and dark), approximate (background resolved from ancestors; images and gradients skipped);
- count of primary-looking actions and of interactive elements, and targets smaller than 24 by 24 CSS px;
- initial load timing and, with `--actions steps.json`, the network timings of the job's main actions (steps use the same format as the simulation harness, so the same read-only rules apply);
- screenshots per state, written outside the repository.

Optional: `--external name=path` to include a project's own linter output verbatim.

## Without Playwright

The script still writes `_collect.md` and lists exactly what it did **not** collect under "Not collected". Carry that list into the report: a lens finding nothing where nothing was measured is not evidence of a clean screen.

## Command

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/collect.mjs" --out <run_dir> --url <url> --evidence-dir <dir outside any repo> [--routes /a,/b] [--actions steps.json] [--storage-state file] [--lang pt-BR|en]
```

## Rules

- The evidence directory must be outside any repository (the script refuses otherwise): screenshots may show real data.
- Collection is read-only too: write methods are aborted.
- Text snippets of elements are omitted by default (`--include-text` is opt-in) so `_collect.md` stays free of real values.

## Exit criteria

`_collect.md` exists with the "Not collected" section filled in (or "Nothing was skipped").
