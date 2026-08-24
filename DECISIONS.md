# Design decisions

One entry per challenge: the decision, and why it is defensible. This is the
backbone of the walkthrough video.

---

## The decision underneath all of them

The first build organised the product around **nouns** — Dashboard, Returns,
Messages; Review, Documents, Questions, Status. Those are object types, so
navigating them required already knowing the product. You landed on 33 form
lines with nothing saying what you were there to do, and no state ever read
"done". The demo page was the tell: it linked to states you could not reach by
using the product.

> **Navigation is the residue of work, not a prerequisite for it.**

Verb-oriented at the top, noun-oriented underneath. Three structural moves
follow, and they are what every challenge below now hangs off:

- **Every session opens with a job.** "Today" replaces the dashboard, and every
  row states an action and its size — *Clear 8 exceptions* — rather than a
  status.
- **The queue walks everything unsettled, not just what needs a decision.** It
  first skipped lines already out with the client, so a preparer never saw a
  question they had asked and only found it by pressing Previous. Parked work is
  still work you should lay eyes on before deciding the day is done — and it
  counts in "clear 8 exceptions" for the same reason: chasing one is an action.
  It also walks strictly forward, so finishing the last exception lands on the
  finish line rather than wrapping back to something already passed.
- **Every return has a worklist with a finish line.** An exception queue with
  progress, one decision at a time. The form is a toggle away, because browsing
  a return is not the job; clearing it is.
- **Every action needing someone else mints the object that tracks it.** Asking
  a client happens from the number you are stuck on, and creates the thread, the
  request and the blocking task.

Challenges 02, 04 and 06 stopped being screens you visit and became consequences
of working.

---

## The visual system

The brief grades the frontend, and the first judgement anyone makes about a tool
is made before they read a word of it. The information architecture below was
already right long before the product looked like it: every decision rendered at
the same weight, in the same bordered pill, at 10–12px. Six moves fixed that, and
each of them is doing structural work rather than decoration.

**One meaning per hue, enforced by never lending one out.** `brand` is selection
and primary action, `ai` is machine-produced-and-unconfirmed, `ok` is verified,
`warn` is *waiting on someone who is not you* — not urgent, not wrong — and
`danger` is blocking. Everything with no signal is neutral, which is most things.
Two hues belong to the chrome rather than to the work, because they answer *which
hat am I wearing* rather than *what is the state of this figure*: the
personal-return band and the client-preview band used to borrow `warn` and `ai`,
so the product said "someone is late" and "a machine made this" about a person's
identity. Two new meanings got two new hues. Adding to the palette is what the
rule looks like working, not an exception to it.

**Dark chrome, light work surface.** The bar and the rail are near-black, so the
frame recedes and the return is the only lit object on screen. It also buys
contrast for every accent for free. Focus rings switch to a brighter brand inside
the chrome — a 0.455-lightness outline on a 0.212-lightness ground is a ring
nobody can see — which is a `--focus-ring` variable the chrome overrides rather
than a second rule to keep in step.

**The figure a screen is about is the largest thing on it.** A return's outcome
renders at 44px in tabular mono: everyone who opens a return, on either side, is
asking that first. It is derived from the return's own outcome lines rather than
stored, so correcting a figure upstream moves the headline — a stored total is a
total that can lie.

**A type scale with a midrange.** The first one ran 11/12/13/14 and then jumped
to 26, so about nine tenths of the interface rendered at four sizes two points
apart and nothing could be emphasised without shouting.

**Three labelling primitives, not one.** `Chip` was the only one, so it absorbed
status, provenance, counts, dates, line numbers and role flags alike — five
bordered pills to a row, none dominant. `Chip` is now status only (it has a box
because it changes), `Tag` is attributes, `Count` is quantities. The test is
whether the thing moves as work progresses: *"Waiting on Carla"* is a Chip;
*Form 1040* will be Form 1040 for ever, so it is a Tag.

**Density with contrast, not an average.** Firm rows are 32px with hairline
dividers; section headings get a full line of air above them. The jump between
the two is the signature — uniform medium spacing is what makes a dense tool read
as a bland one. Client surfaces run the same components at 44px, the touch-target
floor, one CSS variable apart. The row heights live in `lib/density.ts` because
the virtual lists position rows by arithmetic, and a CSS floor taller than the
number the list was given makes every row overflow its slot silently.

**Split panes where both halves are the work.** Value and source document,
decision and evidence. A centred 768px column is the shape of an article, and a
return is not an article. The divider is a real one: draggable, focusable,
arrow-driven, double-click to reset, and the width is remembered per surface
because widening the document to compare two figures and widening the list to
scan thirty lines are different jobs.

**⌘K is the product's identity, so it is in the middle of the bar at full
width**, where a browser puts its address field — not a 56px search box in a
corner. Keyboard-first is the clearest available statement that this is a tool
for someone who lives in it eight hours a day.

**Motion has a budget**: opacity and a 2–4px translate, 140ms, one easing curve.
No scale, no spring. In a filing tool motion signals responsiveness, not
personality — and the whole budget collapses to zero under `prefers-reduced-
motion` from a single pair of variables.

---

## 01 · Source Document Traceability
> *Evaluating: traceability, transparency, side-by-side review, and how defensible AI output feels.*

**A number on a tax return is the leaf of a derivation tree, not a fact.** So the
interface never shows a bare value — it shows the value, and one click expands
the whole chain down to the exact box on the source document.

Two consequences that were worth building:

- **The chain can break, and it says so.** Line 25a was overridden by hand after
  a corrected W-2c arrived. Rather than quietly presenting the new number as if
  the AI produced it, the trace shows `$15,468 → $16,368`, who did it, when, and
  why. An audit trail that hides human intervention is worse than none.
- **Nothing is auto-resolved.** Line 3a has two 1099-DIVs reporting different
  qualified dividends. The field is empty. Picking one silently is the failure
  mode this challenge is really testing for — the moment the software guesses
  and doesn't say so, the CPA has to re-derive everything anyway.

Six states are wired on the flagship return: a two-source sum, a transformation
(`Box 1 − §103 exclusion`), a manual override, a conflict, a client-attested
figure with no document at all, and a stale trace where the source was
re-uploaded after extraction ran.

**Side-by-side is literal.** Return on the left, source document on the right,
derivation between them. Clicking a source jumps to *the box*, not the page.

**Evidence is a pattern, not a document viewer.** A preparer cannot accept a
figure whose basis they have not seen, so "here is the source" cannot appear for
some lines and not others. But not every figure comes from a document — the
child tax credit rests on the client's own answer, and inventing a form for it
would be worse than showing the answer. So the evidence pane always answers
*what am I looking at*, rendering a form, a questionnaire response, or the lines
a figure was computed from.

**A stale trace has to be actionable, not just flagged.** Line 8's source was
replaced after extraction ran. Telling the preparer that and then offering only
*Accept* or *Correct* leaves them stuck: they cannot judge a number they know is
out of date, and they cannot correct it without seeing the new document. So the
action is **Re-run extraction against the amended document** — it reads the
replacement, shows `$44,200 → $45,550` with the substitution marked in the
chain, flags everything else that read the same document, and only then hands
back a decision that can actually be made.

**The conversation about a number lives on the number.** It used to be reachable
only by opening the source document and finding the thread attached to it —
which hid the one fact that resolves the exception: the client has already
replied.

**Re-running and recomputing do not advance the queue.** They are not decisions;
they *produce* the figure the decision will be made on. Auto-advancing after a
re-run threw the preparer to the next exception and left them to discover the
new number later — which was the bug that made the queue feel like it was
running the work rather than the other way round.

**A re-run is a fact about the figure, not a decision about it.** They are stored
separately, and that distinction is load-bearing: the first cut kept both in one
place, so accepting a re-extracted value overwrote the record of the
re-extraction — and the stale warning reappeared the moment you agreed with the
new number. Decisions replace one another; facts accumulate. Undo therefore
peels one layer: it takes back the acceptance and leaves the re-extraction,
because you disagreed with the decision, not with the fact that the document
changed.

**And the AI card has to resolve with them.** A card describes a condition. Once
an action resolves that condition, leaving the original warning up teaches
people to ignore warnings. So line 8's *"one source has been replaced"* becomes
*"re-extracted — Box 2 moved 21,800 → 23,150, the consulting half unchanged"*,
and the trace shows the substitution struck through rather than the old figure
sitting beside a new total.

---

## 02 · Client & CPA Collaboration
> *Evaluating: collaboration design, permissions, contextual communication, and task ownership.*

**Threads cannot exist without an anchor.** Every conversation is attached to a
document, a return line, a questionnaire item, or the return itself. `/messages`
is not an inbox — it is a *view* over anchored threads, and there is deliberately
no "new message" button. A message that is about nothing is exactly how a
collaboration surface decays back into email.

**Internal vs client-visible uses two mechanisms, because one is not
convincing.** Internal notes are hatched and rule-marked — a texture, not just a
colour, so it survives greyscale and reads as different *in kind*. And the
composer changes colour and label when the internal toggle is on, so you cannot
type an internal note believing it is public.

**"View as client" removes internal content from the DOM.** Not blurred, not
`display:none` — genuinely filtered out of the data the client's session can
reach. That is the difference between a permission and a costume.

**And it only exists inside a return**, because that is the only place with a
single client whose view it could be. On the firm-wide message list it still
*did* something — internal threads disappeared — but what remained was shared
conversations across forty different clients, a view no client has, since none
of them has an inbox containing other people's returns. Doing something is not
the same as meaning something; the test is whether there is one person whose
eyes these are.

**Ownership is derived.** Every thread header shows who holds the next
unfulfilled request. It is computed, never hand-set, so it cannot go stale.

**The action bar reads the history the card is already showing.** Line 3a had a
question out with Carla that went overdue four days ago — and the queue still
offered *Ask Carla*, which would have asked her twice and split the thread. An
exception with an open client request now opens **waiting**, derived from the
graph rather than hard-coded, and offers **Chase** (a reminder appended to the
same thread, keeping the anchor) or **Decide anyway** (settle the line, withdraw
the question with a note, close the task). Two client states exist on purpose:
one question already out and late, one she raises herself on line 23. With only
one, the product shows half the collaboration model.

**And crucially, threads are created by working.** *Ask Carla* sits on the
exception card, pre-fills with the actual conflict, and on send mints the
thread, the request and the blocking task at once. The return starts reading
"waiting on Carla" everywhere because that is now true — not because someone
remembered to update a field.

**Her answer is a fact she contributes, not a decision about the line.** When
Carla picks the corrected statement, the exception does not clear — it comes
back to Priya's queue with *"Carla answered: the corrected statement is the
final one"* and her choice promoted to the primary button. Entering the number
is still the preparer's call. That distinction is what stops the two roles
reading as two apps sharing a database.

**The line un-parks itself.** Because "waiting on the client" is *derived* from
having an open client request, fulfilling the request releases the exception
with no second piece of state to keep in step — the same reason status cannot
drift.

**And a client who cannot answer today has an honest move.** *I need to check*
pushes the due date and tells the preparer, because the alternative the product
was offering was silence, which is exactly what produces overdue requests.

**A rejection is a fact, not a decision — the same rule as a client's answer.**
When the reviewer sends a line back it does not settle it; it drops the
preparer's resolution, reopens the line, and quotes his reason at the top of her
card. The verdict is stored apart from her resolution for the same reason
re-runs are: approving is a decision, but *having been queried* is a fact about
the line that has to survive her deciding it again.

**This is where the internal half of collaboration is finally exercised.**
Sending a line back mints an **internal** thread on it — the one place in the
product where an internal note is written rather than displayed. And the client
is told nothing: Carla never learns her return went back to review. That is
challenge 06's constraint doing real work, not a footnote.

**A conversation has to say which case it belongs to.** The list named the
client; the open thread did not, so reading one meant remembering the context —
and the whole point of anchoring threads was that you never should. It carries
the client, the form, the stage and a link to the return now. Firm side only: a
client has exactly one case, so naming it tells them nothing and the link goes
somewhere they cannot follow.

**And a filter has to filter.** "About a document" cut almost nothing, because
nearly every thread is about a document. It is gone; what remains — outstanding,
overdue, internal — are cuts that change what you see.

**One conversation, read from one place.** Every list of threads and documents
in the product — both sides of it — goes through the work layer rather than the
seeded world. Reading the seed directly is what let the client's home screen
quote a reply that had just arrived while the inbox one click away still showed
the welcome message, and what let a document he had uploaded a minute earlier be
missing from his preparer's screen. Two surfaces disagreeing about a
conversation they are both supposed to be showing is worse than either one being
wrong on its own.

---

## 03 · Where to Start
> *Evaluating: first-run clarity, information hierarchy, and reducing time-to-first-action.*

**A brand-new client does not get a dashboard.** They get exactly one card, one
action, and a four-step rail showing where that action sits in the whole. The
ten-second claim is engineered rather than asserted: one primary action, one
accent colour on the page, the largest type on the page is the task itself, and
nothing competes above the fold.

**Deferred, not hidden.** Locked nav items are visible with a stated reason
("Unlocks once you have uploaded your first document"). Hiding them entirely
makes people hunt for something they half-remember seeing; showing them teaches
the shape of the product while keeping exactly one thing to do.

**"New" is derived, not flagged.** A client is new while their onboarding spine
is unfinished, and each beat of that spine is done because *its task is closed* —
never because a counter says so. The first cut flipped an `onboarded` boolean,
which meant the first-run screen and the actual state of the return could
disagree. A step counter sitting next to a task list is the same bug with more
steps. Compute it, do not store it.

**Onboarding is four beats, and each one produces the next.** Sign the
engagement letter (already done when he arrives, so the rail opens with
something behind him) → upload the W-2 → answer six questions → upload the
1099-INT those answers revealed. Nothing is scheduled: the questionnaire answer
*"yes, Harbourline Savings pays me interest"* is what makes the fourth beat
exist. A checklist whose items were all decided in advance is a form; a
checklist that grows from what you said is a conversation.

**Completing a beat is one event.** The document joins the return, the task
closes, both halves of the exchange land in the thread, and the next task is
raised — in a single action. Split across four calls, this is exactly how a
client ends up with a closed task and a preparer who was never told.

**A document request is not a question.** The first cut offered *"Your answer —
Yes / No / I'm not sure"* underneath a request to upload a W-2: the interface
asking something it did not want to know. An upload now confirms by showing the
form back. A client cannot tell whether `w2-final(2).pdf` was the right file;
they can tell instantly whether the page in front of them is their W-2 — and it
is the first time the product demonstrates it can read, rather than claiming it.

**The client's document list shows the gap, not just the contents.** "What we
hold" answers a question nobody asks. *Am I done?* is the question, and it can
only be answered by also showing what is still missing — so "still needed" is
its own section, each row with the upload that closes it.

**The last beat pays off the first.** His W-2 says $71,400 and his 1099-INT says
$214; when preparation starts, his return reads total income $71,614 and a
refund of $1,199, every line traceable to a box on a document he sent. That
return is hand-authored for the same reason the flagship is: a generated 1040
would have quietly contradicted his own W-2, and a client who spots that stops
believing the rest of the screen.

**The shell morphs rather than swapping.** Deferred nav unlocks *because the
step that unlocks it closed*, the hero is replaced by the standing home, and the
progress rail compacts. Same shell, different phase — never a second product.

**Messages is never deferred.** Every other tab starts locked with a reason;
this one does not, because the preparer has already written. Locking a tab that
holds unread words is indefensible whatever it buys in first-run clarity.

---

## 04 · Getting Lost Between Parts of the App
> *Evaluating: navigation design, orientation, and preserving context.*

**You never leave a workspace to look at something inside it.** Related objects
open in an overlay stack on top of the current context, which stays mounted and
scrolled where you left it.

The stack is serialised into the URL, which buys three things at once:

- Escape pops exactly one level
- the browser back button unwinds one level, not the whole workspace
- **a pasted link reopens the same stack, three levels deep, on someone else's
  machine**

That last property is what turns "we preserve context" from a claim into
something a reviewer can verify in ten seconds — copy the URL, open a new tab.

Alongside it: a **Context Rail** holding the objects you have touched this
session (a working set, not a history log — you can pin), and a **relationship
strip** on every object showing what connects to it, which makes the underlying
graph visible rather than merely implied.

**On the client's side the same challenge has a blunter answer: don't make her
navigate at all.** Answering one question used to mean messages → find the
thread → open the document → questionnaire → back. Four surfaces to settle one
question. The open-item view holds the question, the evidence, the answer
control and the conversation on one screen. A client will never notice
"preserved context" as a feature; she will notice never having been sent
anywhere.

**And the same disagreement is put in her terms.** The preparer sees line 3a as
a conflict between two extractions. Carla sees **two statements from her
broker, side by side, with the figure that differs ringed on both**, and is
asked which is final. Identical underlying data; the only framing she can act
on.

---

## 05 · Role-Aware Experiences
> *Evaluating: role architecture, permission clarity, and context-switching design.*

**One shell, one component set, one capability function.** `can(user, action,
ref)` returns `{ allowed, reason }`, and every consumer reads from it. A
permission change is one line and propagates everywhere by construction.

**Permission is communicated in situ, never by absence.** A disabled control
carries its reason: *"Seasonal staff can prepare but not approve. Marcus Webb
reviews this return."* Silence about why is the failure mode this challenge
tests for.

**Density adapts; structure does not.** Client surfaces run comfortable, firm
surfaces run dense — the same components, a CSS variable swap, and a copy layer.
"Approve" is right for a reviewer; "Looks right to me" is right for a taxpayer
being asked the same question.

**The case the brief names by name — a firm employee with a personal return.**
Priya Raman is a preparer *and* a taxpayer. An explicit context switcher
separates *Firm workspace* from *My return*, with a coloured chrome band so the
current hat is never ambiguous. The defensible detail: her preparer capabilities
do **not** apply inside her own return. She cannot self-review, and the UI says
so by name.

**Where that rule is enforced turned out to matter more than the rule.** It
lived on `edit-field` and `approve-field`, so you had to already be inside her
return, with a line selected, to find out — and getting inside meant typing a
URL, because her own return correctly never appears in her book. A rule you can
only discover by going somewhere you cannot get to is not enforced, it is
documented.

It is now a `view-return` check at the door of the return workspace, and the
refusal is the demo: *"On this return you are the taxpayer, not the staff —
Naomi Osei prepares it and Marcus Webb reviews it. Open it from your own side
instead."* Underneath it, the button that actually solves her problem. **A
denial that only says no leaves you on a dead page**; this one hands over the
right hat.

**The same check closed a hole one level down.** `view-all-returns` gated the
scope toggle on the returns list, which made the *list* honest and the product
not: the page said "preparers see returns assigned to them" while typing any
return's URL rendered it in full — another preparer's client, their documents,
their conversations. Identical in shape to the hole a client could walk through,
and found by asking why the walkthrough was telling anyone to paste a URL. The
palette is scoped the same way now: what a person can search is what they can
reach, which was already the rule for clients and was not being applied to
staff.

**The band has its own hue, because it is not a status.** It rendered `warn`, so
the loudest colour in the product said *"waiting on someone"* about which hat a
person was wearing — and the client-preview band rendered `ai`, which said *"a
machine produced this"* about a way of looking. Both are chrome modes and now
have chrome hues of their own, which is what let `warn` and `ai` go back to
meaning only what they say. Same bug class as the client avatar, which used to
render `warn` and therefore announced *"this person is a problem"* on every
screen they appeared on.

---

**Which hat you are wearing is a fact about where you are, not a setting.**
Stored, it needed an effect on one side and a click handler on the other to stay
in step with the route, and they fought — pressing *Firm workspace* set the
flag, the client layout set it straight back, and the mode band only cleared on
the second press. It also survived a persona switch, so arriving as Priya landed
on her personal return rather than her queue. Derived from the path, none of
that is expressible.

**A button that navigates somewhere it does not describe is worse than no
button.** *"See what Marcus has"* on the preparer's overview opened her own
exception queue — her cleared work, under his name. The overview states what he
has actually done instead: *"Marcus has signed off 2 of 6 changed lines"*, or
that he has sent lines back. She cannot open his screen, and she does not need
to; she needs to know where it is.

**A denial has to describe something reachable.** `/firm/returns` refused every
preparer with *"preparers see returns assigned to them"* — a reason that named a
view the product did not have. The capability belongs on the **scope**, not the
page: your own book is never in question, and *Whole firm* is the locked
control, with the reason on it.

**Search is part of the capability layer, not a convenience on top of it.** It
indexed the whole firm for every viewer, so a client could route into
`/firm/returns` from their own home screen — a permission hole dressed as a
feature. A client's index is their return, their documents and their messages.

**A second firm role is what proves the architecture, not the persona menu.**
The reviewer is not the preparer's screen with different words on it. A
preparer's job is a *walk* — thirty-three lines, decide each one, finish line. A
reviewer's is a *scan*: "is anything wrong?", and the answer comes from seeing
the changes beside each other rather than in sequence. So Marcus gets one list
of **the six lines a human touched**, all at once, with the other twenty-three
counted rather than shown. A reviewer made to re-read the whole return is a
reviewer who rubber-stamps it. Same shell, same `<Value>`, same trace panel,
same AI cards — a different question over identical data.

**"Assigned to me" is not "actionable by me".** Scoping a reviewer's queue to
the returns he owns puts a return still in Intake at the top with a score of
135, which he can do nothing about. So `nextAction` is *viewer-relative*: a
return in internal review is a blocker to the preparer and the job itself to the
reviewer. One function, and every bucket, count and focus set follows from it.
Writing it from a single point of view is what made a review manager's dashboard
say **"0 returns"** while thirty-one of his sat in the queue.

**The sharpest permission in the product is one a reviewer does not have.** He
cannot retype a figure he thinks is wrong — `can('edit-field')` refuses him,
with the reason on the control: *"Reviewers query a figure rather than retyping
it, so the change stays recorded against the preparer who made it."* Retyping
would destroy the record that review exists to protect. He sends it back
instead, and the correction is made by the person accountable for it.

**And he cannot file.** `can('sign-off')` refuses every firm user by design, so
the end of review is **Release to Carla for signature**, never "File". The
button says what the rule is rather than the rule being inferred from a button
that is missing.

---

## 06 · Return Status & Progress
> *Evaluating: shared mental models, status legibility, and appropriate detail by audience.*

**Status is derived, never typed — from the *live* task list, not the seeded
one.** `deriveStatus` originally took "extra tasks" and added them to the seeded
set, which could only ever add. But a session closes seeded tasks as well as
creating them, so the header went on reading *"2 open · 1 overdue"* after the
work that closed them. It now takes the merged list outright.

A free-text status field is precisely what causes "In Progress" to mean six
different things. Here it is computed:

```
stage    — furthest completed gate in a fixed 7-stage pipeline
owner    — whoever holds the earliest-due open blocking task
blockers — count of open blocking tasks
```

It renders everywhere as a **triplet**, never a single word:
`Preparation · waiting on Carla · 2 open · 1 overdue`. Because all three parts
come from the work itself, they cannot drift apart from it.

**One state, two renderings, shown side by side.** Both panels on the status
screen come from the same `deriveStatus()` call. The client sees
*"We're preparing your return · One thing we need from you"*; the firm sees
`gate 3 of 7 · 8d in stage · 2 blockers · e-file in 34d`.

**Internal blockers are withheld from the client on purpose.** The brief flags
this as a constraint, not a footnote. Surfacing firm-side blockers to a client
creates anxiety without giving them an action.

**The hand-off is gated, and that is a domain rule rather than a UI opinion.** A
return does not go to a reviewer while client questions that bear on the figures
are still open — reviewing an incomplete return burns the reviewer's pass and
guarantees rework, so firms hold it in preparation until the open-items list is
clear. The completion screen therefore says *"Not ready for review — 1 question
is still with Carla. A reviewer cannot sign off on figures that may still
change."* It is overridable in one click, with the reason recorded, because
immaterial items genuinely do get waived and a system that cannot be overridden
gets worked around instead.

---

## 07 · An Actionable Dashboard
> *Evaluating: action-orientation, prioritisation logic, and dashboard information design.*

**The landing page answers one question, so the top of it is one answer.** A
single "Start here" card before any list, then up to three more for the day, then
the whole book. Every row states an action and its size, not a status:
*"Preparation · waiting on Priya"* describes a state, *"Clear 8 exceptions"* is
something you can press.

**"Today" is not "everything actionable".** The first build headlined *37 returns
need you* — technically true and useless, since nobody works 37 returns in a day,
and saying so contradicts the one thing the page is for. A return earns a place
in today's focus by being both actionable and time-critical: inside the deadline
window, or already late on something.

**The ranking is real logic over the dataset**, weighted by deadline proximity
(quadratic, not linear — a deadline four days out should dominate one four weeks
out), whether the firm is the bottleneck, time in stage, review SLA, AI risk
flags, and negative terms for snoozed and waiting-on-client.

**Every row explains its own rank.** Open the score chip: *"Deadline in 8 days
+27 · 8 exceptions to clear +48 · You are the bottleneck +25 · Large return, 412
documents +13."* A ranked machine output that cannot explain itself is one people
quietly stop trusting — which is challenge 10's problem wearing different
clothes, so it uses the same disclosure pattern.

**Two flaws the ranking had, found by using it.** A return was being penalised
−20 as "waiting on the client" while the preparer had eight things she could do
on it that morning; and the firm only counted as a bottleneck if it happened to
hold the *earliest-due* blocking task. Both are now fixed: the firm is a
bottleneck if it holds any blocking task, and work you can do beats work you are
waiting on. **Size is a scheduling signal too** — a 412-document return with
eight open questions is hours, a five-document one is minutes, and with a hard
deadline eight days out you start the long job first or it does not fit.

**"Your turn" instead of your own name, 22 times.** Small, but repeating the
viewer's name down a column of their own queue is noise where an instruction
should be.

**Managers get the same data, aggregated differently** — by assignee, with
bottleneck detection, over the whole 320-return book.

---

**A row that reads as one object behaves as one.** The whole queue card is the
target, not the button in the corner of it — the button stays, because it names
what the click does, but it is no longer the only place the click works. The
score popover inside the card stops the event, so *"why is this first?"* does
not double as *"open it"*.

**A day's work is chosen once and does not refill.** The focus set was the top
four of a live ranking, so clearing one pulled the next in behind it and the
headline read *"4 returns need you today"* for ever. A number that cannot move
is not information. Today's list is picked once and kept — **"3 returns left
today · 1 cleared"** — and the rest of the book is a scroll away, not gone.

Uncapping it to be honest was worse: *"37 returns are urgent today"*, because in
April every 1040 is inside the deadline window. **Urgency stops discriminating
at that point; capacity does not.** Four is what fits in a morning.

**But not refilling is not the same as not listening**, and the difference is
where this first got it wrong. Priya sent Ramirez to internal review; it became
the single highest-ranked thing Marcus had, sat at the top of his book at 159 —
and his day still read *"4 returns left today"*, listing four returns that
Ramirez outranked. The page was arguing with itself on the one question it
exists to answer.

The distinction the fix turns on is **refilling versus arriving**. A return that
moves up because you cleared something above it did not become more important;
one that was **not yours to act on when the day was planned and is now** did not
move at all — it landed on your desk. So the plan stores two things: the list you
committed to, and everything that was already actionable when you committed to
it. Anything newly actionable is appended, and says so — *"New since you
started"*, and *"1 arrived since"* beside the count, so a number going **up** is
never unexplained either. Clearing an item cannot make another one newly
actionable, so the treadmill stays shut.

It is also the one moment in the demo where two people's screens visibly connect:
release a return as Priya, switch to Marcus, and his day is one longer.

**A reviewer has two units of work at two altitudes**, and collapsing them is
how single figures wait a fortnight inside a return nobody has opened. Whole
returns needing a verdict sit in the ranked queue; individual lines escalated to
him **by name** get their own strip. A line escalated to you by name also
outranks a return that merely landed in your stage — a real term in the scoring
function, and one that only exists because the reviewer role exists.

**His dashboard states his actual problem.** *"4 returns left today · 20
returns need your time overall · 10 have been with you a week or more."* A review manager is usually
the firm's bottleneck, and his own dashboard is the last place that should be
quiet about it.

---

## 08 · Clickable vs. Editable
> *Evaluating: affordance clarity and consistency across contexts.*

**One primitive, `<Value>`, is the only way any data point renders anywhere.**
Consistency becomes structural — you cannot show a value in a way the system
does not define without deliberately bypassing the component.

**Two orthogonal axes, deliberately kept apart:**

- **State** — what you can *do* with it (nine: readonly, derived, editable,
  ai-unverified, ai-verified, needs-approval, locked, conflict, overridden)
- **Provenance** — where it *came from* (seven: extracted, derived,
  client-attested, manual, carryforward, conflict, none)

Collapsing them into one enum is the usual mistake. It forces questions like
"is `locked` a state or a source?", and the vocabulary rots from there.

**Every state carries an icon and a shape, not only a colour** — so it survives
greyscale, colour-blindness, and video compression.

**The accent rule is always present, transparent when unused.** Without it, a
column of mixed states shifts horizontally as values change state and a return
stops scanning as a column of numbers. Tabular numerals do the same job
vertically. Small detail; it is the difference between a table that feels
engineered and one that feels assembled.

**One vocabulary, two renderings — and the second is where it earns its keep.**
Beside a single figure the state reads as an accent rule plus an icon. In the
forty-seven-line form view that is forty-seven icons scattered beside
forty-seven numbers, and the question a preparer actually asks — *which of these
still needs a person* — is answered by reading **down**, not across. So in a
table the rule moves from the figure to the row, and the state gets its own
terse monospaced column: `ai ✓ ml`, `∑`, `lock`, `≠`, `ovrd`. Same nine
meanings, not a tenth; `/design-system` shows both renderings side by side so a
divergence would be visible there first.

**The client sees the same nine states in her own language.** Identical
treatments, different words: *ai-verified* reads "checked by your preparer",
*locked* reads "set by law", *conflict* reads "we're confirming this". A
confidence score is information a taxpayer cannot act on; whether a person has
checked it is. The system does not fork — `<Value>` takes an `audience` prop
that swaps vocabulary and nothing else.

`/design-system` documents the whole contract.

---

**A control must look like what it does, not like what its state is called.**
`<Value state="editable">` rendered its pencil from the state, so a reviewer —
who cannot edit — saw an edit affordance on a client-attested figure. The
affordance follows the *capability* now. This challenge is easy to pass in a
legend and easy to fail in the one place a role changes.

**A questionnaire needs an ending.** Only the new client's had one; everyone
else's recorded answers and then said nothing, which leaves the client unsure
whether they are finished and the preparer unsure whether to wait. Every
questionnaire is now *sent*, once, deliberately — and says so afterwards.

**`locked` finally has a way in.** It has been in the affordance system since
day one and nothing in the workflow could reach it. Transmitting a return now
locks all thirty-three lines — *"Locked — this return was filed on 7 Apr. Filed
figures cannot be changed; an amendment is a new return."*

---

## 09 · Complexity Made Navigable
> *Evaluating: progressive disclosure, information hierarchy, and handling of scale.*

**412 documents on the flagship return, virtualised.** The brief is explicit that
the job is not to reduce the complexity but to make it navigable, so nothing is
hidden. Every route into the pile — search, type facet, confidence facet — is a
filter over the same list rather than a different screen, and every filter is
URL-encoded, so a filtered view is shareable.

**"Exceptions only" is the mechanism a professional actually lives in.** It
collapses 412 rows to the 20 that still need a person, and on the return itself
*Needs a person* collapses 33 lines to the 7 that are unresolved. That is the
honest answer to the challenge: the complexity is still all there, one click
away.

**The form view is a table, and its facets are chips.** *All lines 33 · Needs a
person 7 · Unverified AI 5 · Touched 0* — four readings of the same forty-seven
lines, each a URL parameter, so a filtered reading of a return is a link you can
send. Rows are 32px; section headings get a full line of air above them. The
sidebar of section anchors it replaced was a third column the split pane could
not afford, and section navigation matters less when the whole return is one
scroll.

**Two readings of one return need a door that opens both ways.** Queue and Form
are modes over the same data, and the way into Form was a stat on the overview
while the only way out was a ghost button in a sidebar corner — so people escaped
by clicking the tab they were already on. Both are now a segmented control that
stays on screen inside either, with the current option marked. **A control that
takes you into a view belongs inside that view.**

**Collapsing never loses signal.** A collapsed section still reports
`14 lines · 2 need review`, so you can close it without losing track of it.

Plus ⌘K across every object type, grouped by type — and it sits at full width in
the middle of the chrome, because it is the fastest path from anywhere to
anything and a corner is not where you put that.

---

## 10 · Trustworthy AI
> *Evaluating: trust design, appropriate transparency, and correction workflows.*

**No real AI, by design.** The brief says to fake it; a stub returning plausible
JSON is the intended approach. Every AI output conforms to one contract, so a
user learns to read AI output once instead of per screen.

**Transparency is handled by disclosure depth, not by omission:**

- *default* — should I trust this? → band, claim, evidence, what to do
- *expanded* — why? → exact score, model, alternatives considered

**Confidence shows as a band, not `0.87`.** A raw score asks the reader to invent
a threshold; a band states the one the product already uses. The number is one
click away for anyone who wants it.

**The AI names its own blind spots.** *"Not verified: cannot tell which form the
payer considers authoritative — the correction box is not checked on either."*
A system that admits what it did not check earns the benefit of the doubt on
what it did. It is also the part almost nobody builds.

**Correction never breaks the workflow.** Double-click the value — no modal, no
mode, no navigation. The field becomes `overridden`, keeps the original in the
trace, and offers undo.

**Dependents flag for recompute rather than silently changing — but only the ones
that carry judgement.** A number moving on its own while you are reading
somewhere else is the fastest way to lose someone's trust. But the opposite
error is just as bad: making a preparer press *Recompute* on a subtotal that
adds up its own inputs is busywork dressed as rigour, and leaving it unpressed
means the return displays arithmetic that disagrees with itself.

So the line is drawn at judgement. **Derived totals re-total silently** — lines
9, 11, 14, 15, 18, 22, 24, 33, 34 and 35a, with line 16 running the real 2025
MFJ bracket table. **Lines carrying a judgement are flagged and never moved**:
line 13's QBI deduction is being held by a reviewer, so it must not change
underneath him. Re-running line 8 takes it from $44,200 to $45,550, flags line
13, and recomputing that takes QBI from $8,840 to $9,110 — after which every
total below re-runs itself and the refund moves from $6,364 to $6,127.
