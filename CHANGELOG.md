# Changelog

All notable changes to this project are documented here. Format based on Keep a Changelog; versions follow SemVer.

## [0.1.0] - 2026-11-17

First release. **The gate is informational** until the eval reaches recall >= 0.85 and precision >= 0.80 over 3
repetitions.

### Added
- Initial catalog of 92 signals in `catalog/signals.json`, bilingual (en, pt-BR), with stable ids across research, journey,
  information architecture, flow, forms, states, hierarchy, accessibility, copy and data; each signal owned by exactly one
  lens; includes signals for heuristics, action and error, and cognitive load.
- Migration of the review into 8 independent lenses (L1 to L8) plus the pre-code journey agent, with output in the
  structured finding format.
- Audience levels N1, N2 and N3 with a risk modifier (Stage 0), and a default profile with per-profile gates
  (`poc`, `product`, `core-fiscal`) and an example house profile.
- Synthetic user simulation with guardrails: personas drawn in code from a recorded seed, persona × perturbation ×
  task matrix, failure-hunter mode and a read-only Playwright harness (writes blocked by default).
- Consolidator with objective P0 criteria (a) to (f), confidence C1 to C4 and the evidence rule.
- UXA acceptance criteria with human confirmation (2 business days; no confirmation means hypothesis).
- Commands `/ux-journey`, `/ux-review` and `/ux-sustain`, with `--lang pt-BR|en` for output language.
- Per-lens eval with ablation, answer key and a dry-run mode with a cost ceiling.
- Bilingual documentation (pt-BR source, en translation with source-hash markers), an end-to-end example,
  docs-sync check, hygiene scan and CI (tests, checks, hygiene, gitleaks).
- Licenses: MIT for code, prompts, schemas, profiles and scripts; CC BY 4.0 (with an explicit scope in `LICENSE-docs`) for catalog, docs, examples, READMEs, the eval gabarito and cases.
