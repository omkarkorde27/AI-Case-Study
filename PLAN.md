# Meridian — living plan

Status of the build, the scenario each role plays out, and what is still to do.
Updated as each role ships. `DECISIONS.md` records *why* a shipped thing is the
way it is; this file records *what happens next*.

| Role | Status |
|---|---|
| 1 · Priya Raman — senior preparer | **Built, scenario complete** |
| 2 · Carla Ramirez — individual client | Designed, awaiting go-ahead |
| 3 · Marcus Webb — review manager | Not started |
| 4 · Theo Lindqvist — seasonal staff | Not started |
| 5 · Priya's own return — dual hat | Not started |
| 6 · Dana / Rosa — admin & business owner | Not started |
| `/demo` → persona front door | Blocked until roles 2–6 exist |

---

# Role 1 scenario — Ramirez, Tuesday 7 April, 09:00

## The problem this revision fixes

The seeded "before" state and the actions Priya takes overlapped and
contradicted each other. Line 3a already had an open, overdue question out with
Carla — and the queue still offered **Ask Carla** as though it were fresh. The
conversation panel was right; the action bar was ignoring it.

The rule that resolves it:

> **The conversation panel always shows the full history. The action bar reads
> that history and offers what is actually left to do.**

## Backstory — true before Priya opens the app

| When | What happened |
|---|---|
| 22 Mar | Engagement letter signed, return opened |
| 26 Mar | Priya asks Carla for the 2025 K-1 |
| 27 Mar | Carla uploads the **2024** K-1 by mistake; Priya explains |
| 29 Mar | Priya asks Carla **which 1099-DIV is final**; due 3 Apr |
| 30 Mar | Carla: *"Will do — I think the second came after they fixed something"* |
| 30 Mar | Document collection completes |
| **3 Apr** | **The 1099-DIV question goes overdue.** Still no answer |
| 4 Mar | Extraction ran against the documents held at that point |
| 5 Apr | Carla uploads the **amended K-1** → line 8's trace goes stale |
| 6 Apr | Priya notes internally to Marcus: re-run before review. Marcus: *hold the QBI approval until that settles* |
| 6 Apr | Return enters Preparation |
| **7 Apr** | Priya opens Meridian. Deadline in 8 days. |

## Opening state

**8 exceptions: 7 need her, 1 already waiting on Carla.** The header reads
`7 need you · 1 waiting on Carla · 0 cleared`.

| # | Line | Opening state | Why it is what it is | Her move |
|---|---|---|---|---|
| 1 | 2b Taxable interest | open · unverified | §103 exclusion applied, medium confidence | **Accept** |
| 2 | 3a Qualified dividends | **waiting** · conflict | Asked 29 Mar, overdue 4 days | **Chase** or **Decide anyway** |
| 3 | 3b Ordinary dividends | open · unverified | Rests on the same 1099-DIV question | **Accept** |
| 4 | 7 Capital gain | open · unverified | 148 lots, 6 non-covered | **Accept** |
| 5 | 8 Schedule 1 income | open · **stale** | Amended K-1 landed after extraction | **Re-run** → **Accept** |
| 6 | 13 QBI deduction | open · needs-approval | Marcus is holding it until the K-1 settles | *(becomes recompute)* → **Send to Marcus** |
| 7 | 19 Child tax credit | open · needs-approval | Rests on the client's attestation | **Send to Marcus** |
| 8 | 23 Self-employment tax | open · unverified | No expenses claimed against the consulting income | **Ask Carla** *(fresh)* |

Two distinct client states are deliberately present: one question already out
and late (2), one she raises herself (8). Without both, the product only ever
shows half of the collaboration model.

## Action semantics

| Action | Available when | What it does | Advances? |
|---|---|---|---|
| **Accept** | no open request | verified, by her initials | yes |
| **Correct** | always | overridden; judgement-bearing dependents flagged | yes |
| **Ask Carla** | **no** open request on this line | mints thread + request + blocking task; → waiting | yes |
| **Chase Carla** | an open request **exists** | appends a reminder to the *same* thread, keeps the anchor | yes |
| **Decide anyway** | an open request exists | sets the value, withdraws the request with a note, closes the task | yes |
| **Re-run extraction** | source superseded | re-extracts, shows old → new, closes the internal task | **no — stays** |
| **Recompute** | flagged by an upstream change | recalculates, shows old → new | **no — stays** |
| **Send to Marcus** | needs-approval, and viewer cannot approve | escalates | yes |

Re-run and recompute do not advance. They are not decisions — they *produce*
the figure the decision will be made on, so the preparer has to see the result.
Auto-advancing there was the bug.

## Cascade rules

- **Derived lines recompute silently.** A total that adds up its own inputs
  needs no human. Lines 9, 11, 14, 15, 16, 18, 22, 24, 33, 34, 35a re-total
  automatically, so the return never displays arithmetic that disagrees with
  itself. Line 16 runs the real MFJ bracket table.
- **Judgement-bearing lines are flagged, never silently changed.** Only
  `ai-unverified`, `needs-approval` and `conflict` lines get a **Recompute**
  button. Line 13 is the case: Marcus is holding it, so it must not move on its
  own.

Worked through: re-running line 8 takes it from $44,200 to $45,550, which flags
line 13; recomputing line 13 takes QBI from $8,840 to $9,110; every total below
re-runs silently, and the refund moves from **$6,364 to $6,127**.

## AI cards must resolve

An AI card describes a condition. When an action resolves that condition the
card has to change, or the preparer is reading a warning about something that
is no longer true.

| Line | Before | After |
|---|---|---|
| 8 | *warning* — one source has been replaced | *resolved* — re-extracted, Box 2 moved 21,800 → 23,150, consulting half unchanged |
| 13 | *recommendation* — $8,840 on the pre-amendment figures | *resolved* — recomputed to $9,110; Marcus asked to hold this, send it to him |

---

## Shipped

1. ✅ Line 3a opens in **waiting**, derived from the open client request rather than hard-coded; the fresh-ask showcase is line 23
2. ✅ Action bar reads open requests → **Chase** / **Decide anyway** replace **Ask**
3. ✅ Re-run and recompute **stay put** and acknowledge
4. ✅ **Recompute** is a real calculation
5. ✅ Post-action **AI cards** replace resolved ones
6. ✅ **Silent cascade** for derived lines, with the real MFJ bracket table
7. ✅ Re-run closes the internal task Marcus and Priya agreed on
8. ✅ Header counts split `need you` from `waiting`
9. ✅ `DECISIONS.md` and `VIDEO-SCRIPT.md` updated

Verified end to end by driving the browser: the header opens at
`7 need you · 1 waiting · 0 cleared`, and re-running line 8 then recomputing
line 13 moves the return exactly as specced.

| Line | Before | After |
|---|---|---|
| 8 Schedule 1 income | $44,200 | **$45,550** |
| 9 Total income | $156,030 | $157,380 |
| 11 AGI | $152,530 | $153,880 |
| 13 QBI deduction | $8,840 | **$9,110** |
| 15 Taxable income | $113,690 | $114,770 |
| 16 Tax *(bracket table)* | $14,840 | $15,077 |
| 24 Total tax | $16,004 | $16,241 |
| 35a **Refund** | $6,364 | **$6,127** |

## Fixed after walking it through

- The queue skipped exceptions already parked with the client, so accepting #1
  jumped to #3. It now advances through everything unsettled.
- Accepting a re-extracted figure brought the stale warning back, because
  re-runs and decisions shared one slot. They are now separate: decisions
  replace one another, facts accumulate.
- "Not yet checked" no longer sits beside "Verified by PR", and a resolved card
  no longer repeats reasoning about a problem already dealt with.
- Finishing the last exception wrapped back to the first unsettled line instead
  of the finish line. The walk is forward-only now.
- The header's blocker chip never changed, because `deriveStatus` could only add
  tasks to the seeded set, never see them completed. It takes the live list now:
  `2 open · 1 overdue` becomes `1 open · 1 overdue` once the re-run closes the
  K-1 task.
- The opening count read 7, not 8. A line parked with the client is still an
  exception — you can chase it — and 8 is what the priority score is built on.

## Next

Role 2 — Carla Ramirez, individual client. Designed, awaiting go-ahead.
