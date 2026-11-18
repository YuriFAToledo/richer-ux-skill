<!-- source: 261bb9bc96f5 -->
# Contributing

## Core rule: a piece only gets in if the eval justifies it

Each lens, the simulation, the walkthrough on the spec and each level must show a gain in **ablation** (running with
and without the piece). Entry criterion: a piece gets in if it finds at least 1 P0 or P1 problem from the answer key
that no other piece finds, or if it raises recall by at least 0.05 without dropping precision below 0.80, with the
marginal cost declared. A piece without a gain stays optional or is removed.

Lessons already paid for: the answer key is committed **before** the round; a clean control (a screen without
defects) is reviewed by someone besides the author; every real complaint that was not predicted becomes an eval case.

## How to propose changes

- **New signal**: an item in `catalog/signals.json` with `title`, `check`, `fix` and `evidence` in `en` and `pt-BR`,
  exactly one owning lens and a source in `catalog/sources.md`. Existing ids are never renamed (the answer key depends
  on them).
- **Lens or agent**: prompt in English, read-only, output in the format of `schemas/finding.schema.json`, with an eval
  case that justifies it.
- **Eval case**: a synthetic case, with no real data; the answer key is closed in the same PR.
- **Run locally**: `npm test`, `npm run check`, `npm run hygiene`, `npm run eval:dry`.

## Sources by reference

No excerpt of any book, article or standard is copied. Criteria are written in our own words. A source is cited by
work, chapter or section and a public link, in `catalog/sources.md`. From WCAG only the number and the name of the
criterion are used. The synthetic users thesis appears as "thesis under evaluation".

## Hygiene (the repository is public)

Forbidden: customer data (company names, people, amounts, case numbers, identity documents, e-mails), internal URLs or
systems, local machine paths, names of private repositories, private PR numbers, secrets and tokens. Examples are
always generic and synthetic.

`npm run hygiene` scans the files against the generic patterns in `scripts/hygiene-terms.json` (CNPJ, e-mail, tokens, user paths). Project-specific names live in a private list kept outside the repository: pass it with `--terms <file>` or the `RICHER_UX_HYGIENE_TERMS` environment variable. CI also runs gitleaks. If a legitimate
term is blocked, discuss it in the PR before loosening the list.

## Translations

pt-BR is the source of the documents; the en version carries `<!-- source: <hash> -->` on its first line. CI warns
(without blocking) when a translation is stale. The maintainer refreshes the markers with
`node scripts/check-docs-sync.mjs --write` after reviewing the translation.

## Licenses

Code, prompts, schemas, profiles and scripts: MIT. Catalog, docs, examples, READMEs, eval gabarito and cases: CC BY 4.0 (exact scope in `LICENSE-docs`).
