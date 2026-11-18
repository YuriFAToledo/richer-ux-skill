<!-- source: 1efa3575d98d -->
# Lenses

After code, each lens is a read-only agent, running in parallel and **without seeing the other lenses' findings**
(independence is what makes convergence informative). Each agent makes two passes: first it describes the screen and
the task, then it hunts for violations. Every signal in the catalog has **one owning lens**. L1 is the generalist
inspector: when it converges with a specialist, confidence goes up instead of duplicating the card.

| Lens | Basis (cited by reference, see `catalog/sources.md`) | What it measures | Required evidence |
|---|---|---|---|
| **L1 Heuristics** | 10 usability heuristics and the inspection method | visible status, real-world language, control and exit, consistency, error prevention, recognition over recall, efficiency, minimalism, recovery, help | screen, element, heuristic and severity factors (frequency, difficulty, persistence) |
| **L2 Action and error** | psychology of everyday design (gulfs, signifiers, mapping, feedback, constraints, slips and mistakes) | for each action: what signals it, what feedback it gives, what happens on error, double click, interruption and resume; long batches; irreversible actions | action, state before and after, what happens on failure (network, trace or handler) |
| **L3 Cognitive load** | laws of UX (Hick, Miller, Fitts, Doherty, Tesler, Jakob, Gestalt) | options per decision, primary actions per screen, targets, slow response without feedback, grouping | a count or measurement (number of options, px, ms); no number, no finding |
| **L4 Journey and flow** | job map and flows between screens | job steps covered and forgotten, handoff between screens, going back without losing context, preserved state, reloadable URL | navigation trace in the real UI |
| **L5 States** | interface feedback and states | empty (which empty), loading, error with a way out, partial, success, stale, interrupted, no access; honest progress | capture of each provoked state, or the missing code branch |
| **L6 Language** | interface writing | labels, error messages, domain terms, no technical identifiers, numbers and dates in the right locale | literal visible text and location |
| **L7 Accessibility** | WCAG 2.2 level AA | contrast, focus, keyboard, accessible name, minimum target size, not relying on color alone, consistent help | axe or contrast result and the WCAG criterion |
| **L8 Data and numbers** | data and dashboards | a number with a reference, a total that matches its detail, a number from a stale slice, one encoding per fact | displayed value, expected value or source, steps to reproduce |

## Common rules

- **Deterministic collection first.** UX linter, axe, contrast, response times and captures go into `_collect.md`
  (produced by `scripts/collect.mjs`). A lens does not report again what the collection already found.
- **No evidence, no finding.** Each finding cites a location and literal evidence; L3 requires a number.
- **Output format**: free Markdown and one final JSON block following `schemas/finding.schema.json`.
- **Language**: prompts are in English; `--lang pt-BR|en` sets the output language.
- **The level defines the set**: see `etapa-0-e-niveis.md`. L3 is the weakest lens in the eval and may stay optional.

The signal catalog (`catalog/signals.json`) and the lens definitions (`catalog/lenses.json`) are bilingual data,
validated by `npm run check`.
