'use client';

import { useState } from 'react';
import { AIInsight, Ref } from '@/lib/types';
import { pct } from '@/lib/format';
import { Button, Chip, cx, Meta } from './primitives';
import { Icon } from './Icon';
import { BAND_META } from './Value';

/**
 * Challenge 10 — one contract for every AI output in the product.
 *
 * Extraction, recommendation, warning and correction all render through this
 * card, so a user learns to read AI output once rather than per screen.
 *
 * The transparency balance the case study calls for ("showing every technical
 * detail is not an acceptable solution") is handled by disclosure depth, not by
 * omission:
 *
 *   default   — should I trust this?   band, claim, evidence, what to do
 *   expanded  — why?                   exact score, model, alternatives
 *
 * The uncertainty line is the part most systems skip. Naming what the model
 * could not check is what earns the benefit of the doubt on the things it could.
 */

const KIND_META = {
  extraction: { label: 'Extracted by AI', icon: 'sparkle', tone: 'ai' },
  recommendation: { label: 'AI recommendation', icon: 'sparkle', tone: 'ai' },
  warning: { label: 'AI warning', icon: 'alert', tone: 'danger' },
  correction: { label: 'Corrected by a person', icon: 'undo', tone: 'neutral' },
} as const;

export function AICard({
  insight, onOpenRef, onCorrect, onAccept, dense,
}: {
  insight: AIInsight;
  onOpenRef?: (r: Ref, label: string) => void;
  onCorrect?: () => void;
  onAccept?: () => void;
  dense?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const kind = KIND_META[insight.kind];
  const band = BAND_META[insight.confidenceBand];

  return (
    <section
      className={cx(
        'rounded-md border bg-surface',
        insight.kind === 'warning' ? 'border-danger-line' : insight.kind === 'correction' ? 'border-line' : 'border-ai-line',
      )}
      aria-label={kind.label}
    >
      <header className={cx(
        'flex items-center gap-2 rounded-t-md border-b px-2.5 py-1.5',
        insight.kind === 'warning' ? 'border-danger-line bg-danger-soft'
          : insight.kind === 'correction' ? 'border-line bg-sunken' : 'border-ai-line bg-ai-soft',
      )}>
        <Icon name={kind.icon} size={13} className={insight.kind === 'warning' ? 'text-danger' : insight.kind === 'correction' ? 'text-ink-muted' : 'text-ai'} />
        <span className={cx('text-2xs font-semibold tracking-wide uppercase',
          insight.kind === 'warning' ? 'text-danger' : insight.kind === 'correction' ? 'text-ink-muted' : 'text-ai')}>
          {kind.label}
        </span>
        {insight.kind !== 'correction' && (
          <span className="ml-auto flex items-center gap-1.5">
            <span className={cx('size-1.5 rounded-full', band.dot)} />
            {/* A band, not 0.87. The number is one click away for anyone who wants it. */}
            <span className={cx('text-2xs font-medium', band.text)}>{band.label}</span>
          </span>
        )}
      </header>

      <div className={cx('space-y-2', dense ? 'px-2.5 py-2' : 'px-3 py-2.5')}>
        <p className="text-sm font-semibold text-ink">{insight.claim}</p>
        <p className="text-xs text-ink-muted">
          <span className="font-medium text-ink">What it did: </span>{insight.action}
        </p>
        <p className="text-xs text-ink-muted">
          <span className="font-medium text-ink">Why: </span>{insight.reasoning}
        </p>

        {insight.evidence.length > 0 && (
          <div>
            <Meta className="mb-1 block font-semibold tracking-wide uppercase">Evidence</Meta>
            <div className="flex flex-wrap gap-1">
              {insight.evidence.map((e, i) => (
                <button
                  key={`${e.type}:${e.id}`}
                  onClick={() => onOpenRef?.(e, insight.evidenceLabels[i] ?? '')}
                  className="inline-flex items-center gap-1 rounded-xs border border-line bg-sunken px-1.5 py-0.5 text-2xs text-ink-muted transition-colors hover:border-brand-line hover:bg-brand-soft hover:text-brand"
                >
                  <Icon name="doc" size={11} />
                  {insight.evidenceLabels[i] ?? e.id}
                  <Icon name="arrowRight" size={10} />
                </button>
              ))}
            </div>
          </div>
        )}

        {insight.uncertainty && (
          <div className="rounded-sm border border-warn-line bg-warn-soft px-2 py-1.5">
            <p className="flex items-start gap-1.5 text-2xs text-warn">
              <Icon name="info" size={12} className="mt-px shrink-0" />
              <span><span className="font-semibold">Not verified: </span>{insight.uncertainty}</span>
            </p>
          </div>
        )}

        <p className="rounded-sm bg-sunken px-2 py-1.5 text-xs text-ink">
          <span className="font-medium">Suggested: </span>{insight.suggestedAction}
        </p>

        {expanded && (
          <dl className="space-y-1.5 rounded-sm border border-line bg-raised px-2 py-2 text-2xs">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-subtle">Confidence score</dt>
              <dd className="tnum font-medium text-ink">{pct(insight.confidence)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-ink-subtle">Model</dt>
              <dd className="font-mono text-ink">{insight.model}</dd>
            </div>
            {insight.alternatives.length > 0 && (
              <div className="pt-1">
                <dt className="mb-1 text-ink-subtle">Alternatives considered</dt>
                {insight.alternatives.map((a) => (
                  <dd key={a.value} className="mb-1 flex items-baseline gap-2 border-l-2 border-line pl-2">
                    <span className="tnum font-medium text-ink">{a.value}</span>
                    <span className="tnum text-ink-subtle">{pct(a.confidence)}</span>
                    <span className="text-ink-muted">{a.why}</span>
                  </dd>
                ))}
              </div>
            )}
          </dl>
        )}

        <div className="flex items-center gap-1.5 pt-0.5">
          {onAccept && <Button variant="primary" icon="check" onClick={onAccept}>Mark verified</Button>}
          {onCorrect && <Button icon="pencil" onClick={onCorrect}>Correct this</Button>}
          {insight.kind !== 'correction' && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="ml-auto inline-flex items-center gap-1 text-2xs text-ink-subtle hover:text-ink"
            >
              {expanded ? 'Hide details' : 'Show score, model, alternatives'}
              <Icon name={expanded ? 'chevronDown' : 'chevronRight'} size={11} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
