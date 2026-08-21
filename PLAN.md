# Meridian — living plan

Status of the build, the scenario each role plays out, and what is still to do.
Updated as each role ships. `DECISIONS.md` records *why* a shipped thing is the
way it is; this file records *what happens next*.

| Role | Status |
|---|---|
| 1 · Priya Raman — senior preparer | **Built, scenario complete** |
| 2 · The individual client — Owen and Carla | **Built** |
| 3 · Marcus Webb — review manager | Not started |
| 4 · Theo Lindqvist — seasonal staff | Not started |
| 5 · Priya's own return — dual hat | Not started |
| 6 · Dana / Rosa — admin & business owner | Not started |
| `/demo` → persona front door | Blocked until roles 2–6 exist |


---

# What Role 1 got wrong

Written down because the same mistakes are available in every role that follows.
Each one cost a round trip, and all of them were avoidable at design time.

### 1. Built capabilities instead of a workflow
The first cut was organised around nouns — Dashboard, Returns, Messages; Review,
Documents, Status. Ten challenges were all covered and the product was unusable,
because navigating it required already knowing it. **The `/demo` page was the
tell**: I had built a map because the territory did not explain itself.

### 2. Authored the data and the actions separately
Line 3a had an overdue question out with Carla, and the queue offered *Ask
Carla*. Both halves were individually sensible; nobody had written the timeline
that connects them, so they contradicted each other on screen.

### 3. Designed states without designing their exits
The stale K-1 told the preparer something was wrong and then offered only Accept
or Correct — neither of which she could honestly do. A state with no action that
resolves it is a dead end wearing a status chip.

### 4. Let uniformity lapse where generation took over
Four of eight exceptions had no evidence at all, because I hand-authored the
narrative-critical ones and let the rest fall out of generic generation without
checking that the surface still held.

### 5. Modelled session work as "additions" twice
- `deriveStatus` took *extra* tasks and appended them, so it could never see a
  seeded task **closed** — the header read "2 open · 1 overdue" forever.
- Re-runs and decisions shared one slot, so accepting a re-extracted figure
  **erased the fact that it had been re-extracted** and the stale warning
  returned.

Both are the same error: a session that can only add, when it can also close,
supersede and withdraw.

### 6. Made every button advance
Re-run and recompute threw the user to the next exception. They are not
decisions — they *produce* the figure the decision is made on.

### 7. Shipped the affordance before the behaviour
**Recompute did not recompute.** It cleared a flag. The button existed to satisfy
the flag rather than to do the job.

### 8. Treated fields as records rather than a computation graph
After a re-run, line 8 changed and line 9 did not. The return displayed
arithmetic that disagreed with itself.

### 9. Let one number have two definitions
The header said 7 exceptions; the priority score said 8. Two places counted the
same thing with different rules.

### 10. Tuned the data for volume without reading the story it told
"37 returns need you today", nine open exceptions on every generated return, and
a date in mid-March where an individual 1040 is correctly not urgent — so the
richest return in the dataset sank to rank 40.

### 11. Reported a fix as done without confirming the edit landed
A string replacement silently did not match, and I checked that the label still
existed rather than that the guard had appeared.

---

# Rules carried into Role 2

| # | Rule | Guards against |
|---|---|---|
| R1 | **Timeline before screens.** Every seeded fact gets a date and a reason, written down first. | 2 |
| R2 | **Every state names its exit.** No state ships without the action that resolves it. | 3 |
| R3 | **Uniformity is checked per surface, item by item.** | 4 |
| R4 | **Session work is a layer that can close and withdraw, not only add.** Functions take the merged result. | 5 |
| R5 | **Facts accumulate; decisions replace.** Never one slot. | 5 |
| R6 | **Only decisions advance.** Anything that produces a value stays put and acknowledges. | 6 |
| R7 | **One number, one definition, one function.** | 9 |
| R8 | **Cross-surface sync is in the definition of done**, enumerated per action before building. | 5, 8 |
| R9 | **Read the story the seeded data tells**, not only its volume. | 10 |
| R10 | **Assert that an edit landed**; re-verify in the browser after every fix. | 11 |
| R11 | **Compute, do not restate.** If two figures are related, one derives from the other. | 8 |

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

Role 3 — Marcus Webb, review manager. Not started.
---

# Role 2 scenario — the individual client

Two sittings of the same role, because "client" means two genuinely different
people: one who has never seen the product, and one who has an overdue question.

| | Who | Return | Challenge |
|---|---|---|---|
| **2a** | **Owen Hollis** — brand-new client | `r_0007`, Intake, 1 document | **03** Where to start |
| **2b** | **Carla Ramirez** — returning, one thing outstanding | `r_0142`, Preparation | **04**, **06**, client side of **02** |

---

## R1 · The timeline, written first

Everything Carla can see, dated, and each fact traceable to something that
already exists in the seeded world.

| When | What happened | Visible to her? |
|---|---|---|
| 22 Mar | Signed the engagement letter | yes |
| 26 Mar | Priya asked for the 2025 K-1 | yes — thread |
| 27 Mar | She uploaded the **2024** one by mistake; Priya explained | yes |
| 29 Mar | Priya asked **which 1099-DIV is final**, due 3 Apr | yes — the open request |
| 30 Mar | She replied *"Will do"* | yes |
| **3 Apr** | **That question went overdue** | yes, softly |
| 5 Apr | She uploaded the amended K-1 → that request fulfilled | yes |
| 6 Apr | Priya and Marcus discussed re-running extraction | **no — internal** |
| **7 Apr** | Priya chased her. **She opens Meridian.** | yes |

**Her job:** answer the 1099-DIV question, and know she is not holding things up.

She opens with **exactly one thing outstanding** (R9). Not five — a client with a
list is a client who closes the tab.

---

## R2 · Every state, and the way out of it

| State | What she sees | Exit |
|---|---|---|
| Open request | *"Your preparer is waiting on one answer"* | **Answer it** |
| Overdue request | Same, acknowledged without scolding | **Answer it** |
| Answered, nothing left | *"Nothing needed from you"* + where the return is | none — that is the point |
| Wants to ask something | Reply on the thread it belongs to | **Send** |
| Cannot answer yet | *"I need to check"* → nudges the due date | **Defer** |
| First run *(2a)* | One card, one action | **Do it** |

The last one matters: a client who cannot answer today currently has no honest
move except silence, which is exactly what produces overdue requests.

---

## 2b · The flow

**1 · Landing — one thing, not a dashboard**
*"Kestrel and Vantage are sorted. Priya is waiting on one answer from you."*
Plus, in plain language, where the return is. → **C06**

**2 · The open item — the challenge 04 fix**
Answering today means Messages → find the thread → open the document →
questionnaire → back. Instead, **one view** holding the question, the evidence,
the answer control, and the conversation. She never navigates to answer.

The answer control is shaped by what is being asked (R3 — every request kind has
one, no exceptions):

| Request kind | Control |
|---|---|
| Choose between documents | **The two statements side by side, "This one is final"** |
| Open question | Text, with Yes / No / Not sure shortcuts |
| Upload | Drop zone (simulated) |
| Approve | Approve / Query |

The 1099-DIV case is the one worth building carefully. Priya sees a *conflict
between two extractions*. Carla should see **two statements from her broker**,
and pick the one that is final. Same underlying disagreement, expressed in the
only terms she can act on.

**3 · Answering closes the loop — R8, enumerated**

| Surface | Changes to |
|---|---|
| Her home | "Nothing needed from you" |
| Her messages | Her reply on the thread; request fulfilled |
| Firm — Today row | Ramirez drops out of *Waiting on others* |
| Firm — exception queue | Line 3a goes **waiting → open**, with her answer attached |
| Firm — status | Blocker closes; "Waiting on Carla" clears |
| Firm — questions tab | Request leaves *Asked during review* |

**Her answer is a fact, not a decision (R5).** It does not clear Priya's
exception — it hands it back with evidence attached, because entering the number
is still Priya's call. That is also what makes the two roles feel like one
product rather than two apps sharing a database.

**4 · Her return, in her terms** — **C08/C10, client side**
Almost nothing is editable, and the interface says *why* rather than grey-ing
out. AI provenance reads *"checked by your preparer"* — a confidence score is
information she cannot act on. → same `<Value>` primitive, client vocabulary.

**5 · Nothing outstanding** — the four-phase rail, plain language, and an
explicit *"we will message you when we need you"*. The correct end of a client's
session is having nothing to do.

---

## 2a · Owen, first run — the four-beat spine

The brief asks for this one literally: *"Hardcode a sample new-client account
with a few tasks, documents, and questionnaire items in various states, and
build the real onboarding flow around that fake data."* The account is
`lib/seed/onboarding.ts`; the flow is what the four beats do to each other.

| # | Beat | State at seed | What finishing it produces |
|---|---|---|---|
| 1 | Sign your engagement letter | **task done**, document on file | the rail opens with something already behind him |
| 2 | Upload your 2025 W-2 | **task open**, due in 7 days | the W-2 joins the return · Priya reads it back · beat 3 raised |
| 3 | Answer six questions | **locked** — "we ask these once your W-2 is in" | answers sent · Priya's reply raises beat 4 |
| 4 | Upload the 1099-INT | **not yet raised** | the return leaves Documents for Preparation |

The questionnaire carries the three states the brief asks for, and each one does
work rather than decorating the list:

- **answered** — *"Did any bank pay you interest?" → "Yes — Harbourline Savings,
  from your signup form."* This is what justifies beat 4 existing at all.
- **unanswered** — four ordinary questions.
- **needs-followup** — *"Yes, my mother, for part of the year"* with Priya's own
  note: she needs the number of months. Answered and still not finished is the
  state that exists in practice and that most questionnaires pretend does not.

**One beat completing is one event, not four.** The document goes on file, the
task closes, both halves of the exchange land in the thread, and the next task is
raised — in one action, because splitting them is how a client ends up with a
closed task and a preparer who was never told.

**No step counter anywhere.** A step is done because its task is closed, current
because it is the first that is not, upcoming because the task that would make it
current has not been raised. A counter plus a task list is two facts that can
disagree, and the client's screen would then be arguing with the firm's.

**Every surface moves with him.**

| Surface | Before beat 2 | After beat 4 |
|---|---|---|
| Home | one card · "1 of 4 done" | *"We're preparing your return"* |
| Documents | *locked — "unlocks once your W-2 is in"* | 3 on file, W-2 and 1099-INT marked **Read** |
| Questions | *locked* | 6 of 6, sent |
| Messages | Priya's welcome | the welcome, his two uploads, her three replies |
| Your return | *locked — "opens when Priya starts preparing"* | refund **$1,199**, every line traced to his own boxes |
| Firm side | Intake · waiting on Owen · 1 open | Preparation · waiting on Priya · 3 documents |

**The payoff is the arithmetic.** His W-2 says $71,400 and his 1099-INT says
$214; his return says total income $71,614 and a refund of $1,199. Authoring
that return by hand costs almost nothing and is the only way the last beat pays
off the first — a generated 1040 would have quietly contradicted his own W-2.

---

## R7 · One definition per number

`clientOpenItems(returnId, userId)` is the single source for: the count on her
home, the wording of the status subhead, the badge in her nav, and the firm's
"waiting on client". Nothing counts client work anywhere else.

## R11 · Nothing restated

Her progress rail, her headline and her subhead all derive from the same
`deriveStatus` the firm reads. No parallel client status model.

---

## Shipped

Both sittings verified by driving the browser end to end.

- **Owen** — *"Let's get your 2025 return started"* → the four beats, each one
  raising the next → every tab moving with him → *"We're preparing your return"*
  and a return that reads back the figures he uploaded.
- **Carla** — *"Priya is waiting on one answer from you"* → the composite item
  → picks the corrected statement → *"We're preparing your return"*.
- **Firm side** — line 3a un-parks, the card reads *"Carla answered…"*, her
  choice becomes the primary button, blocking drops from 2 to 1, the questions
  tab clears, and the thread appears in Priya's messages.

### What the second pass at Owen hit

The first version of the first run had one real action and then a cliff: the
questionnaire recorded answers and said nothing, so a client who finished it had
no way to know whether they were done, and Messages kept quoting the welcome
message forever.

1. **Messages read the seeded world directly, not the work layer.** The home
   screen quoted Priya's latest reply while the inbox one click away still
   showed the welcome message — two surfaces disagreeing about a conversation
   they were both supposed to be showing. The firm's document lists had the same
   shape of bug: a document the client uploaded a minute ago was on his screen
   and missing from hers. *Same lesson as the hydration race: when a bug is a
   class, grep for the other instances.* Every list of documents and threads now
   goes through the work layer.
2. **An upload was being asked a question.** The item screen offered *"Your
   answer — Yes / No / I'm not sure"* under a document request, which is the
   interface asking something it does not want to know. Uploads now confirm by
   showing the form back — a client cannot tell whether `w2-final(2).pdf` was the
   right file, but can tell instantly whether the page in front of them is their
   W-2.
3. **A client persona was wearing the personal-return band.** Left over from a
   firm persona, it greeted a brand-new client with "welcome back to your
   personal return" — two wrong things at once.
4. **The client return page taught its legend with invented numbers** — $96,600
   on a return whose largest figure is $71,400. Examples are drawn from the
   return actually on screen now, and states the return does not use are left
   out rather than illustrated with a figure that is not there.
5. **Owen's preparer was drawn by the RNG** while every line of his onboarding
   copy names Priya. Pinned.

### Three things the first pass at Role 2 hit

1. **The session store had the same hydration/save race as the work store** —
   fixed in one place and not the other, so a `?as=` persona silently reverted
   on the first click. *Lesson: when a bug is a class rather than an instance,
   grep for the other instances.*
2. **A missing item rendered the success screen**, telling a client they had
   done something they had not. Absent and done are different states.
3. **One question produced two items** — a request and the task tracking it.
   Deduped by anchor, not by string similarity.

## What was built

| | |
|---|---|
| Rework | `/client` → the "one thing" framing |
| **New** | `/client/item/[requestId]` — the composite open-item view |
| **New** | `answerRequest` / `deferRequest` in the work layer, with the full cross-surface propagation above |
| Rework | Client return summary with client-vocabulary `<Value>` |
| **New** | `lib/seed/onboarding.ts` — the whole hardcoded new-client account in one file |
| **New** | `lib/work/onboarding.ts` — the spine, derived from tasks rather than stored |
| **New** | `completeStep` in the work layer: file the document, close the task, reply, raise the next |
| **New** | Owen's hand-authored 1040, so his return reads back his own documents |
| Rework | `/client/documents` — what we hold **and** what we are still waiting for |
| Rework | `/client/questions` — three seeded states, and an ending |
| Verify | The six-surface checklist, driven in the browser, before I call it done |

## Deliberately out of scope

Client sign-off and e-file. Those belong to a return in `client-signoff`, which
is a later stage than Ramirez is in — pulling them forward would mean inventing a
second scenario to hold them. They land with Role 3 (Marcus) when the return
actually reaches that gate.

