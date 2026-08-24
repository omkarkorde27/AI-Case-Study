# Meridian

A prototype client-and-CPA tax platform, built from scratch for the MiraFlores AI
case study. It covers all ten product challenges as facets of **one product**
rather than ten separate demos.

Live: _(add your Vercel URL here)_

```bash
npm install
npm run dev        # http://localhost:3000
```

Start at **[/demo](http://localhost:3000/demo)** — it maps every challenge to a
direct link, including the edge cases that are otherwise easy to miss on a
412-document return.

If you would rather see it work than poke at it,
**[VIDEO-SCRIPT.md](VIDEO-SCRIPT.md)** walks one return from the single client
question holding it up to the moment it is filed. Every challenge shows up where
the work needs it, which is the argument the product is making.

---

## What is genuinely wired up vs simulated

This is the honest version. The case study asks for it explicitly, and the
distinction matters more than the feature list.

### Real

| | |
|---|---|
| **Every screen and interaction** | Nothing is a static image or a click-through mock. |
| **Navigation & deep linking** | The overlay stack, breadcrumbs, and URL-restored state. Paste any URL into a fresh tab and it comes back identical — selected field, open document, highlighted region, and the overlay stack, three levels deep. |
| **Capability layer** | One `can(user, action, target)` function in [`lib/capabilities/can.ts`](lib/capabilities/can.ts). Nav visibility, control state, field editability, thread visibility, which returns you can open, what the search index contains, and the "why is this disabled" copy all derive from it. Nothing forks by role, and every denial carries a reason — a preparer typing a colleague's return URL is told who holds it instead. |
| **Status derivation** | `deriveStatus()` computes stage, owner and blockers from the task graph. There is no status field to type, so it cannot drift. |
| **Prioritisation logic** | A real scoring function over the seeded dataset ([`lib/graph/index.ts`](lib/graph/index.ts)), with a per-row breakdown of the terms that produced the rank. Today's list is planned once and never refills — but a return that becomes yours to act on *after* the day was planned is appended and marked, so releasing a return as Priya makes Marcus's day one longer. |
| **Traceability resolution** | `traceField()` walks a return line to its derivation, its source documents, and the exact region on the page. |
| **Search, filtering, virtualisation** | Faceted filters are URL-encoded and therefore shareable. Long lists render a window. |
| **The dataset** | 320 returns, ~2,600 documents, deterministic from seed 42 — same world on every machine and every build. |
| **The design system** | Tokens in [`app/globals.css`](app/globals.css): one meaning per hue, a type scale with a real midrange, and density as a CSS variable swap that firm and client surfaces share. Row heights are declared once in [`lib/density.ts`](lib/density.ts) because the virtual lists position rows by arithmetic. |
| **The full lifecycle** | Intake → documents → preparation → internal review → client signature → e-file → filed, driven entirely by what the three roles do. Approving, sending a line back, releasing for signature, signing and transmitting all change the same derived state every surface reads — including locking all 33 lines once the return is filed. |
| **The onboarding flow** | The new client's four beats ([`lib/seed/onboarding.ts`](lib/seed/onboarding.ts)) are hardcoded, but their *sequencing* is real: a step is done because its task is closed, uploading files a document onto the return, and completing a step raises the next one. Every surface — his nav, documents, questions, messages, return, and the preparer's queue — reads that same state. |

### Simulated

| | |
|---|---|
| **All AI output** | [`lib/seed/content.ts`](lib/seed/content.ts) returns pre-authored objects. **No model, no API key, no network call.** Confidence scores, reasoning, evidence, uncertainty and alternatives are written by hand. |
| **Document contents** | Forms are *rendered* React components ([`components/docs/DocumentRender.tsx`](components/docs/DocumentRender.tsx)), never parsed from a file. No OCR exists here. |
| **Extraction** | The link between a document region and a return line is authored, not computed. |
| **Users and auth** | The persona switcher stands in for login. Everything downstream of it is the real role architecture. |
| **The preparer's replies during onboarding** | Priya's three responses to the new client are scripted per step ([`lib/seed/onboarding.ts`](lib/seed/onboarding.ts)). They are named here because a client's entire sense of whether anything is happening comes from that thread — a preparer who never replies would be a worse lie than a simulated one. |
| **Network** | [`lib/api/index.ts`](lib/api/index.ts) resolves from memory on a timer. The dashboard consumes it asynchronously with a real loading state; other screens read the graph directly. |
| **Persistence** | Corrections, answers and composed messages live in React state. Reloading restores the seeded world. |

---

## Where each challenge lives

| # | Challenge | Where |
|---|---|---|
| 01 | Source Document Traceability | `/firm/returns/r_0142/review` — select any line |
| 02 | Client & CPA Collaboration | `/messages`, and threads anchored throughout |
| 03 | Where to Start | `/client` as **Owen Hollis** — four beats, each raising the next. *Replay client first run* on `/demo` resets the account, not just the screen |
| 04 | Getting Lost Between Parts of the App | The overlay stack and Context Rail, everywhere |
| 05 | Role-Aware Experiences | Persona menu, top right. **Marcus Webb** for the reviewer's own queue and screen; *My return* as Priya for the two-hats case |
| 06 | Return Status & Progress | `/firm/returns/r_0142/status` |
| 07 | An Actionable Dashboard | `/firm` |
| 08 | Clickable vs. Editable | `/design-system`, demonstrated across five screens |
| 09 | Complexity Made Navigable | `/firm/returns/r_0142/documents` — 412 documents |
| 10 | Trustworthy AI | AI cards on any unverified or conflicted line |

---

## Architecture

```
routes ── shell (one shell, re-skinned by role) ── design system (<Value>)
                          │
                    capability layer      can(user, action, ref)
                          │
                     mock API             simulated latency
                          │
                     graph layer          traceField · deriveStatus · rankQueue
                          │
                     seed layer           deterministic, seed 42
```

The primitive that holds it together is a typed pointer, `Ref = { type, id }`.
Threads anchor to a `Ref`. Tasks anchor to a `Ref`. AI evidence points at a
`Ref`. Navigation resolves a `Ref`. Building that resolver once is why
challenges 01, 02, 04 and 09 stopped being separate problems.

Two decisions did most of the work:

- **`<Value>` is the only way any data point renders.** Consistency is
  structural rather than a convention that decays by screen four. Its nine
  states are documented at `/design-system`, in both of its renderings — inline
  beside a figure, and as a column in a dense table.
- **Status is derived, never typed.** A free-text status field is precisely
  what causes "In Progress" to mean six different things to six people. The
  same rule runs throughout: a return's outcome, whether a questionnaire has
  been sent, and how far through the current gate the work is are all computed,
  never stored, so none of them can drift from the lines underneath.

The visual system is the third. Dark chrome around a light work surface, one
meaning per hue, the figure a screen is about at 44px in tabular mono, real
density contrast between firm and client, and split panes wherever both halves
are the work. The reasoning is in [DECISIONS.md](DECISIONS.md#the-visual-system).

Detailed reasoning per challenge is in [DECISIONS.md](DECISIONS.md).

---

## Known limits

- Desktop-first. The return workspace assumes ≥1280px for the side-by-side rail
  (≥1024px for the exception queue's evidence pane); below that, the same content
  opens in the overlay stack instead. It is not designed for phones.
- Split-pane widths are remembered for the session, not persisted — like
  everything else here, a reload restores the seeded world.
- Deep content (return lines, questionnaire) is generated lazily per return, so
  the *first* open of an unvisited return does slightly more work than a revisit.
- The flagship return `r_0142` is hand-authored so its arithmetic ties out and
  every edge case is present. Other returns are plausible but generated.
- One committed appearance — dark chrome around a light work surface — rather
  than a theme switcher. A tax review surface wants a single predictable
  rendering, and a second theme is surface area that earns nothing here.
