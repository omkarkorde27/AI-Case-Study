'use client';

import { useState } from 'react';
import { ValueState } from '@/lib/types';
import { AppShell } from '@/components/shell/AppShell';
import { Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import {
  BAND_META, PROVENANCE_META, STATE_META, Value, ConfidenceDot,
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
          <ProvenanceTable />
          <ConfidenceSection />
          <AlignmentNote />
          <ToneSection />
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
      <div className="grid grid-cols-[190px_150px_1fr] items-center gap-x-3 border-b border-line bg-raised px-3 py-1.5">
        <Meta className="font-semibold tracking-wide uppercase">State</Meta>
        <Meta className="font-semibold tracking-wide uppercase">Rendering</Meta>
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
              className="grid cursor-pointer grid-cols-[190px_150px_1fr] items-center gap-x-3 px-3 py-2 hover:bg-sunken"
            >
              <span className="flex items-center gap-1.5">
                <Icon name={open ? 'chevronDown' : 'chevronRight'} size={11} className="text-ink-subtle" />
                <code className="rounded-xs bg-sunken px-1 py-px font-mono text-2xs text-ink">{state}</code>
              </span>
              <span className="w-[150px]">
                <Value state={state} value={ex.value} {...ex.props} />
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
        one vocabulary.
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
        {([0.97, 0.84, 0.42] as const).map((c) => (
          <div key={c} className="flex items-center gap-2 rounded-sm border border-line px-2.5 py-2">
            <ConfidenceDot confidence={c} />
            <span className="text-xs text-ink">{BAND_META[c >= 0.92 ? 'high' : c >= 0.75 ? 'medium' : 'needs-review'].label}</span>
            <Meta>≥ {c >= 0.92 ? '92' : c >= 0.75 ? '75' : '0'}%</Meta>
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

function ToneSection() {
  const tones = [
    { name: 'brand', use: 'Product chrome, primary actions, selection' },
    { name: 'ai', use: 'AI-generated content only. Never decorative.' },
    { name: 'ok', use: 'Verified, complete, accepted' },
    { name: 'warn', use: 'Needs approval, internal-only, client action due' },
    { name: 'danger', use: 'Conflict, overdue, blocking' },
    { name: 'neutral', use: 'Everything that carries no signal' },
  ] as const;
  return (
    <Panel>
      <PanelHeader icon="filter" title="Six tones" subtitle="Semantic hues are used only where they carry meaning. Nothing here is decorative." />
      <div className="grid gap-px bg-line sm:grid-cols-2">
        {tones.map((t) => (
          <div key={t.name} className="flex items-center gap-2.5 bg-surface px-3 py-2">
            <Chip tone={t.name}>{t.name}</Chip>
            <span className="text-2xs text-ink-muted">{t.use}</span>
          </div>
        ))}
      </div>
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
              <Chip tone={d === 'dense' ? 'brand' : 'warn'}>{d === 'dense' ? 'Firm surfaces' : 'Client surfaces'}</Chip>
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
