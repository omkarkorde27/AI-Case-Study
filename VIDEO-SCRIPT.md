# Walkthrough script

**One return, start to finish.** Rather than touring ten challenges in turn,
this follows Carla Ramirez's 2025 return from the single question holding it up
to the moment it is filed — and picks up a brand-new client and a preparer's own
return on the way. Every challenge appears where the work actually needs it,
which is also the argument the product is making.

Target: **~10 minutes**, one take, no editing.

---

## Before you record

- Browser at **1680 × 1000** or wider. The side-by-side rail needs ≥1280px.
- `npm run build && npm start`, not `npm run dev` — the dev badge sits over the
  bottom-left nav.
- Open **`/demo`** → **Reset everything**. The whole script depends on starting
  where the seed put things.
- **Stay in one tab.** This session's work lives there; a second tab starts the
  world over. (The one exception is the deep-link beat at 6:00, which is the
  point of it.)
- Persona switching is the menu in the top right throughout.

**The cast**

| | |
|---|---|
| **Carla Ramirez** | The client. Return `r_0142` — Form 1040, 412 documents, the flagship. |
| **Priya Raman** | Her preparer. Also has a personal return of her own. |
| **Marcus Webb** | Review manager. Signs off Priya's work. |
| **Owen Hollis** | Brand-new client, day one. |

Say the figures out loud where they appear. It is what makes the traceability
land.

---

## 0:00 — What this is (30s)

> "Meridian is a client-and-CPA tax platform built from scratch for this case
> study. Rather than demo ten features, I'm going to take one return from
> blocked to filed, and let the ten challenges show up where the work needs
> them — which is the whole argument: they aren't ten problems, they're one
> product seen from ten angles.
>
> Everything here is a working interface. The AI is a stub returning
> pre-written JSON, there's no OCR, and the documents are rendered React
> components rather than parsed files. I'll be specific about that as we go."

---

## 0:30 — Act 1 · The client is holding it up (75s)
**`/client` as Carla Ramirez**

> "This is the client side. One sentence, one thing to do."

- **"Priya is waiting on one answer from you."** Underneath: *Confirm with
  Vantage Securities which 1099-DIV is final · Line 3a · was due 4 days ago.*
  - > "That's the whole page. Her return has 412 documents and 33 lines behind
    > it and none of that is here, because none of it is hers to act on. The
    > internal complexity is real — it's just not her problem."
- Hit **Take a look**.
  - Two 1099-DIVs render **side by side**, the differing box highlighted, with
    Priya's original message above them.
  - > "Both from the same payer, neither marked as a correction. Rather than
    > asking her to describe a document, it shows her both and asks which one
    > is final."
  - > "These are rendered React components, not scans. Nothing was parsed."
- Pick **The corrected statement** → **Send to Priya**.
- Back to **Home**: *"Nothing needed from you right now."*
  - > "The thread was anchored to line 3a from the moment it was created. There
    > is deliberately no compose button anywhere on the client side — you always
    > start from the thing you're asking about, which is what stops this
    > becoming another inbox."

**Lands:** 02 (anchored collaboration), 06 (client rendering), 08 (client
vocabulary).

---

## 1:45 — Act 2 · Priya's morning (60s)
**`/firm` as Priya Raman**

> "Same product, different half of it. This is what her Monday looks like."

- **"4 returns left today."** One **Start here** card — Ramirez, *Clear 8
  exceptions*, priority **123**.
  - > "Not a dashboard of charts. The question a preparer actually has at 9am is
    > 'what am I doing next', so the top of the page is one answer, and every
    > row states an action and its size rather than a status."
- Open the **score chip** on that card:
  > *Deadline in 8 days +27 · You are the bottleneck +25 · 8 exceptions to
  > clear +48 · Large return — 412 documents +13 · 1 overdue request +10.*
  - > "Real scoring logic over the mock dataset, and every row explains its own
    > rank. A ranked machine output that can't explain itself is one people
    > quietly stop trusting — which is the AI trust problem in different
    > clothes, so it uses the same disclosure pattern."
- Flick through the buckets — **Needs you now 40 · Ready to send · Waiting on
  others · Snoozed · Filed**. Scroll the book: **80 returns**, virtualised.
- Press **Start**.

**Lands:** 07.

---

## 2:45 — Act 3 · Clearing the return (2m 30s) ← **the centrepiece**
**`/firm/returns/r_0142/review` as Priya**

> "Eight things on this return still need a person. The queue walks them one at
> a time and has a finish line — because browsing a return isn't the job,
> clearing it is."

Note the header before you start: **estimated refund $6,364**, and the strip
underneath reading **0 / 8 cleared**. Both will move.

**1 · Line 2b — a transformation, not a copy.** *Taxable interest, $840.*
- The chain: `1099-INT Box 1 $1,180 − tax-exempt interest (Box 8) $340`.
  - > "It doesn't say 'extracted'. It names the rule — §103 — and shows the
    > subtraction."
- The **AI card**: *Medium confidence* — a band, not a raw score.
  - > "A raw score asks the reader to invent a threshold. A band states the one
    > the product already uses."
- Read the **Not verified** line aloud: *"Could not confirm the bonds are
  in-state, which would also affect the state return."*
  - > "This is the part almost nobody builds. A system that admits what it
    > couldn't check earns the benefit of the doubt on what it did."
- **Show score, model, alternatives** → the exact score, the model name, the
  candidates it considered. Collapse it again.
- → **Accept as correct.**

**2 · Line 3a — the payoff.** *Qualified dividends.*
- > "This is the line Carla was asked about ninety seconds ago."
- The decision button reads **"Use $2,340 — Carla's answer."**
  - > "Her answer didn't land in an inbox. It became the decision on the line it
    > was about. And note the value is still empty until Priya presses it —
    > picking one silently is the failure mode here."
- → **Use $2,340 — Carla's answer.**

**3 and 4 · Lines 3b and 7.** → **Accept as correct** twice, briskly.

**5 · Line 8 — the source moved under it.** *Source has changed.*
- > "An amended K-1 landed after this figure was extracted. Rather than silently
  > re-reading it, the trace is flagged stale — and it gives you the button."
- → **Re-run extraction against the amended document.**
  - `$44,200 → $45,550`, and the sub-figure that moved is named:
    *K-1 Box 2 (rental) $21,800 → $23,150*.
  - **Watch the refund in the header** — it moves the moment you press.
- → **Accept $45,550.**

**6 · Line 13 — the cascade.** *Qualified business income deduction.*
- It now reads **Needs recompute**.
  - > "Line 13 is 20% of the same rental and consulting income line 8 is built
    > from, so the amended K-1 moved it too. It did not silently change
    > underneath her — a number moving on its own while you're reading
    > somewhere else is the fastest way to lose trust. It flagged, and waited."
- → **Recompute this line** → `$8,840` becomes `$9,110`.
- The line needs a reviewer → **Send to Marcus for approval.**

**7 · Line 19.** Also needs a reviewer → **Send to Marcus for approval.**

**8 · Line 23.** → **Accept as correct.**

- **8 / 8 cleared** — *"Everything on this return has been decided."*

**Lands:** 01, 10, and the working half of 02.

---

## 5:15 — Act 4 · The same return, from above (60s)

Before handing it over, step back. Hit **Form** in the switcher at the right of
the tab row.

- > "Same return, read differently. Queue is one decision at a time; Form is all
  > forty-seven lines. It's a control that stays on screen inside both, so
  > getting back out is the same click as getting in."
- The table: **line, description, amount, state**.
  - > "The state reads *down* the column, not beside each number, because the
    > question in a table is 'which of these still needs a person', not 'what is
    > this one'. Same nine states as everywhere else — this is just the second
    > way the system draws them."
- Read the four filter chips: **All lines 33 · Needs a person 0 · Unverified AI
  0 · Touched 8**.
  - > "Half an hour ago those middle two read seven and five. Zero and zero is
    > the finish line, stated as a filter rather than a banner."
- Hit **Touched · 8** → the eight lines she decided: `2b 3a 3b 7 8 13 19 23`,
  six marked `ai · pr` and two marked `review`. Point at the URL.
  - > "Those two are the ones now sitting with Marcus. And this is exactly the
    > list he's about to be handed — the reviewer's screen is this filter,
    > rendered for a different job. Every filter is a URL parameter, so a
    > filtered reading of a return is a link you can send."
- Back to **All lines**. Click a line → the trace opens on the right. **Drag the
  divider.**
  - > "Both halves are the work, so both are resizable."
- **Copy the URL. Open a new tab. Paste.**
  - > "Same line selected, same document open, same region highlighted. That's
    > what turns 'we preserve context' from a claim into something you can check
    > in ten seconds." *(Close that tab and come back.)*
- Point at the **left rail, under WORKING SET** — one row per object you've
  opened, tagged `RTN`, `DOC`, `THR`.
  - > "Not browser history — history is where you went. This is what I currently
    > have open in my head."
  - Click **Messages** in the nav — a different workspace — then click the `DOC`
    row in the rail. Straight back inside the return, everything where it was.
- **`/firm/returns/r_0142/documents`** — scroll **412 documents**, then
  **Exceptions only → 20**.
  - > "The job was never to reduce the complexity. It was to make it navigable."

**Lands:** 09, 04, 08.

---

## 6:15 — Act 5 · The handoff (60s)

Priya is finished. Before she presses send, look at the man it's about to land
on.

- Persona → **Marcus Webb** → **`/firm`**.
  - **"4 returns left today."** Ramirez is nowhere in it.
  - But scroll to **LINES WAITING ON YOUR SIGN-OFF** — *Ramirez, Carla &
    Daniel · 2 lines to sign off.*
  - > "Two altitudes. Whole returns needing a verdict, and individual figures
    > escalated to him by name — those two are the lines Priya just sent him.
    > Collapsing them into one list is how single figures wait a fortnight
    > inside a return nobody opened."
- Persona → **Priya** → **`/firm/returns/r_0142`** → the header strip reads
  **8 / 8 cleared** with **Send to review** beside it. Press it.
  - > "The progress and the button that passes the gate live in the header, so
    > they're readable from every tab and they never scroll away."
  - Her overview now says: *"Marcus has signed off 0 of 6 changed lines. Nothing
    is needed from you until it comes back."*
- Persona → **Marcus** → **`/firm`**.
  - **"5 returns left today · 1 arrived since."** Ramirez is now **Start here**,
    priority **159**, tagged **New since you started**.
  - > "His day got longer, and it says why. Today's list is planned once and
    > never refills — clearing something takes it off and leaves it off, or the
    > number could never move. But a return that wasn't his to act on this
    > morning and is now didn't climb a ranking, it landed on his desk.
    > Refilling and arriving are different things."

**Lands:** 07, 05, 06.

---

## 7:15 — Act 6 · Meanwhile, a brand-new client (45s)
**`/client` as Owen Hollis**

> "While that's with Marcus, Priya's next job is somebody who has never logged
> in before."

- **"Welcome, Owen. Let's get your 2025 return started."** One card, one action,
  one accent colour: **Upload your 2025 W-2 · takes about two minutes**.
- Point at the **locked nav items**: *Your return — "Opens when Priya starts
  preparing"*, *Documents — "Unlocks once your W-2 is in"*.
  - > "Greyed with a reason, not hidden. Hidden items make people hunt for what
    > they half-remember seeing."
- **Upload it** → **Choose a file** → **Send to Priya**.
  - Priya replies with what she read: *"wages $71,400, federal tax withheld
    $8,568."* The rail moves to **2 of 4 done**. Documents and Questions unlock.
  - > "A step is done because its task closed, not because a flag was set. The
    > upload files a real document onto the return, and completing the step is
    > what raises the next one — same shell, different phase, never a second
    > app."

**Lands:** 03.

---

## 8:00 — Act 7 · And Priya has a return of her own (40s)
**`/firm/returns` as Priya**

> "One more role case, and it's the one the brief names by name: a firm employee
> who is also a taxpayer."

- Point at the count: **80 of 320**, under the line *"Preparers see returns
  assigned to them."* Hers is not one of the eighty.
  - > "Her own return is prepared by Naomi Osei. It isn't her work, so it isn't
    > in her book — the list has always been right about that."
- Hit **⌘K** and type **Raman**. Nothing.
  - > "And what she can search is what she can reach."
- Now paste her own return's firm URL — **`/firm/returns/r_0311`**.
  - **"This one is yours as a taxpayer."**
    *"On this return you are the taxpayer, not the staff — Naomi Osei prepares
    it and Marcus Webb reviews it. Open it from your own side instead."*
  - > "This is the part worth dwelling on. A list that quietly omits something
    > isn't a permission — hiding a door isn't locking it, and the page a moment
    > ago was claiming 'preparers see the returns assigned to them'. One
    > `can(user, action, target)` call at the boundary makes that sentence true,
    > and it returns the reason as well as the answer, so the refusal can name
    > the two colleagues who *do* hold it."
  - > "It's not seniority either. Marcus opens the same URL fine — he's a
    > reviewer. The rule is about the relationship, not the rank."
- Press **Open it as a taxpayer**.
  - Lands on `/client`. The mode band appears: *"Your personal return — you are
    acting as a taxpayer, not as firm staff."* Her home reads **"Naomi is
    waiting on one answer from you."**
  - > "Same person, ten seconds apart, and now she's the one being chased. The
    > refusal handed her the right hat rather than leaving her on a dead page —
    > and the band's colour is its own, because it's saying who you are, not
    > that something is late."

**Lands:** 05.

---

## 8:30 — Act 8 · Sign-off, signature, filed (75s)

- Persona → **Marcus** → **`/firm/returns/r_0142/review`**.
  - > "Not the preparer's queue with different words on it. A preparer's job is
    > a walk; a reviewer's is a scan — 'is anything here wrong?' — so this is
    > the six lines a person touched, all visible at once, with the other 23
    > counted rather than shown. A reviewer made to re-read the whole return is
    > a reviewer who rubber-stamps it."
  - Read the six labels: **Settled on the client's word** (3a — Carla's answer,
    three acts later) · **Client-attested** (4b) · **Re-extracted** (8) ·
    **Needs your sign-off** (13, 19 — the two Priya escalated) · **Preparer
    overrode the AI** (25a).
  - Note there is no edit affordance: *"Reviewers query a figure rather than
    retyping it, so the change stays recorded against the preparer who made
    it."*
- **Sign this off** ×6. Watch the header: `0 / 6` → `6 / 6 signed off`, and
  **Release to Carla** appears in the strip. Press it.
- Persona → **Carla** → **`/client`**.
  - **"Your return is ready to sign."** → **Review and sign**.
  - Her refund **$6,424** and four plain-language figures — *"Your total income,
    after adjustments"*, not *"Line 11"*.
  - > "Signing authorises us to file. Only you can do this — nobody at the firm
    > can sign for you. That's a capability rule, not a sentence."
  - **Sign and authorise filing.**
- Persona → **Marcus** → **`/firm/returns/r_0142`** → **Transmit to the IRS**.
  - Stage reads **Filed**. Open **Form**: all **33 lines are `LOCK`**.
    - > "`locked` has been in the affordance system since day one, and until the
      > lifecycle was real nothing could reach it. Filing a return locks every
      > figure on it — an amendment is a new return."
  - **`/firm/returns/r_0142/status`** — both renderings side by side: *Filed ·
    gate 7 of 7* for the firm, *"Your return has been filed"* for Carla.
    - > "Same function, two audiences. Status is derived from the work — stage,
      > owner, blockers — never typed, so it can't drift."

**Lands:** 06, 08, 05, 02.

---

## 9:45 — Close (45s)
**`/design-system`**

- Walk the **nine states**, and point at the **Inline** and **Column** columns
  side by side.
  - > "Every data point in the product renders through one component, so
    > consistency is structural rather than a convention that decays by screen
    > four. Two axes kept apart: state is what you can do with a value,
    > provenance is where it came from. Collapsing them into one enum is the
    > usual mistake."
- Close:
  > "Underneath all of that is one seeded object graph and one typed pointer —
  > threads, tasks, AI evidence and navigation all resolve the same way. That's
  > why ten challenges cost far less than ten demos.
  >
  > What's real and what's simulated is spelled out in the README: the
  > navigation, the capability checks, the ranking, the status derivation and
  > the trace resolution are real; the documents, the extraction, every word of
  > AI output and the persistence are not."

---

## What to let the camera sit on

Three things read in the first two seconds and are worth a beat each:

- **The chrome is dark and the work is not.** The frame recedes; the return is
  the only lit thing on screen.
- **The refund is the biggest number on the page**, in tabular mono — and it is
  derived, so it moves during Act 3.
- **Firm rows are 32px, client rows are 44px.** Same components, one variable
  apart. Cutting from `/firm/returns/r_0142/documents` to `/client/documents`
  makes the point without narration.

---

## If you only have five minutes

Act 1 (Carla's question) → Act 3, exceptions **1, 2, 5, 6** only → Act 5 (the
handoff) → Act 8 from **Sign this off** onwards. That is still a complete story
and it still carries 01, 02, 06, 07 and 10.
