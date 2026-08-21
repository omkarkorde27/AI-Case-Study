# Walkthrough script

Target: **9–11 minutes.** A screen recording with narration is what the brief
asks for — no editing required.

> **Status:** Roles 1 (Priya, preparer) and 2 (Owen and Carla, clients) are
> built. Roles 3–6 follow, and this script grows with them.

Set up before you record:
- Browser at **1680 × 1000** or wider (the side-by-side evidence pane needs ≥1024px, the form view ≥1280px)
- Run `npm run build && npm start`, not `npm run dev` — the dev overlay badge sits over the bottom-left nav
- Open a fresh tab: work is held per-tab, so a new tab is a clean slate
- Persona: **Priya Raman** (the default)

Say the numbers out loud where they appear. It is what makes the traceability land.

---

### 0:00 — What this is (30s)

> "Meridian is a client-and-CPA tax platform built from scratch for this case
> study. It covers all ten challenges as one product rather than ten demos.
>
> The thing I'd point at first is how it's organised. A tax platform is easy to
> build around nouns — returns, documents, messages, status — and then it needs
> a manual. This one is organised around work: you open it with a job, you get a
> worklist with a finish line, and navigation is what's left over.
>
> Everything you'll see is a working interface. The AI is a stub returning
> pre-written JSON, there's no OCR, and the documents are rendered React
> components rather than parsed files. I'll be specific about that as we go."

---

### 0:30 — Challenge 07 · Today (75s)
**`/firm`**

- > "It's 7 April. The filing deadline is eight days out. This doesn't open on a
  > dashboard — it opens on a sentence: **four returns need you today**."
- Point out that **Start here** names a client and an action — *Clear 8
  exceptions* — and every row in the book below does the same.
  - > "'Preparation, waiting on Priya' describes a state. 'Clear 8 exceptions' is
    > something you can press."
- Open the **score chip** on Ramirez. Read the terms aloud.
  - > "That's real scoring logic over the mock dataset, and every row explains its
    > own rank. I found two bugs in it just by using it — this return was being
    > penalised as 'waiting on the client' while I had eight things I could do on
    > it that morning."
- Note **24 returns need your time overall** versus four today.
  - > "An earlier version headlined thirty-seven. True, and useless — nobody works
    > thirty-seven returns in a day."

---

### 1:45 — The return brief (30s)
Click **Start here → Ramirez**, but first press **Overview**.

- > "You used to land on thirty-three form lines. Now you land on an answer:
  > twenty-five of thirty-three lines are settled, eight still carry a question,
  > two things are blocking, one of them four days late. One button."
- The 412 documents are a tile down here, not the opening move.

---

### 2:15 — Challenges 01, 08, 10 · The exception queue (4m) ← **the centrepiece**
Press **Clear 8 exceptions**.

**Exception 1 — line 2b, a transformation**
- > "One decision at a time, with a progress bar and a finish line. The line, where
  > the number came from, what the AI claims and what it couldn't check, and the
  > source document beside it with the exact box ringed."
- Note the derivation names the *rule*: `Box 1 − §103 municipal exclusion`.
- Read the **Not verified** line aloud.
  - > "That's the part almost nobody builds. A system that admits what it didn't
    > check earns the benefit of the doubt on what it did."
- **Accept as correct** → counter moves, auto-advance.

**Exception 2 — line 3a, already out with the client**
- > "This one I've already asked about. Nine days ago, and the answer went overdue
  > four days back — you can see the whole thread right here on the card."
- Point at the banner and the actions: **Chase Carla**, **Decide: use $2,100**,
  **Decide: use $2,340**.
  - > "There's no 'Ask' button, because asking again would split the thread. The
    > action bar reads the history the card is already showing. I can chase her —
    > which appends to the same conversation — or settle it on the corrected form
    > and withdraw the question."
- Press **Chase Carla**, send the reminder.

**Exception 5 — line 8, the stale source** ← **the most important minute**
- > "This told me the source had changed and then offered me Accept or Correct.
  > Useless — I can't accept a number I know is out of date, and I can't correct
  > it without seeing the new document."
- Point at the **conversation panel**: Carla already uploaded the amended K-1.
- Press **Re-run extraction against the amended document**.
  - It stays put. Evidence swaps to the amended K-1, Box 2 now `23,150`.
  - Value reads `$44,200 → $45,550`, with the substitution struck through in the chain.
  - The AI warning is replaced by *"Re-extracted — Box 2 moved from $21,800 to
    $23,150. The other source is unchanged."*
  - > "It doesn't throw me to the next exception, because re-running isn't a
    > decision — it produces the figure I'm about to decide on."
- **Accept $45,550**.

**Exception 6 — line 13, the cascade**
- > "Marcus asked to hold the QBI deduction until the K-1 settled. It just did, so
  > this is flagged — not moved, because a reviewer is holding it."
- Press **Recompute this line**. `$8,840 → $9,110`, and the card now reads
  *"Marcus asked to hold this until the amended document settled. It has — send it to them."*
- **Send to Marcus for approval.**

**Exception 8 — line 23, a question I raise myself**
- > "And here's the other half of the collaboration model — a question I'm raising,
  > not one already out. The AI's own uncertainty is that no expenses have been
  > claimed against this consulting income, which is exactly the thing to ask."
- **Ask Carla** → the composer pre-fills, anchored to the 1099-NEC.
  - > "Sending this creates the thread, the request and a blocking task at once.
    > I'm not going to an inbox to do it — I'm asking from the number I'm stuck on."

**Then switch to Form view for ten seconds.**
- > "And because two figures moved, the whole return re-totalled itself. Total
  > income, AGI, taxable income, the tax line off the real bracket table — and the
  > refund went from $6,364 to $6,127. Totals that add up their own inputs don't
  > need me to press a button; the ones carrying judgement never move without me."

---

### 5:45 — Challenge 06 · The finish line and the gate (60s)
Clear the rest.

- > "Seven of eight cleared. One question still with Carla."
- Read the gate aloud: *"Not ready for review — a reviewer cannot sign off on
  figures that may still change."*
  - > "That's a domain rule, not a UI opinion. Firms hold a return in preparation
    > until the open-items list is clear, because reviewing an incomplete return
    > burns the reviewer's pass and guarantees rework. It's overridable in one
    > click with the reason recorded, because immaterial items do get waived — and
    > a system that can't be overridden gets worked around instead."
- Override, **Send to Marcus**. Then point at **Up next: Hollis, Rafael**.
  - > "Finishing one return hands you the next. That's the seam where a day
    > becomes a workflow instead of a series of separate visits."

---

### 6:45 — Everything stayed in sync (60s)
Walk the tabs without narrating much — let them speak.

- **Status** — stage advanced to Internal review, *7 of 8 cleared, 1 with the
  client*, the new blocking task, thirteen recorded events, and the client panel
  beside it saying *"One thing we need from you"*.
  - > "Both panels come from the same function. Status is derived — stage, owner,
    > blockers — never typed, so it can't drift."
- **Questions** — the thing I asked from the queue is here under *Asked during review*.
- **Documents** — the amended K-1 marked **Re-extracted**, the original **Superseded**.
- **Overview** — progress bar, activity trail.

---

### 7:45 — Challenges 08 and 09 (75s)

- **`/design-system`**
  - > "Every data point in the app renders through one component. Consistency is
    > structural — you can't show a value in a way the system doesn't define."
  - Walk the nine states; note **two axes kept apart** — state is what you can do,
    provenance is where it came from.
- **Documents tab** → scroll the **412**. Hit **Exceptions only** → ~19.
  - > "The complexity is all still there. The job wasn't to reduce it, it was to
    > make it navigable."

---

### 8:45 — Challenges 03, 04, 02 · the client's side (2m 45s)

**Owen — first login.** `/demo` → *Replay client first run* (this lands you on
his home as Owen).
- > "A brand-new client. One card, one action, one accent colour on the page. The
  > menu isn't hidden — every locked item says why it's locked, because hiding
  > things makes people hunt for what they half-remember seeing."
- Point at **Getting set up · 1 of 4 done**.
  - > "And one card at a time only reads as progress if you can see the whole. He
    > arrives with something already behind him — the engagement letter he signed
    > before logging in."
- **Upload it** → **Choose a file**. *Pause here.*
  - > "It confirms by showing the form back. You can't tell whether
    > `w2-final-2.pdf` was the right file. You can tell instantly whether this is
    > your W-2 — and it's the first time the product shows it can read, rather
    > than saying so."
- **Send to Priya** → back on Home.
  - > "Wages seventy-one four, tax withheld eight-five-six-eight — read back to
    > him in her own words. Two of four done, and beat three has appeared."
- **Questions** → answer the open ones. Land on the last one.
  - > "Three seeded states, and each does work. The interest question is already
    > filled in from his signup form. This one is answered *and still not
    > finished* — he said his mother lived with him, Priya needs the number of
    > months. That state exists in every real practice and almost no
    > questionnaire admits to it."
- **Send to Priya**. Home again.
  - > "And there's the fourth beat — which didn't exist a moment ago. It exists
    > because he said Harbourline pays him interest. The checklist grew out of
    > what he told us."
- Upload the 1099-INT → **Documents**, then **Your return**.
  - > "Everything he sent, everything we're still waiting for, and both of his
    > forms marked *read*. And his return: seventy-one four plus two-fourteen,
    > refund eleven ninety-nine. The last beat pays off the first — every figure
    > traces back to a box on a document he uploaded ten minutes ago."

**Carla — one thing outstanding.** Switch persona to **Carla Ramirez**.
- > "*Priya is waiting on one answer from you.* Not a dashboard — a client doesn't
  > have the question a dashboard answers."
- Open it. Pause on this screen.
  - > "This is the challenge-four fix. Answering used to mean messages, then the
    > document, then the questionnaire, then back. Four surfaces for one question.
    > Here it's the question, the evidence, the answer and the conversation on one
    > screen. She never navigates to answer."
  - > "And look at how the disagreement is put. Priya sees a conflict between two
    > extractions. Carla sees two statements from her broker with the figure that
    > differs ringed on both, and picks the one that's final. Same data, the only
    > framing she can act on."
- Pick **the corrected statement** → **Send to Priya**. Back to home:
  *"We're preparing your return."*

**Now switch back to Priya** and open line 3a.
- > "It's back on her plate — not cleared. Carla's answer is evidence; entering
  > the number is still the preparer's call. Her choice is quoted at the top and
  > promoted to the primary button."
- Point at the header: blocking has dropped from two to one.
  - > "That's the loop closing. One action on the client's side moved her home
    > page, this queue, the status screen, the questions tab and the messages list
    > — because they all read the same graph."

---

### 11:30 — Challenge 04 and close (60s)

- Back in the review form view: open a document, then a thread from it. Watch the
  **breadcrumb** build; **Escape** pops one level.
- **Copy the URL. New tab. Paste.**
  - > "Same field, same document, same region highlighted, same two overlays. That
    > turns 'we preserve context' from a claim into something you can check in ten
    > seconds."
- Close:
  > "Underneath it is one seeded object graph and one typed pointer — threads,
  > tasks, AI evidence and navigation all resolve the same way, which is why ten
  > challenges cost far less than ten demos. What's real versus simulated is in
  > the README."

---

## If you only have four minutes

Today (0:30) → line 3a, **already asked** (2:15) → the **stale K-1 re-run** and
the **cascade** (3:00) → **Owen's four beats, compressed to the W-2 and the
question that raises the next request** (8:45) → **Carla answering and it landing
back on Priya** → **Marcus sending line 13 back, then releasing for
signature** (11:30) → close.

The re-run, the cascade, the checklist growing from an answer, the client loop
closing, and the reviewer sending a line back are the five moments that show
this is a workflow rather than a set of screens. Do not cut them.
