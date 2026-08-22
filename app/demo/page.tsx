'use client';

import { useRouter } from 'next/navigation';
import { getUser } from '@/lib/graph';
import { AppShell } from '@/components/shell/AppShell';
import { Avatar, Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { useSession } from '@/components/shell/session';
import { useWork } from '@/lib/work/store';
import { NEW_CLIENT_RETURN_ID } from '@/lib/seed/onboarding';
import { FLAGSHIP_RETURN_ID } from '@/lib/seed/buildWorld';

/* ==================================================================
   The reviewer's map.

   Every challenge has at least one URL that lands directly on the thing worth
   looking at — including the edge cases, which are otherwise easy to miss on a
   400-document return. Everything here is a normal link: the state is in the
   query string, which is the same mechanism the product uses for deep linking.
   ================================================================== */

const R = '/firm/returns/r_0142';

type Jump = { label: string; href: string; note: string; persona?: string };
type ChallengeCard = { n: string; title: string; evaluating: string; jumps: Jump[] };

const CHALLENGES: ChallengeCard[] = [
  {
    n: '01', title: 'Source Document Traceability',
    evaluating: 'Traceability, transparency, side-by-side review, and how defensible AI output feels.',
    jumps: [
      { label: 'Two W-2s summed onto one line', href: `${R}/review?field=f_0142_1a&doc=doc_0142_000&page=1&region=rg_0142_000_box1`, note: 'Click either source in the chain — the viewer jumps to that box, not that page.' },
      { label: 'A transformation, not a copy', href: `${R}/review?field=f_0142_2b&doc=doc_0142_002&page=1&region=rg_0142_002_box1`, note: 'Box 1 minus the §103 municipal exclusion, with the rule named.' },
      { label: 'Two sources disagree', href: `${R}/review?field=f_0142_3a&doc=doc_0142_003&page=1&region=rg_0142_003_box1b`, note: 'No value is chosen. Picking one silently is the failure mode.' },
      { label: 'A human broke the chain', href: `${R}/review?field=f_0142_25a&doc=doc_0142_005&page=1&region=rg_0142_005_box2`, note: 'Override after a corrected W-2c. Original preserved and shown.' },
      { label: 'The source changed underneath', href: `${R}/review?field=f_0142_8&doc=doc_0142_007&page=1&region=rg_0142_007_box2`, note: 'Amended K-1 uploaded after extraction ran — trace flagged stale.' },
      { label: 'No document at all', href: `${R}/review?field=f_0142_4b`, note: 'Client-attested figure. Shown as such rather than left blank.' },
    ],
  },
  {
    n: '02', title: 'Client & CPA Collaboration',
    evaluating: 'Collaboration design, permissions, contextual communication, and task ownership.',
    jumps: [
      { label: 'An internal thread', href: `${R}/review?field=f_0142_8&stack=thread:th_0142_b`, note: 'Then hit “View as client” in the top bar — the notes leave the DOM.' },
      { label: 'An overdue request with an owner', href: `${R}/documents?stack=thread:th_0142_a`, note: 'Ownership is derived from the last unfulfilled request, never hand-set.' },
      { label: 'The client sent the wrong document', href: `${R}/documents?stack=thread:th_0142_c`, note: 'Answered, but not resolved — the request stayed open until the right file arrived.' },
      { label: 'The messages surface', href: '/messages', note: 'A view over anchored threads. Note there is no “new message” button.' },
    ],
  },
  {
    n: '03', title: 'Where to Start',
    evaluating: 'First-run clarity, information hierarchy, and reducing time-to-first-action.',
    jumps: [
      { label: 'First login as a brand-new client', href: '/client', persona: 'u_owen', note: 'Use “Replay first run” below first. One card, one action, one accent.' },
      { label: 'The same shell after onboarding', href: '/client', persona: 'u_carla', note: 'Deferred nav unlocks, the hero is replaced, the rail compacts.' },
    ],
  },
  {
    n: '04', title: 'Getting Lost Between Parts of the App',
    evaluating: 'Navigation design, orientation, and preserving context across a connected workflow.',
    jumps: [
      { label: 'Three levels deep, restored from a URL', href: `${R}/review?field=f_0142_1a&doc=doc_0142_000&page=1&region=rg_0142_000_box1&stack=document:doc_0142_000,thread:th_0142_a`, note: 'Field selected, document open, region highlighted, two overlays stacked. Escape pops one.' },
      { label: 'A link to something you cannot see', href: `${R}/review?stack=thread:th_0142_b`, persona: 'u_carla', note: 'As the client: resolves to an explanation, not a 404.' },
    ],
  },
  {
    n: '05', title: 'Role-Aware Experiences',
    evaluating: 'Role architecture, permission clarity, and context-switching design.',
    jumps: [
      { label: 'A preparer with a personal return', href: '/firm', persona: 'u_priya', note: 'Then use “My return” in the top bar. The chrome band changes; she cannot self-review.' },
      { label: 'A reviewer’s own queue and screen', href: '/firm', persona: 'u_marcus', note: 'A different book, a different unit of work, and one thing he cannot do: retype a figure.' },
      { label: 'The reviewer’s verdict', href: `${R}/review`, persona: 'u_marcus', note: 'Use “Hand Ramirez to Marcus” above first. Six changed lines, sign off or send back.' },
    ],
  },
  {
    n: '06', title: 'Return Status & Progress',
    evaluating: 'Shared mental models, status legibility, and appropriate detail by audience.',
    jumps: [
      { label: 'One state, two renderings, side by side', href: `${R}/status`, note: 'Both panels come from the same deriveStatus() call. Internal blockers are withheld from the client on purpose.' },
    ],
  },
  {
    n: '07', title: 'An Actionable Dashboard',
    evaluating: 'Action-orientation, prioritisation logic, and dashboard information design.',
    jumps: [
      { label: 'The ranked queue', href: '/firm', persona: 'u_priya', note: 'Open the score chip on any row for the terms that put it there.' },
      { label: 'A reviewer’s queue over the same book', href: '/firm', persona: 'u_marcus', note: 'Returns to review and lines escalated to him by name. “Whole firm” then “By assignee” for bottleneck detection.' },
    ],
  },
  {
    n: '08', title: 'Clickable vs. Editable',
    evaluating: 'Affordance clarity and consistency of the interaction system across contexts.',
    jumps: [
      { label: 'The legend', href: '/design-system', note: 'Nine states, seven provenances, and why the accent rule is always present.' },
      { label: 'The same nine states in the wild', href: `${R}/review`, note: 'And again on the questionnaire, the document list, and the queue.' },
    ],
  },
  {
    n: '09', title: 'Complexity Made Navigable',
    evaluating: 'Progressive disclosure, information hierarchy, and handling of scale.',
    jumps: [
      { label: '412 documents, virtualised', href: `${R}/documents`, note: 'Scroll it. Then filter by type or confidence — the filters live in the URL.' },
      { label: 'Exceptions only', href: `${R}/documents?exceptions=1`, note: 'The same list collapsed to what still needs a person.' },
      { label: 'Exceptions on the return itself', href: `${R}/review`, note: 'Tick “Exceptions only” in the left rail — 33 lines become the handful that matter.' },
    ],
  },
  {
    n: '10', title: 'Trustworthy AI',
    evaluating: 'Trust design, appropriate transparency, and correction workflows.',
    jumps: [
      { label: 'A warning that names its own blind spot', href: `${R}/review?field=f_0142_3a`, note: '“Not verified: the correction box is not checked on either form.”' },
      { label: 'Band by default, score on request', href: `${R}/review?field=f_0142_2b`, note: 'Expand the card for the exact score, model, and alternatives considered.' },
      { label: 'Correct without leaving the workflow', href: `${R}/review?field=f_0142_13`, note: 'Double-click the value. No modal. Dependents flag for recompute rather than moving on their own.' },
    ],
  },
];

const REAL = [
  'Every screen, component and interaction',
  'Navigation, the overlay stack, deep links and URL-restored state',
  'The capability layer — nav, controls and copy all derive from can()',
  'Status derivation from the task graph',
  'Dashboard prioritisation scoring and its explanation',
  'Trace resolution from a return line to a document region',
  'Search, faceted filtering, and list virtualisation',
  'The seeded dataset: 320 returns, 2,600+ documents, deterministic from seed 42',
];

const SIMULATED = [
  'Document contents — rendered from mock data, never parsed from a file',
  'All AI output — a TypeScript stub returning pre-authored JSON. No model, no API key.',
  'Extraction and confidence scores',
  'Network latency and loading states',
  'Users and authentication — the persona switcher stands in for login',
  'Persistence — edits live in memory and reset on reload',
];

export default function DemoPage() {
  const session = useSession();
  const { restartOnboarding, resetWork, handToReviewer } = useWork();
  const router = useRouter();

  function go(href: string, persona?: string) {
    if (persona) session.setUserId(persona);
    router.push(href);
  }

  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-4 px-6 py-6">
          <header>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Demo controls</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
              A map into the prototype. Every link below lands directly on the thing worth
              looking at, including the edge cases — which are otherwise easy to miss on a
              412-document return.
            </p>
          </header>

          <Panel>
            <PanelHeader icon="user" title="Session" subtitle="Reset anything that only happens once." />
            <div className="flex flex-wrap items-center gap-2 px-3 py-3">
              {/* Replaying has to put the account back, not just re-show the
                  screen: a first run with three closed tasks behind it is a
                  screenshot of one, not the thing itself. */}
              <Button
                icon="refresh"
                onClick={() => {
                  restartOnboarding(NEW_CLIENT_RETURN_ID);
                  session.setReplayFirstRun(false);
                  go('/client', 'u_owen');
                }}
              >
                Replay client first run
              </Button>
              {/* So the reviewer's sitting can be watched on its own, rather
                  than only after working through the preparer's morning. */}
              <Button
                icon="check"
                onClick={() => { handToReviewer(FLAGSHIP_RETURN_ID); go(`/firm/returns/${FLAGSHIP_RETURN_ID}/review`, 'u_marcus'); }}
              >
                Hand Ramirez to Marcus
              </Button>
              <Button icon="x" onClick={() => session.clearWorkingSet()}>Clear working set</Button>
              <Button
                icon="undo"
                onClick={() => { resetWork(); session.resetSession(); router.push('/firm'); }}
              >
                Reset everything
              </Button>
              <Meta className="ml-auto">
                Signed in as <strong className="text-ink">{session.user.name}</strong> · {session.user.title}
              </Meta>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-line px-3 py-2.5">
              {['u_priya', 'u_marcus', 'u_owen', 'u_carla'].map((id) => {
                const u = getUser(id)!;
                return (
                  <button
                    key={id}
                    onClick={() => go(u.side === 'firm' ? '/firm' : '/client', id)}
                    className={cx(
                      'flex items-center gap-1.5 rounded-sm border px-2 py-1 text-2xs transition-colors',
                      session.user.id === id ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line hover:bg-sunken',
                    )}
                  >
                    <Avatar initials={u.initials} size={16} tone={u.side === 'client' ? 'client' : 'brand'} />
                    {u.name}
                  </button>
                );
              })}
            </div>
          </Panel>

          {CHALLENGES.map((c) => (
            <Panel key={c.n}>
              <PanelHeader
                title={<span className="flex items-baseline gap-2 normal-case">
                  <span className="tnum text-ink-subtle">{c.n}</span>
                  <span className="text-sm">{c.title}</span>
                </span>}
                subtitle={<><span className="font-medium text-ink-muted">Evaluating: </span>{c.evaluating}</>}
              />
              <ul>
                {c.jumps.map((j) => (
                  <li key={j.href + j.label}>
                    <button
                      onClick={() => go(j.href, j.persona)}
                      className="flex w-full items-start gap-2.5 border-b border-line px-3 py-2 text-left last:border-0 hover:bg-sunken"
                    >
                      <Icon name="arrowRight" size={13} className="mt-0.5 shrink-0 text-brand" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-ink">{j.label}</span>
                        <Meta className="block">{j.note}</Meta>
                      </span>
                      {j.persona && (
                        <Chip tone="warn" icon="user">as {getUser(j.persona)?.name.split(' ')[0]}</Chip>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}

          <Panel>
            <PanelHeader icon="info" title="What is real versus simulated" />
            <div className="grid gap-px bg-line sm:grid-cols-2">
              <div className="bg-surface px-3 py-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-2xs font-semibold tracking-wide text-ok uppercase">
                  <Icon name="check" size={12} /> Genuinely wired up
                </p>
                <ul className="space-y-1">
                  {REAL.map((r) => <li key={r} className="text-2xs text-ink-muted">{r}</li>)}
                </ul>
              </div>
              <div className="bg-surface px-3 py-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-2xs font-semibold tracking-wide text-ai uppercase">
                  <Icon name="sparkle" size={12} /> Simulated
                </p>
                <ul className="space-y-1">
                  {SIMULATED.map((r) => <li key={r} className="text-2xs text-ink-muted">{r}</li>)}
                </ul>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </AppShell>
  );
}
