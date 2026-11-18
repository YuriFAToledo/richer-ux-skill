# Stage 30: the AI calibrates, a human confirms

Orchestrated by the command (`/ux-journey`). Output: `{journey_dir}/CONFIRMATION.md`.

```
real data (quotes, tickets, logs) -> journey + criteria written by agents -> confirmation package -> human
   confirms / edits / refuses each item -> confirmed criteria become acceptance criteria in the spec
   no answer by the deadline -> criteria stay "hypothesis"
```

## The package

One self-contained page: the job statement, the critical step, the journey map in a few lines, then **each criterion** with its Given / When / Then and three choices (Confirm / Edit / Refuse), then the business questions. A person must be able to answer from this page alone, without opening anything else.

`CONFIRMATION.md` has frontmatter `type: ux-confirmation`, `slug`, `lang`, `deadline`, and per item a `confirmed_by` and `confirmed_on` field to fill. A host pipeline may deliver the same package as a card in its own tool; the content and the fields are the same.

## Who confirms (never the agent that wrote it, never the implementer)

| Level | Confirmer |
|---|---|
| N1 | the key user, or the engineer who interviewed them if the user is unavailable, **citing the quote or data point** behind each confirmation (`fala:`, `dado:`, `log:`) |
| N2 | the engineer and the client-side owner |
| N3 | the product manager or UX researcher |

## Deadline and what happens without an answer

`confirmation.deadline_business_days` in the profile (default 2). After it the pending item is escalated to the owner of the request. Until confirmed, a criterion is a **hypothesis**: it still becomes a test, but a failure of it is at most P2 and never blocks, and the journey is marked "not confirmed" in the review REPORT. This keeps the AI from owning the criteria by silence.

## What is never simulated or decided here

"Do they need this?", which rule applies, what happens in a business exception, satisfaction. The package carries these as questions and, when useful, a conversation script for the real person.

## Exit criteria

`CONFIRMATION.md` written; the confirmer and the deadline named; the user told what is waiting for whom. Updating the status of a criterion after the human answers is an edit of `20-criteria.md` by the orchestrator, recording `confirmed_by`, `confirmed_on` and, at N1, `confirmation_citation`.
