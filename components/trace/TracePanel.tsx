'use client';

import { Ref } from '@/lib/types';
import {
  getInsight, getUser, relatedTo, resolveRef, traceField,
} from '@/lib/graph';
import { formatDate, formatDay, formatMoney } from '@/lib/format';
import { Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { AICard } from '@/components/ds/AICard';
import { PROVENANCE_META, STATE_META, ConfidenceDot } from '@/components/ds/Value';
import { useSession } from '@/components/shell/session';

/**
 * Challenge 01 — the derivation chain.
 *
 * A number on a tax return is the leaf of a tree, not a fact. This panel shows
 * the whole tree: which document, which box, what transformation, and who
 * touched it. Where a human broke the chain by overriding, it says so rather
 * than quietly presenting the new value as if the AI had produced it.
 */

const KIND_LABEL: Record<string, string> = {
  extract: 'Read directly from a document',
  sum: 'Added together',
  formula: 'Calculated',
  manual: 'Entered by hand',
  override: 'Overridden by a person',
  carryforward: 'Carried forward from last year',
  conflict: 'Sources disagree',
};

export function TracePanel({
  returnId, fieldId, onJumpToSource, onOpenRef, onCorrect, onVerify,
}: {
  returnId: string;
  fieldId: string;
  onJumpToSource: (documentId: string, page: number, regionId: string) => void;
  onOpenRef: (r: Ref) => void;
  onCorrect?: () => void;
  onVerify?: () => void;
}) {
  const { allows, why } = useSession();
  const trace = traceField(returnId, fieldId);
  if (!trace) return null;
  const { field, derivation, steps, isStale } = trace;
  const insight = field.insightId ? getInsight(returnId, field.insightId) : null;
  const groups = relatedTo({ type: 'field', id: fieldId }, returnId);
  const meta = STATE_META[field.state];
  const prov = PROVENANCE_META[field.provenance];
  const editVerdict = allows('edit-field', { type: 'return', id: returnId });

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      {/* --- the value itself ------------------------------------- */}
      <header className="shrink-0 border-b border-line bg-raised px-3 py-3">
        <Meta className="font-semibold tracking-wide uppercase">Line <span className="ident">{field.line}</span></Meta>
        <h2 className="mt-0.5 text-base leading-snug font-semibold text-ink">{field.label}</h2>
        <div className="mt-2 flex items-baseline gap-2">
          <span className={cx('tnum text-2xl font-semibold', field.value === null ? 'text-danger' : 'text-ink')}>
            {field.value === null ? 'No value' : formatMoney(field.value)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Chip
            tone={
              field.state === 'conflict' ? 'danger'
              : field.state === 'ai-verified' ? 'ok'
              : field.state === 'needs-approval' ? 'warn'
              : field.state.startsWith('ai') ? 'ai' : 'neutral'
            }
            icon={meta.icon ?? undefined}
          >
            {meta.label}
          </Chip>
          <Chip tone="neutral" title={prov.hint}>{prov.label}</Chip>
          {field.needsRecompute && <Chip tone="warn" icon="alert">Needs recompute</Chip>}
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-3 px-3 py-3">
        {/* --- stale trace ---------------------------------------- */}
        {isStale && (
          <div className="rounded-sm border border-danger-line bg-danger-soft px-2.5 py-2">
            <p className="flex items-start gap-1.5 text-xs text-danger">
              <Icon name="refresh" size={13} className="mt-px shrink-0" />
              <span>
                <span className="font-semibold">Source changed since extraction. </span>
                The document behind this figure was re-uploaded on {formatDay(derivation!.staleSince!)}.
                This value came from the earlier version.
              </span>
            </p>
          </div>
        )}

        {/* --- the chain that broke ------------------------------- */}
        {derivation?.kind === 'override' && derivation.supersededValue != null && (
          <div className="rounded-sm border border-line bg-sunken px-2.5 py-2">
            <Meta className="font-semibold tracking-wide uppercase">Chain broken by a person</Meta>
            <p className="mt-1 text-xs text-ink">
              <span className="tnum text-ink-subtle line-through">{formatMoney(derivation.supersededValue)}</span>
              <Icon name="arrowRight" size={11} className="mx-1.5 inline text-ink-subtle" />
              <span className="tnum font-semibold">{formatMoney(field.value)}</span>
            </p>
            <Meta className="mt-1 block">
              {getUser(derivation.appliedBy)?.name ?? 'Someone'} on {formatDate(derivation.appliedAt)}
              {derivation.note ? ` — ${derivation.note}` : ''}
            </Meta>
          </div>
        )}

        {/* --- the derivation tree -------------------------------- */}
        {derivation && (
          <Panel>
            <PanelHeader
              icon="sum"
              title="How this number was reached"
              subtitle={KIND_LABEL[derivation.kind] ?? derivation.kind}
            />
            <div className="px-2.5 py-2">
              {derivation.formula && (
                <p className="mb-2 rounded-sm bg-sunken px-2 py-1.5 font-mono text-xs text-ink-muted">
                  {derivation.formula}
                </p>
              )}
              <ol className="space-y-0.5">
                {steps.map((step, i) => {
                  const last = i === steps.length - 1;
                  const isExtraction = step.input.kind === 'extraction';
                  return (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-2 font-mono text-xs text-ink-subtle select-none">
                        {last ? '└─' : '├─'}
                      </span>
                      <button
                        disabled={!isExtraction || !step.region}
                        onClick={() => {
                          if (step.input.kind === 'extraction' && step.region) {
                            onJumpToSource(step.input.documentId, step.input.page, step.input.regionId);
                          }
                        }}
                        className={cx(
                          'flex min-w-0 flex-1 items-center gap-2 rounded-sm px-1.5 py-1 text-left',
                          isExtraction && step.region
                            ? 'cursor-pointer hover:bg-brand-soft'
                            : 'cursor-default',
                        )}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs text-ink">{step.input.label}</span>
                          {isExtraction && step.input.kind === 'extraction' && (
                            <span className="flex items-center gap-1">
                              <ConfidenceDot confidence={step.input.confidence} />
                              <Meta>page {step.input.page} · {step.document?.title ?? 'document'}</Meta>
                            </span>
                          )}
                        </span>
                        <span className="tnum shrink-0 text-xs font-medium text-ink">
                          {step.input.value !== 0 && Math.abs(step.input.value) < 1
                            ? `× ${Number((step.input.value * 100).toFixed(2))}%`
                            : formatMoney(step.input.value, { sign: step.input.value > 0 && steps.length > 1 && derivation.kind === 'sum' })}
                        </span>
                        {isExtraction && step.region && (
                          <Icon name="arrowRight" size={12} className="shrink-0 text-brand" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {steps.length > 1 && field.value !== null && (
                <div className="mt-1.5 flex items-center justify-between border-t border-line px-1.5 pt-1.5">
                  <span className="text-xs font-medium text-ink">
                    {derivation.kind === 'sum' ? `Sum of ${steps.length} sources` : 'Result'}
                  </span>
                  <span className="tnum text-xs font-semibold text-ink">{formatMoney(field.value)}</span>
                </div>
              )}
              {derivation.note && derivation.kind !== 'override' && (
                <Meta className="mt-2 block border-t border-line pt-1.5">{derivation.note}</Meta>
              )}
              <Meta className="mt-1.5 block">
                Applied {formatDate(derivation.appliedAt)} by{' '}
                {derivation.appliedBy === 'system' ? 'Meridian (simulated)' : getUser(derivation.appliedBy)?.name}
              </Meta>
            </div>
          </Panel>
        )}

        {!derivation && (
          <Panel className="px-3 py-4">
            <p className="text-xs text-ink-muted">
              No source recorded. This is a fixed line with nothing behind it yet.
            </p>
          </Panel>
        )}

        {/* --- locked reason -------------------------------------- */}
        {field.lockedReason && (
          <div className="flex items-start gap-1.5 rounded-sm border border-line bg-sunken px-2.5 py-2">
            <Icon name="lock" size={13} className="mt-px shrink-0 text-ink-subtle" />
            <p className="text-xs text-ink-muted">{field.lockedReason}</p>
          </div>
        )}

        {/* --- simulated AI --------------------------------------- */}
        {insight && (
          <AICard
            insight={insight}
            onOpenRef={(r) => onOpenRef(r)}
            onCorrect={editVerdict && onCorrect ? onCorrect : undefined}
            onAccept={field.state === 'ai-unverified' && editVerdict && onVerify ? onVerify : undefined}
          />
        )}

        {!editVerdict && (
          <p className="flex items-start gap-1.5 rounded-sm border border-line bg-sunken px-2.5 py-2 text-xs text-ink-muted">
            <Icon name="info" size={12} className="mt-px shrink-0" />
            {why('edit-field', { type: 'return', id: returnId })}
          </p>
        )}

        {/* --- challenge 04: what else touches this --------------- */}
        {groups.length > 0 && (
          <Panel>
            <PanelHeader icon="link" title="Connected to" />
            <div className="space-y-2 px-2.5 py-2">
              {groups.map((g) => (
                <div key={g.label}>
                  <Meta className="mb-1 block font-semibold tracking-wide uppercase">{g.label}</Meta>
                  <div className="flex flex-col gap-0.5">
                    {g.refs.map((r) => {
                      const res = resolveRef(r, returnId);
                      return (
                        <button
                          key={`${r.type}:${r.id}`}
                          onClick={() => onOpenRef(r)}
                          className="flex items-center gap-1.5 rounded-sm px-1.5 py-1 text-left hover:bg-sunken"
                        >
                          <Icon
                            name={r.type === 'document' ? 'doc' : r.type === 'thread' ? 'message' : r.type === 'task' ? 'task' : 'list'}
                            size={12} className="shrink-0 text-ink-subtle"
                          />
                          <span className="min-w-0 flex-1 truncate text-xs text-ink">{res.title}</span>
                          <Icon name="arrowRight" size={11} className="shrink-0 text-ink-subtle" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
