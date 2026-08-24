'use client';

import { useState } from 'react';
import { ValueState } from '@/lib/types';
import { AppShell } from '@/components/shell/AppShell';
import { Avatar, Button, Chip, Count, Meta, Panel, PanelHeader, Tag } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import {
  BAND_META, CLIENT_STATE_META, PROVENANCE_META, STATE_META, StateCode, Value, ConfidenceDot, bandOf,
} from '@/components/ds/Value';

/* ==================================================================
   Challenge 08 — the legend.

   Every data point in the application renders through `<Value>`. This page is
   that component's contract, written down: nine states, what each one means,
   and where the reader will meet it. It exists so the system is auditable —
   both by a reviewer and by whoever extends this later.
   ================================================================== */

const EXAMPLES: Record<ValueState, { value: number | null; props: Record<string, unknown>; where: string }> = {
  readonly: { value: 0, props: {}, where: 'Lines with no source and nothing to do — e.g. 1040 line 17 when Schedule 2 is empty.' },
  derived: { value: 134230, props: {}, where: 'Totals and subtotals. Line 9, line 11, line 15, line 33.' },
  editable: { value: 7500, props: {}, where: 'Client-attested figures and any line a preparer may type. Questionnaire answers.' },
  'ai-unverified': { value: 840, props: { confidence: 0.88 }, where: 'Freshly extracted values before a person has checked them. The default state of most of a new return.' },
  'ai-verified': { value: 96600, props: { verifiedBy: 'PR' }, where: 'Anything a preparer has confirmed. Carries their initials.' },
  'needs-approval': { value: 4480, props: {}, where: 'Figures a reviewer must sign off — QBI deduction, credits.' },
  locked: { value: 30000, props: { lockedReason: 'Statutory amount — standard deduction for married filing jointly, tax year 2025.' }, where: 'Statutory amounts, and everything on a filed return.' },
  conflict: { value: null, props: { conflictCount: 2 }, where: 'Two documents disagree. No value is chosen — picking one silently is the failure mode.' },
  overridden: { value: 16368, props: { overriddenBy: 'PR', overriddenFrom: 15468, selected: true }, where: 'Where a person replaced an AI value. The original stays in the trace.' },
};

export default function DesignSystemPage() {
  return (
    <AppShell>
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-4 px-6 py-6">
          <header>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Interaction system</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
              Two orthogonal axes, deliberately kept apart. <strong className="text-ink">State</strong> answers
              what you can do with a value. <strong className="text-ink">Provenance</strong> answers where it came
              from. Collapsing them into one enum is the usual mistake — it forces questions like
              “is <em>locked</em> a state or a source?”, and the vocabulary rots from there.
            </p>
          </header>

          <StatesTable />
          <ClientVoiceTable />
          <ProvenanceTable />
          <ConfidenceSection />
          <AlignmentNote />
          <LabellingSection />
          <ToneSection />
          <ButtonSection />
          <DensitySection />
        </div>
      </div>
    </AppShell>
  );
}

function StatesTable() {
  const [selected, setSelected] = useState<ValueState | null>(null);
  return (
    <Panel>
      <PanelHeader
        icon="grid" title="Nine value states"
        subtitle="Each carries an icon and a shape, not only a colour — so it survives greyscale, colour-blindness and video compression."
      />
      <div className="grid grid-cols-[190px_150px_70px_1fr] items-center gap-x-3 border-b border-line bg-raised px-3 py-1.5">
        <Meta className="font-semibold tracking-wide uppercase">State</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Inline</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Column</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Meaning</Meta>
      </div>
      {(Object.keys(STATE_META) as ValueState[]).map((state) => {
        const meta = STATE_META[state];
        const ex = EXAMPLES[state];
        const open = selected === state;
        return (
          <div key={state} className="border-b border-line last:border-0">
            <div
              onClick={() => setSelected(open ? null : state)}
              className="grid cursor-pointer grid-cols-[190px_150px_70px_1fr] items-center gap-x-3 px-3 py-2 hover:bg-sunken"
            >
              <span className="flex items-center gap-1.5">
                <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} className="text-ink-subtle" />
                <code className="rounded-xs bg-sunken px-1 py-px font-mono text-2xs text-ink">{state}</code>
              </span>
              <span className="w-[150px]">
                <Value state={state} value={ex.value} {...ex.props} />
              </span>
              {/* The second rendering. In a dense table the state reads better
                  down a column than beside each figure, so the vocabulary has
                  a terse form — same nine meanings, not a tenth. Wrapped, not
                  bare: `readonly` renders nothing at all, and a grid cell that
                  disappears takes the next column with it. */}
              <span>
                <StateCode state={state} verifiedBy="ml" />
              </span>
              <span className="text-xs text-ink-muted">{meta.meaning}</span>
            </div>
            {open && (
              <div className="border-t border-line bg-raised px-3 py-2.5 pl-8">
                <Meta className="block font-semibold tracking-wide uppercase">Where you meet it</Meta>
                <p className="mt-1 text-xs text-ink-muted">{ex.where}</p>
              </div>
            )}
          </div>
        );
      })}
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        The same nine states appear on the return review grid, the questionnaire,
        document metadata, the dashboard queue and the client summary. Five screens,
        one vocabulary — and where the surface is a table, the accent rule moves
        from the figure to the row so the column above reads as a stripe.
      </p>
    </Panel>
  );
}

/* The strongest single argument that the system does not fork by audience:
   the same nine states, the same rendering, two vocabularies. Rendered from
   both constants side by side so a divergence would be visible here first. */
function ClientVoiceTable() {
  return (
    <Panel>
      <PanelHeader
        icon="user" title="The same nine, in the client's voice"
        subtitle="One state model, two vocabularies. A taxpayer is never shown the word “unverified” — but they are looking at the same value in the same state."
      />
      <div className="grid grid-cols-[150px_1fr_1fr] gap-x-3 border-b border-line bg-raised px-3 py-1.5">
        <Meta className="font-semibold tracking-wide uppercase">Rendering</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Firm reads</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Client reads</Meta>
      </div>
      {(Object.keys(STATE_META) as ValueState[]).map((state) => (
        <div key={state} className="grid grid-cols-[150px_1fr_1fr] items-start gap-x-3 border-b border-line px-3 py-2 last:border-0">
          <span className="w-[150px]">
            <Value state={state} value={EXAMPLES[state].value} {...EXAMPLES[state].props} />
          </span>
          <span>
            <span className="block text-xs font-medium text-ink">{STATE_META[state].label}</span>
            <Meta className="mt-0.5 block">{STATE_META[state].meaning}</Meta>
          </span>
          <span>
            <span className="block text-xs font-medium text-ink">{CLIENT_STATE_META[state].label}</span>
            <Meta className="mt-0.5 block">{CLIENT_STATE_META[state].meaning}</Meta>
          </span>
        </div>
      ))}
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        Both columns come from the constants the components themselves read, so
        this page cannot drift from what ships. Adding a tenth state without
        writing client copy for it would show up here as a hole.
      </p>
    </Panel>
  );
}

function ProvenanceTable() {
  return (
    <Panel>
      <PanelHeader icon="link" title="Seven provenances" subtitle="Where a value came from. Independent of what you can do with it." />
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {Object.entries(PROVENANCE_META).map(([key, m]) => (
          <div key={key} className="bg-surface px-3 py-2">
            <div className="flex items-center gap-2">
              <code className="rounded-xs bg-sunken px-1 py-px font-mono text-2xs text-ink">{key}</code>
              <span className="text-xs font-medium text-ink">{m.label}</span>
            </div>
            <p className="mt-0.5 text-2xs text-ink-subtle">{m.hint}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function ConfidenceSection() {
  return (
    <Panel>
      <PanelHeader
        icon="sparkle" title="Confidence, as a band"
        subtitle="A raw 0.87 asks the reader to invent a threshold. A band states the one the product already uses."
      />
      <div className="flex flex-wrap gap-3 px-3 py-3">
        {([[0.97, 92], [0.84, 75], [0.42, 0]] as const).map(([c, floor]) => (
          <div key={c} className="flex items-center gap-2 rounded-sm bg-sunken px-2.5 py-2">
            <ConfidenceDot confidence={c} />
            <span className="text-xs text-ink">{BAND_META[bandOf(c)].label}</span>
            <Meta className="tnum">≥ {floor}%</Meta>
          </div>
        ))}
      </div>
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        The exact score, the model name and the alternatives it considered are one
        disclosure click away inside the AI card. Default surface answers
        “should I trust this?”; the expansion answers “why?”.
      </p>
    </Panel>
  );
}

function AlignmentNote() {
  return (
    <Panel>
      <PanelHeader icon="list" title="Why the accent rule is always there" />
      <div className="px-3 py-3">
        <p className="mb-2.5 max-w-2xl text-xs text-ink-muted">
          Every state renders a 2px left rule — transparent when the state does not use one.
          Without that, a column of mixed states would shift horizontally as values change
          state, and a return stops scanning as a column of numbers. Tabular numerals do the
          same job vertically.
        </p>
        <div className="w-56 rounded-sm border border-line">
          {(['derived', 'ai-unverified', 'locked', 'conflict', 'ai-verified'] as ValueState[]).map((s) => (
            <div key={s} className="border-b border-line px-2 py-0.5 last:border-0">
              <Value state={s} value={EXAMPLES[s].value} {...EXAMPLES[s].props} />
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* Written down because the rule is the whole point: Chip was once the only
   labelling primitive, so it absorbed everything and every row read flat. */
function LabellingSection() {
  const rows = [
    {
      name: 'Chip', use: 'Status — stage, action owner, blockers.',
      test: 'It moves as work progresses.',
      demo: <span className="flex flex-wrap gap-1.5">
        <Chip tone="brand">Preparation</Chip>
        <Chip tone="warn" icon="user">Waiting on Carla</Chip>
        <Chip tone="danger" icon="alert">1 late</Chip>
      </span>,
    },
    {
      name: 'Tag', use: 'Attributes — provenance, form type, line number, due date.',
      test: 'It will still be true when the return is filed.',
      demo: <span className="flex flex-wrap gap-2.5">
        <Tag>Form 1040</Tag>
        <Tag>TY 2025</Tag>
        <Tag tone="ok" dot>High confidence</Tag>
        <Tag tone="neutral" icon="clock">Due in 8 days</Tag>
      </span>,
    },
    {
      name: 'Count', use: 'Quantities — a numeral and its unit.',
      test: 'You would read it aloud as a number.',
      demo: <span className="flex flex-wrap gap-3">
        <Count value={12} label="returns" />
        <Count value={3} tone="warn" label="outstanding" />
        <Count value={2} tone="danger" label="overdue" />
      </span>,
    },
  ];
  return (
    <Panel>
      <PanelHeader
        icon="list" title="Chip, Tag, Count"
        subtitle="Three labelling primitives kept apart. When one of them is the only one available it absorbs the other two, and every row ends up flat."
      />
      {rows.map((r) => (
        <div key={r.name} className="grid grid-cols-[86px_1fr] items-start gap-x-3 border-b border-line px-3 py-2.5 last:border-0">
          <code className="ident rounded-xs bg-sunken px-1 py-px text-xs text-ink">{r.name}</code>
          <div className="min-w-0">
            <p className="text-xs text-ink">{r.use}</p>
            <p className="mt-0.5 text-xs text-ink-subtle">Test: <em>{r.test}</em></p>
            <div className="mt-1.5">{r.demo}</div>
          </div>
        </div>
      ))}
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        Only Chip draws a box, because only Chip is reporting something that
        changes. On the message list this took the average boxed pill count per
        row from two to under one — so the rows that say “waiting on someone”
        are now the only loud ones.
      </p>
    </Panel>
  );
}

function ToneSection() {
  /* One meaning per hue. The rule matters because warn used to carry five
     unrelated ones at once — client-owned, needs-approval, queried, overdue,
     and "this person has two roles" — at which point the colour stopped
     being information. */
  const tones = [
    { name: 'brand', means: 'Selection, focus, current position, primary action.' },
    { name: 'ai', means: 'Machine-produced, not yet confirmed by a person.' },
    { name: 'ok', means: 'Verified, signed off, filed, complete.' },
    { name: 'warn', means: 'Waiting on someone who is not you. Not urgent, not wrong.' },
    { name: 'danger', means: 'Blocking, overdue, conflicting, wrong.' },
    { name: 'neutral', means: 'No signal — which should be most things.' },
  ] as const;
  return (
    <Panel>
      <PanelHeader
        icon="filter" title="One meaning per hue"
        subtitle="A hue that means five things means nothing. Each of these carries exactly one, and anything with no signal stays neutral."
      />
      {tones.map((t) => (
        <div key={t.name} className="grid grid-cols-[150px_1fr] items-center gap-x-3 border-b border-line px-3 py-2 last:border-0">
          <span><Chip tone={t.name}>{t.name}</Chip></span>
          <span className="text-xs text-ink-muted">{t.means}</span>
        </div>
      ))}
      <div className="grid grid-cols-[150px_1fr] items-center gap-x-3 border-t border-line bg-raised px-3 py-2">
        <span className="flex items-center gap-1.5">
          <Avatar initials="CR" tone="client" size={20} />
          <code className="ident text-xs text-ink-muted">client</code>
        </span>
        <span className="text-xs text-ink-muted">
          An identity colour for client avatars, not a status. It exists because
          they used to render in <code className="ident">warn</code>, which said
          “this person is a problem” on every screen they appeared on.
        </span>
      </div>
    </Panel>
  );
}

function ButtonSection() {
  return (
    <Panel>
      <PanelHeader
        icon="check" title="One primary per view"
        subtitle="A list of six cards each with a primary button has no primary. Card-level actions are secondary; the screen-level verdict keeps the emphasis."
      />
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3">
        <Button variant="primary" iconRight="arrowRight">Release to Carla</Button>
        <Button icon="check">Sign this off</Button>
        <Button variant="ghost" icon="undo">Send back</Button>
        <Button variant="danger" icon="alert">Withdraw filing</Button>
      </div>
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {[
          ['primary', 'The one action this screen exists for. Filled, and the only button carrying a shadow.'],
          ['secondary', 'Everything else that acts. A ring, not a border, so it never reads as a label.'],
          ['ghost', 'Reversals and dismissals. No chrome until you reach for it.'],
          ['danger', 'Destructive and irreversible. Never the default focus.'],
        ].map(([name, use]) => (
          <div key={name} className="bg-surface px-3 py-2">
            <code className="ident text-xs text-ink">{name}</code>
            <p className="mt-0.5 text-xs text-ink-subtle">{use}</p>
          </div>
        ))}
      </div>
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        The same rule governs elevation: one raised Panel per screen, and it is
        the primary action. Everything else sits flat on the canvas.
      </p>
    </Panel>
  );
}

function DensitySection() {
  return (
    <Panel>
      <PanelHeader
        icon="swap" title="One system, two densities"
        subtitle="Challenge 05 in the visual layer: identical components, a CSS variable swap, and a copy layer."
      />
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {(['dense', 'comfortable'] as const).map((d) => (
          <div key={d} data-density={d} className="bg-surface">
            <div className="border-b border-line px-3 py-1.5">
              <Tag tone="neutral">{d === 'dense' ? 'Firm surfaces' : 'Client surfaces'}</Tag>
            </div>
            <div className="p-[var(--pad-x)]">
              <div className="flex items-center justify-between gap-3" style={{ minHeight: 'var(--row-h)' }}>
                <span style={{ fontSize: 'var(--body-size)' }} className="text-ink">Taxable interest</span>
                <span className="w-32"><Value state="ai-unverified" value={840} confidence={0.88} /></span>
              </div>
              <div className="flex items-center justify-between gap-3" style={{ minHeight: 'var(--row-h)' }}>
                <span style={{ fontSize: 'var(--body-size)' }} className="text-ink">Total income</span>
                <span className="w-32"><Value state="derived" value={134230} /></span>
              </div>
              <Button variant={d === 'dense' ? 'secondary' : 'primary'} size={d === 'dense' ? 'sm' : 'md'} className="mt-2">
                {d === 'dense' ? 'Approve' : 'Looks right to me'}
              </Button>
            </div>
          </div>
        ))}
      </div>
      <p className="border-t border-line px-3 py-2 text-2xs text-ink-subtle">
        Copy changes with density too. “Approve” is the right word for a reviewer;
        “Looks right to me” is the right word for a taxpayer being asked the same question.
      </p>
    </Panel>
  );
}
