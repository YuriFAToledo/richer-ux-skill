<!-- source: cc65d5423f46 -->
# End-to-end example: batch approval of expense claims

A generic, synthetic example. The hypothetical screen is a queue of expense claims: the approver ticks several items
and approves or rejects them in one go. No data, name or amount is real.

---

## 1. Stage 0: what it would decide

| Signal | Value | Source |
|---|---|---|
| Who uses it | about 40 approvers in 3 roles (team lead, finance, audit) | spec and access policy |
| Access | reachable with effort, through an area owner | request notes |
| Frequency | weekly, peaking on Fridays before the payroll cut-off | spec |
| Money or tax | yes: approval produces the payment file | financial code path |
| External write | yes: approval sends the batch to the payment system and rejection sends an e-mail | backend routes |
| Real data for persona | interview quotes, Friday access log | request notes |

**Decision: N2 Internal, multi-area + risk modifier** (money, external write and an irreversible e-mail). It runs: a
full journey map with 10 to 20 UXA confirmed by the product owner and the area owner (the example shows 5); a
synthetic walkthrough on the spec with 2 failure-hunter personas; lenses L1, L2, L4, L5, L6, L7 and, because of the
risk, L8; simulation with 2 drawn personas and 3 perturbations; validation with 3 to 4 people per role before release.
Gate profile: `product` (informational in the current phase).

Job statement: *approve the valid claims of the week in one pass and send back the ones that break policy, before the
payroll cut-off.* Critical step: **selecting and confirming the batch** (a wrong batch goes out in the payment file).

---

## 2. Five UXA criteria

```
UXA-1 · Locate / an empty queue says what to do · UX-EST-1
  Given no pending claim, When the person opens the queue, Then they see "Nothing waiting for approval" and a
  shortcut to the history, and the batch bar does not appear.
  verification: e2e · status: confirmed by the product owner

UXA-2 · Execute / approving the batch shows progress and result · UX-NORM-2
  Given 12 claims ticked, When the person clicks "Approve", Then the bar shows "Approving 12 claims", the button is
  disabled and, at the end, the count of approved claims appears where they clicked.
  verification: e2e · status: confirmed

UXA-3 · Reject / never reject without confirming · UX-FLUXO-1
  Given 3 claims ticked, When the person clicks "Reject", Then a dialog names the 3 items and asks for the reason;
  after confirming, "Undo" stays available for 10 seconds before the e-mail goes out.
  verification: e2e · status: confirmed

UXA-4 · Confirm / a partial failure never reads as success · UX-EST-3
  Given 1 of 12 claims refused by the payment system (missing receipt), When the screen renders the result, Then it
  shows "11 approved, 1 not approved" with the item, the cause and the way to fix it.
  verification: e2e with simulated failure · status: confirmed

UXA-5 (new, born from a simulation finding) · Modify / changing the filter leaves no hidden selection
  Given ticked claims, When the person changes the team filter, Then the selection of items that left the list is
  cleared, or the bar says "3 ticked, 3 outside the filter", and the button acts only on what is visible.
  verification: simulation cell (short memory) + e2e · status: hypothesis, awaiting confirmation
```

Preventive-coverage note: an earlier criterion handled the selection only inside one page of the list; the journey did
not record what happens to the selection when **the slice changes**. That is why the "what will the action reach" step
exists in the journey.

---

## 3. Three lens findings

| Lens | Signal | Sev. · Conf. | Location and evidence | Fix criterion |
|---|---|---|---|---|
| L2 Action and error | `UX-FLUXO-1` | **P1 · C3** | In the batch bar, "Reject selected" sits right under "Approve selected" in the same solid style; the handler calls the rejection directly, with no dialog and no undo, and the e-mail to the requester goes out at once. A P0 candidate by the signal; held at P1 because the spec lets an approver reopen a rejected item the same day. | Given 3 ticked items, When the person rejects, Then a dialog names the items and asks for the reason, and "Undo" exists before sending. |
| L6 Language | `UX-COPY-3` | **P1 · C2** | The same object is "claim" in the title, "request" in the bar ("Approve 3 requests") and "expense" in the confirmation e-mail; the button verb is "Approve" in the list and "Confirm" in the detail. | One term ("claim") and one verb ("Approve") on every screen and in the e-mail. |
| L8 Data | `UX-DADOS-4` | **P2 · C2** | The "Amount" column is left-aligned, with 1 or 2 decimals depending on the row (`12.5`, `130`) and no currency; the ticked total in the footer repeats the problem. | Right-align, fixed 2 decimals and the currency in the column header. |

A fourth problem (changing the team filter keeps ticked items that left the list, and the bar still says "Approve 3
claims") was **not found by any lens** reading the diff: only the simulation saw it, from the screenshot after going to
the detail and back. That is the eval's argument for simulation to exist (ablation: lenses vs. lenses + simulation).

---

## 4. Synthetic persona

```yaml
id: P-1
anchored_in: approvers (interview quotes; Friday access log)
role: finance manager who approves team expense claims
goal: clear the week's queue and approve the valid claims in one batch
constraints: approves on Fridays before the payroll cut-off; about 15 minutes for the whole queue
familiarity: low
tools: desktop browser, the expense policy PDF
starting_point: pending list, team already chosen
drawn_traits:                # drawn in code (scripts/sample-personas.mjs, seed 7), not by temperature
  familiarity: low
  receipt_checking: thorough
  reads_tooltips: no
  prefers_keyboard: no
perturbations: [distrust, short-memory]
agent_constraints: no reading code or hidden DOM, no direct URL, writes blocked
mode: failure hunter — record where you would hesitate, what you did not understand and where you would give up
label: synthetic · confirm with a real user
```

Relevant trace (summary): task "approve the valid claims of two teams" → ticked 3 items of team A → opened one detail
and went back → switched the filter to team B → the bar still said "Approve 3 claims" and no item in the list was
ticked. Recorded hesitation: "I don't know which three it will approve; the ones I see are not ticked".

---

## 5. KANBAN.md excerpt

```markdown
# KANBAN — ux-review 2026-02-12-0910 · expense-approval · N2+risk · profile product

| # | Sev | Conf | Title | Lens/origin | Acceptance criterion | Verification |
|---|-----|------|-------|-------------|----------------------|--------------|
| 1 | P1 | C3 | Changing the team filter leaves hidden items ticked ("Approve 3") | Simulation P-1 × short-memory | UXA-5 | cell P-1×short-memory + e2e |
| 2 | P1 | C3 | "Reject selected" acts at once, with no confirmation and no undo | L2 Action and error | UXA-3 | e2e |
| 3 | P1 | C2 | Claim, request and expense for the same object; Approve vs. Confirm | L6 Language | one term, one verb | inspection |
| 4 | P2 | C2 | Amounts unaligned, varying decimals, no currency | L8 Data | right-aligned, 2 decimals, currency | inspection |
| 5 | P2 | C1 | "Approve" disabled with no reason when an item has no receipt | Simulation P-1 × distrust | visible reason next to it | inspection |

No P0. Journey: confirmed (UXA-5 stays a hypothesis until the product owner answers).
Validation script with people (3 to 4 per role): items 1, 2 and 5, observed on an approval Friday, with no leading questions.
```
