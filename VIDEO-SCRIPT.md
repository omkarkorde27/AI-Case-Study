# Walkthrough script

Target: **~10 minutes.** A simple screen recording with narration is what the
brief asks for — no editing required. Timings below are cumulative and add up;
if you need to come in under eight, cut the two beats marked *optional*.

Set up before you hit record:
- Browser at **1680 × 1000** or wider (the side-by-side rail needs ≥1280px)
- Run `npm run build && npm start`, not `npm run dev` — the dev overlay badge
  sits over the bottom-left nav
- Open `/demo` in a second tab; every link below is one click from there
- **Start from a clean session** — *Reset everything* on `/demo`. Two beats
  below depend on the world being where the seed put it: the arrival at 1:30,
  and the first-run flow at 9:45
- Persona: **Priya Raman**

Say the numbers out loud where they appear — it is what makes the traceability
land.

---

### 0:00 — What this is (30s)

> "Meridian is a client-and-CPA tax platform built from scratch for this case
> study. It covers all ten challenges as one product rather than ten demos,
> because several of them — navigation between connected objects, one shell
> across six roles — aren't provable unless the others exist to navigate
> between.
>
> Everything you'll see is a working interface. The AI is a stub returning
> pre-written JSON, there's no OCR, and the documents are rendered React
> components, not parsed files. I'll be specific about that as we go."

---

### 0:30 — Challenge 07 · The dashboard (60s)
**`/firm`**

- "The landing page answers one question, so the top of it is one answer" —
  point at **Start here**.
- Open the **score chip** on the top row. *"Deadline in 8 days +27. Eight
  exceptions to clear +48. You're the bottleneck +25. Large return, 412
  documents +13. One overdue request +10."*
- > "That's real scoring logic over the mock dataset, and every row can explain
  > its own rank. A ranked machine output that can't explain itself is one people
  > quietly stop trusting."
- Flick through the buckets. Note **320 returns**, virtualised.
- Switch persona to **Marcus Webb** → *Whole firm* → *By assignee*. Point at a
  bottleneck warning. *"Same data, different aggregation."*

---

### 1:30 — Two people's screens, connected (30s) ← **cheap, and it lands**

Do this now while you are still on Marcus's dashboard, because it needs his
"before" on screen. **Set it up before you record** (see below) so the only thing
that happens on camera is one press.

> **Before recording, in this order:** open `/firm` as **Marcus** — that is what
> plans his day and fixes the "before" — then as **Priya**, walk
> `/firm/returns/r_0142/review` to the end of the queue with *Accept as correct*
> and stop on the finish screen **without** sending. Stay in the same tab
> throughout — this session's work lives there, and a fresh tab starts the world
> over.

- As **Marcus**, read the headline: *"4 returns left today."* Ramirez is nowhere
  in it, even though it is the biggest return in the firm.
- Persona → **Priya** → the finish screen you left → **Send to Marcus for
  review**.
- Persona → **Marcus** → `/firm`.
  - > "Five now, and Ramirez is the thing he starts with — marked *new since you
    > started*, with *1 arrived since* beside the count."
  - > "Today's list is planned once and never refills: clearing something takes
    > it off and leaves it off, or the number could never move. But a return
    > that wasn't his to act on this morning and is now didn't climb a ranking —
    > it landed on his desk. Refilling and arriving are different things, and
    > the plan remembers enough to tell them apart."

---

### 2:00 — Challenge 01 · Traceability (2m 30s) ← **the centrepiece, take your time**
**`/firm/returns/r_0142/review`** → **Form** (the switcher, top right of the tabs)

0. **The table first.** *"Line, description, amount, state — and the state reads
   down the column rather than beside each number, because the question is
   'which of these forty-seven still needs a person', not 'what is this one'."*
   Hit **Needs a person · 7**. *"Every filter is in the URL, so a filtered
   reading of a return is a link you can send."* Back to **All lines**.
1. **The two-source sum.** Click **line 1a, $96,600**.
   - Trace panel: `W-2 Acme $84,200 + W-2 Beta $12,400`.
   - Click the Acme source → *"It jumps to the box, not the page."*
2. **A transformation, not a copy.** Click **line 2b, $840**.
   - `1099-INT Box 1 $1,180 − §103 municipal exclusion $340`.
   - > "It doesn't just say 'extracted'. It names the rule."
3. **The conflict.** Click **line 3a**.
   - > "Two 1099-DIVs from the same payer disagree. The field is empty. Picking
     > one silently is the failure mode here — the moment the software guesses
     > without saying so, the CPA has to re-derive everything anyway."
4. **The broken chain.** Click **line 25a, $16,368**.
   - `$15,468 → $16,368`, Priya Raman, corrected W-2c.
   - > "An audit trail that hides human intervention is worse than none."
5. **The stale trace.** Click **line 8**.
   - > "An amended K-1 landed two days ago. Rather than silently re-extracting,
     > it flags the trace as stale."
6. **No source at all.** Click **line 4b** — client-attested, no document.
7. **Drag the divider** between the table and the trace. *"Both halves are the
   work, so both are resizable. Widening the document to compare two figures and
   widening the list to scan thirty lines are different jobs."*

---

### 4:30 — Challenge 10 · Trustworthy AI (90s)
Still on **line 3a**.

- > "Confidence shows as a band, not 0.42. A raw score asks the reader to invent
  > a threshold; a band states the one the product already uses."
- Read the **Not verified** line aloud.
  - > "This is the part almost nobody builds. A system that admits what it
    > didn't check earns the benefit of the doubt on what it did."
- Hit **Show score, model, alternatives** → exact score, model name, both
  candidate values with reasoning.
- Go to **line 13** (QBI, needs approval). Double-click the value, change it.
  - No modal. Field becomes `overridden` with undo.
  - Scroll to **line 14** → **Needs recompute**.
  - > "Dependents flag rather than silently changing. A number moving on its own
    > while you're reading somewhere else is the fastest way to lose trust."

---

### 6:00 — Challenge 08 · The affordance system (45s)
**`/design-system`**

- > "Every data point in the app renders through one component. Consistency is
  > structural — you can't show a value in a way the system doesn't define."
- Walk the **nine states**. Expand one to show where it appears.
- Point at the **Inline** and **Column** columns side by side. *"One vocabulary,
  two renderings. Beside a figure it's an accent rule and an icon; in a
  forty-seven-line table it's a code you read down. Same nine meanings — the
  legend renders both from the same constant, so a divergence would show up
  here first."*
- > "Two axes, kept apart: state is what you can do with it, provenance is where
  > it came from. Collapsing them into one enum is the usual mistake."
- Scroll to **why the accent rule is always there** — the alignment demo.
- Scroll to **one system, two densities**. *(optional if you are tight)*

---

### 6:45 — Challenge 04 · Not losing your place (60s)
Back to **`/firm/returns/r_0142/review`**, line 1a.

- Open the source document → then a thread from it. Watch the **breadcrumb**
  build. **Escape** pops one level.
- **Copy the URL. Open a new tab. Paste.**
  - > "Same field selected, same document open, same region highlighted, same
    > two overlays. That's what turns 'we preserve context' from a claim into
    > something you can check in ten seconds."
- Point at the **left rail, under WORKING SET**. It has been filling up on its
  own the whole time, one row per object you have opened, each tagged with its
  type — `RTN` a return, `DOC` a document, `THR` a conversation.
  - > "That's everything I've touched this session, still one click away. Not a
    > browser history — history is a list of where you went. This is what I
    > currently have open in my head, and it survives leaving the return
    > entirely."
  - Click **Messages** in the nav — a different workspace entirely — then click
    the `DOC` row in the rail. Straight back to that document, inside the
    return, with everything where you left it.
  - Hover a row and hit the **pin**. *"Pinned items stay when the rest rolls
    off."*

---

### 7:45 — Challenges 02 + 05 · Collaboration and roles (75s)

- **`/messages`** — > "This isn't an inbox. Every thread is anchored to a
  document, a line, or a question, and there's deliberately no compose button.
  Each one carries the client, the form and the stage, so you never have to
  remember which case you're reading."
- Back on **Ramirez**, open the **internal thread** on line 8 (`th_0142_b`) from
  the review screen. Point at the hatching.
- Hit **View as client** in the top bar.
  - > "Those notes aren't blurred — they're gone from the DOM. That's the
    > difference between a permission and a costume."
  - > "And the toggle only exists here, inside a return. On the firm-wide
    > message list there's no single client whose view it could be — hiding
    > internal threads there would leave you looking at forty people's
    > conversations at once, which is nobody's view of anything."
- **`/firm/returns`** as Priya → point at the scope toggle.
  - > "Her own book is hers. *Whole firm* is locked, with the reason on the
    > control and who to ask — not a greyed-out door, and not a denial that
    > describes a view you can't reach."
- Persona → **Priya** → **My return**.
  - > "She's a preparer who also has a personal return. The chrome band changes
    > so the hat is never ambiguous — and her preparer powers stop at her own
    > return. She can't self-review, and it says so by name."
  - > "That band has its own colour, and that's not cosmetic. It used to render
    > the same amber as *waiting on someone* — so the loudest colour in the
    > product was making a status claim about a person's identity. One meaning
    > per hue, or colour stops being a signal."

---

### 9:00 — Challenges 06 + 09 (45s)

- **`/firm/returns/r_0142/status`**
  - > "Both panels come from the same function. Status is derived — stage, owner,
    > blockers — never typed, so it can't drift. The client sees the same truth
    > translated; internal blockers are withheld on purpose."
- **`/firm/returns/r_0142/documents`** — scroll the **412** documents.
  - Hit **Exceptions only** → **20**.
  - > "The complexity is all still there. The job wasn't to reduce it, it was to
    > make it navigable."

---

### 9:45 — Challenge 03 and close (45s)

- `/demo` → **Replay client first run** → **`/client`** as Owen Hollis.
  - > "One card, one action, one accent colour. Locked nav items say why rather
    > than hiding — hidden items make people hunt."
- Complete it → the shell morphs.
- Close:
  > "Under all of it is one seeded object graph and one typed pointer — threads,
  > tasks, AI evidence and navigation all resolve the same way. That's why ten
  > challenges cost far less than ten demos. What's real versus simulated is in
  > the README, and `/demo` links straight to every edge case if you want to
  > poke at it yourself."

---

## If you only have four minutes

0:00 intro → 2:00 traceability (all six cases) → 4:30 AI card + correction →
6:45 the deep-link paste → close.

## What to look at, not just what to say

Three things read in the first two seconds of the recording and are worth
letting the camera sit on:

- **The chrome is dark and the work is not.** The frame recedes; the return is
  the only lit thing on screen.
- **The refund is the biggest number on the page**, in tabular mono — and it is
  derived, so correcting a line at 4:30 moves it.
- **Firm rows are 32px and client rows are 44px.** Same components, one variable
  apart. Cut from `/firm/returns/r_0142/documents` to `/client/documents` and
  the difference is obvious without a word of narration.
