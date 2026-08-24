'use client';

import { useEffect, useRef, useState } from 'react';
import { ConfidenceBand, Provenance, ValueState } from '@/lib/types';
import { formatMoney } from '@/lib/format';
import { Icon, IconName } from './Icon';
import { cx } from './primitives';

/* ==================================================================
   Challenge 08 — the affordance system.

   Every data point in the application renders through this one component.
   Consistency is therefore structural: you cannot show a value in a way the
   system does not define without deliberately bypassing the primitive. That
   is the difference between a system and a convention that decays by screen
   four.

   Two orthogonal axes, kept apart on purpose:
     ValueState  — what you can DO with it
     Provenance  — where it CAME FROM

   The left accent rule is always present and always 2px, transparent when the
   state has no rule. Values in a column therefore never shift horizontally as
   their state changes, which is what makes a return of mixed states still
   scan as a column of numbers.
   ================================================================== */

export type StateMeta = {
  label: string;
  meaning: string;
  rule: string;        // left accent rule colour class
  icon: IconName | null;
  iconClass: string;
  interactive: boolean;
};

export const STATE_META: Record<ValueState, StateMeta> = {
  readonly: {
    label: 'Read-only',
    meaning: 'A fixed reference value. Nothing to do with it.',
    rule: 'border-l-transparent', icon: null, iconClass: '', interactive: false,
  },
  derived: {
    label: 'Derived',
    meaning: 'Calculated from other lines. Click to see the formula.',
    rule: 'border-l-transparent', icon: 'sum', iconClass: 'text-ink-subtle', interactive: true,
  },
  editable: {
    label: 'Editable',
    meaning: 'You can type over this directly.',
    rule: 'border-l-transparent', icon: 'pencil', iconClass: 'text-ink-subtle', interactive: true,
  },
  'ai-unverified': {
    label: 'AI · unverified',
    meaning: 'The AI produced this and nobody has checked it yet.',
    rule: 'border-l-ai', icon: 'sparkle', iconClass: 'text-ai', interactive: true,
  },
  'ai-verified': {
    label: 'AI · verified',
    meaning: 'The AI produced this and a person confirmed it.',
    rule: 'border-l-ok', icon: 'check', iconClass: 'text-ok', interactive: true,
  },
  'needs-approval': {
    label: 'Needs approval',
    meaning: 'Waiting on a reviewer before it can be relied on.',
    rule: 'border-l-warn', icon: 'flag', iconClass: 'text-warn', interactive: true,
  },
  locked: {
    label: 'Locked',
    meaning: 'Cannot be changed. Hover the lock to find out why.',
    rule: 'border-l-transparent', icon: 'lock', iconClass: 'text-ink-subtle', interactive: false,
  },
  conflict: {
    label: 'Conflict',
    meaning: 'Two sources disagree, so no value has been chosen.',
    rule: 'border-l-danger', icon: 'conflict', iconClass: 'text-danger', interactive: true,
  },
  overridden: {
    label: 'Overridden',
    meaning: 'A person replaced the AI value. The original is kept in the trace.',
    rule: 'border-l-ink-subtle', icon: 'undo', iconClass: 'text-ink-muted', interactive: true,
  },
};

/**
 * The same nine states, said in a taxpayer's language.
 *
 * Challenge 08's system does not fork for the client — the treatments are
 * identical, only the words change. A confidence score is information a client
 * cannot act on; "checked by your preparer" is.
 */
export const CLIENT_STATE_META: Record<ValueState, { label: string; meaning: string }> = {
  readonly: { label: 'Fixed', meaning: 'A reference figure. Nothing to do with it.' },
  derived: { label: 'Calculated', meaning: 'Worked out from other figures on your return.' },
  editable: { label: 'You told us this', meaning: 'You gave us this figure, so you can change it.' },
  'ai-unverified': { label: 'Being checked', meaning: 'Read from your documents. Your preparer is confirming it.' },
  'ai-verified': { label: 'Checked by your preparer', meaning: 'Read from your documents and confirmed by a person.' },
  'needs-approval': { label: 'With the reviewer', meaning: 'A second preparer is signing this off.' },
  locked: { label: 'Set by law', meaning: 'Fixed by the tax rules — not something anyone can change.' },
  conflict: { label: 'We’re confirming this', meaning: 'Two of your documents disagree. We have asked about it.' },
  overridden: { label: 'Adjusted by your preparer', meaning: 'Your preparer replaced what was read from the document.' },
};

export const PROVENANCE_META: Record<Provenance, { label: string; hint: string }> = {
  extracted: { label: 'From document', hint: 'Lifted from a box on an uploaded document' },
  derived: { label: 'Calculated', hint: 'Computed from other lines on this return' },
  'client-attested': { label: 'Client stated', hint: 'The client told us. No supporting document.' },
  manual: { label: 'Entered by staff', hint: 'Typed in by someone at the firm' },
  carryforward: { label: 'Prior year', hint: 'Carried forward from the previous return' },
  conflict: { label: 'Sources disagree', hint: 'More than one document reports this figure' },
  none: { label: '—', hint: 'No source' },
};

export const bandOf = (c: number): ConfidenceBand =>
  c >= 0.92 ? 'high' : c >= 0.75 ? 'medium' : 'needs-review';

export const BAND_META: Record<ConfidenceBand, { label: string; dot: string; text: string }> = {
  high: { label: 'High confidence', dot: 'bg-ok', text: 'text-ok' },
  medium: { label: 'Medium confidence', dot: 'bg-warn', text: 'text-warn' },
  'needs-review': { label: 'Needs review', dot: 'bg-danger', text: 'text-danger' },
};

/* A dot immediately left of the number, for the three states where the reader
   has to act. Deliberately not every state: a dot on all nine would be
   wallpaper, and the states that need nothing from you should look like it. */
const STATE_DOT: Partial<Record<ValueState, string>> = {
  'ai-unverified': 'bg-ai',
  'needs-approval': 'bg-warn',
  conflict: 'bg-danger',
};

/* ------------------------------------------------------------------ *
 * The state, as a column.
 *
 * In a dense table the affordance is more useful read down than read inline:
 * "which of these forty-seven lines still needs a person" is answered by a
 * stripe of codes, not by forty-seven icons scattered beside forty-seven
 * numbers. Same nine states, same meanings — a second rendering of the one
 * vocabulary, not a second vocabulary.
 *
 * Terse and monospaced on purpose. These are the interface's own shorthand,
 * the way a form line number is; spelling them out would make the column
 * wider than the descriptions it sits beside.
 * ------------------------------------------------------------------ */

export const STATE_CODE: Record<ValueState, string> = {
  readonly: '',
  derived: '∑',
  editable: 'edit',
  'ai-unverified': 'ai',
  'ai-verified': 'ai',
  'needs-approval': 'review',
  locked: 'lock',
  conflict: '≠',
  overridden: 'ovrd',
};

const CODE_TONE: Record<ValueState, string> = {
  readonly: 'text-ink-subtle',
  derived: 'text-ink-subtle',
  editable: 'text-ink-subtle',
  'ai-unverified': 'text-ai',
  'ai-verified': 'text-ok',
  'needs-approval': 'text-warn',
  locked: 'text-ink-subtle',
  conflict: 'text-danger',
  overridden: 'text-ink-muted',
};

export function StateCode({
  state, verifiedBy, audience = 'firm', className,
}: {
  state: ValueState;
  /** Whoever actually signed it off. Appended so the column reads "ai ✓ ml". */
  verifiedBy?: string;
  audience?: 'firm' | 'client';
  className?: string;
}) {
  const code = STATE_CODE[state];
  if (!code) return null;
  const meta = audience === 'client' ? CLIENT_STATE_META[state] : STATE_META[state];
  return (
    <span
      title={`${meta.label} — ${meta.meaning}`}
      className={cx('ident inline-flex items-center gap-1 text-2xs tracking-wider uppercase', CODE_TONE[state], className)}
    >
      {code}
      {state === 'ai-verified' && verifiedBy && (
        <>
          <Icon name="check" size={14} className="-mx-0.5" />
          <span className="text-ink-subtle">{verifiedBy}</span>
        </>
      )}
    </span>
  );
}

export function ConfidenceDot({ confidence, className }: { confidence: number; className?: string }) {
  const band = bandOf(confidence);
  return (
    <span
      title={`${BAND_META[band].label} — the exact score is in the AI panel`}
      className={cx('inline-block size-1.5 shrink-0 rounded-full', BAND_META[band].dot, className)}
    />
  );
}

/* ------------------------------------------------------------------ */

export type ValueProps = {
  state: ValueState;
  /** Swaps the wording, never the treatment. */
  audience?: 'firm' | 'client';
  value: number | null;
  text?: string;
  provenance?: Provenance;
  confidence?: number;
  verifiedBy?: string;
  overriddenFrom?: number | null;
  overriddenBy?: string;
  lockedReason?: string;
  conflictCount?: number;
  needsRecompute?: boolean;
  stale?: boolean;
  align?: 'left' | 'right';
  selected?: boolean;
  onSelect?: () => void;
  onCommit?: (next: number) => void;
  /** Capability gate — a denial shows the reason rather than merely disabling. */
  editDeniedReason?: string;
  /**
   * Table context. The row already carries the accent rule and a STATE column
   * already carries the marker, so the figure renders alone rather than
   * stating its state three times in twelve pixels. The state model is
   * untouched — this changes only which of its parts this instance draws.
   */
  bare?: boolean;
  className?: string;
};

export function Value({
  state, value, text, audience = 'firm', confidence, verifiedBy, overriddenFrom, overriddenBy,
  lockedReason, conflictCount, needsRecompute, stale,
  align = 'right', selected, onSelect, onCommit, editDeniedReason, bare, className,
}: ValueProps) {
  const meta = STATE_META[state];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const canEdit = !!onCommit && !editDeniedReason && (state === 'editable' || state === 'ai-unverified' || state === 'ai-verified' || state === 'overridden' || state === 'conflict');

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  function beginEdit() {
    if (!canEdit) return;
    setDraft(value === null ? '' : String(value));
    setEditing(true);
  }

  function commit() {
    const n = Number(draft.replace(/[^0-9.-]/g, ''));
    setEditing(false);
    if (!Number.isNaN(n) && n !== value) onCommit?.(n);
  }

  const display = text ?? formatMoney(value);

  if (editing) {
    return (
      <span className={cx('flex items-center border-l-2 border-l-brand pl-1.5', className)}>
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
          inputMode="decimal"
          aria-label="Edit value"
          className={cx(
            'tnum w-full rounded-sm border border-brand bg-surface px-1 py-px text-sm outline-none ring-2 ring-brand/20',
            align === 'right' ? 'text-right' : 'text-left',
          )}
        />
      </span>
    );
  }

  const Wrapper = meta.interactive || onSelect ? 'button' : 'span';

  return (
    <Wrapper
      {...(Wrapper === 'button'
        ? {
            type: 'button' as const,
            onClick: onSelect,
            onDoubleClick: beginEdit,
            'aria-pressed': selected,
          }
        : {})}
      title={
        state === 'locked' && audience === 'firm' ? lockedReason
        : editDeniedReason ? editDeniedReason
        : audience === 'client'
          ? `${CLIENT_STATE_META[state].label} — ${CLIENT_STATE_META[state].meaning}`
          : `${meta.label} — ${meta.meaning}`
      }
      className={cx(
        'group/value flex w-full items-center gap-1.5 py-0.5 text-sm transition-colors',
        bare ? 'pr-0.5 pl-0' : 'border-l-2 pr-1 pl-1.5',
        !bare && meta.rule,
        align === 'right' ? 'justify-end text-right' : 'justify-start text-left',
        (meta.interactive || onSelect) && 'cursor-pointer hover:bg-sunken',
        selected && 'bg-brand-soft hover:bg-brand-soft',
        state === 'locked' && 'text-ink-muted',
        className,
      )}
    >
      {/* Leading indicators sit left of the number so the numeric column stays flush. */}
      {align === 'right' && (
        <span className="flex items-center gap-1">
          {state === 'ai-unverified' && confidence != null
            ? <ConfidenceDot confidence={confidence} />
            : STATE_DOT[state] && (
                <span className={cx('size-1.5 shrink-0 rounded-full', STATE_DOT[state])} aria-hidden="true" />
              )}
          {stale && <Icon name="refresh" size={14} className="text-danger" aria-label="Source changed since extraction" />}
          {needsRecompute && <Icon name="alert" size={14} className="text-warn" aria-label="Needs recompute" />}
          {overriddenFrom != null && selected && (
            <span className="tnum text-xs text-ink-subtle line-through">{formatMoney(overriddenFrom)}</span>
          )}
          {conflictCount ? (
            <span className="rounded-xs border border-danger-line bg-danger-soft px-1 text-xs font-medium text-danger">
              {conflictCount} sources
            </span>
          ) : null}
        </span>
      )}

      <span className={cx(
        'tnum tabular-nums',
        state === 'derived' && 'underline decoration-ink-subtle/70 decoration-dotted underline-offset-[3px]',
        state === 'conflict' && 'text-danger',
        canEdit && 'group-hover/value:underline group-hover/value:decoration-dotted group-hover/value:underline-offset-2',
      )}>
        {display}
      </span>

      {bare ? null : (
      <span className="flex min-w-5 shrink-0 items-center justify-start gap-0.5">
        {verifiedBy && <span className="text-xs font-semibold text-ok">{verifiedBy}</span>}
        {overriddenBy && <span className="text-xs font-semibold text-ink-subtle">{overriddenBy}</span>}
        {/* The pencil is a promise. Showing it to someone who cannot edit — a
            reviewer, or a client — is the exact confusion challenge 08 is about,
            so the affordance follows the capability rather than the state. */}
        {meta.icon && !(meta.icon === 'pencil' && !canEdit) && (
          <Icon name={meta.icon} size={14} className={meta.iconClass} />
        )}
      </span>
      )}
    </Wrapper>
  );
}
