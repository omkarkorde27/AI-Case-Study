# Walkthrough script

Target: **8–10 minutes.** A simple screen recording with narration is what the
brief asks for — no editing required.

Set up before you hit record:
- Browser at **1680 × 1000** or wider (the side-by-side rail needs ≥1280px)
- Run `npm run build && npm start`, not `npm run dev` — the dev overlay badge
  sits over the bottom-left nav
- Open `/demo` in a second tab; every link below is one click from there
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
- Open the **score chip** on the top row. *"Deadline in 4 days +40. You're the
  bottleneck +25. Two low-confidence fields +16."*
- > "That's real scoring logic over the mock dataset, and every row can explain
  > its own rank. A ranked machine output that can't explain itself is one people
  > quietly stop trusting."
- Flick through the buckets. Note **320 returns**, virtualised.
- Switch persona to **Marcus Webb** → *Whole firm* → *By assignee*. Point at a
  bottleneck warning. *"Same data, different aggregation."*

---

### 1:30 — Challenge 01 · Traceability (2m 30s) ← **the centrepiece, take your time**
**`/firm/returns/r_0142/review`**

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

---

### 4:00 — Challenge 10 · Trustworthy AI (90s)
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

### 5:30 — Challenge 08 · The affordance system (60s)
**`/design-system`**

- > "Every data point in the app renders through one component. Consistency is
  > structural — you can't show a value in a way the system doesn't define."
- Walk the **nine states**. Expand one to show where it appears.
- > "Two axes, kept apart: state is what you can do with it, provenance is where
  > it came from. Collapsing them into one enum is the usual mistake."
- Scroll to **why the accent rule is always there** — the alignment demo.
- Scroll to **one system, two densities**.

---

### 6:30 — Challenge 04 · Not losing your place (60s)
Back to **`/firm/returns/r_0142/review`**, line 1a.

- Open the source document → then a thread from it. Watch the **breadcrumb**
  build. **Escape** pops one level.
- **Copy the URL. Open a new tab. Paste.**
  - > "Same field selected, same document open, same region highlighted, same
    > two overlays. That's what turns 'we preserve context' from a claim into
    > something you can check in ten seconds."
- Point at the **Context Rail** — the working set.     #comment - Did not understand this part at all. 

---

### 7:30 — Challenges 02 + 05 · Collaboration and roles (75s)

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

---

### 8:45 — Challenges 06 + 09 (60s)

- **`/firm/returns/r_0142/status`**
  - > "Both panels come from the same function. Status is derived — stage, owner,
    > blockers — never typed, so it can't drift. The client sees the same truth
    > translated; internal blockers are withheld on purpose."
- **`/firm/returns/r_0142/documents`** — scroll the **412** documents.
  - Hit **Exceptions only** → ~19.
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

0:00 intro → 1:30 traceability (all six cases) → 4:00 AI card + correction →
5:30 the deep-link paste → close.
