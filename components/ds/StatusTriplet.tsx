'use client';

import { DerivedStatus, STAGES } from '@/lib/types';
import { STAGE_LABELS } from '@/lib/graph';
import { Chip, cx } from './primitives';
import { Icon } from './Icon';

/**
 * Challenge 06 — status renders as a triplet, never a single word.
 *
 * "In Progress" is ambiguous because it answers only one of the three questions
 * people actually have. Stage, owner and blockers together answer all three, and
 * because every part is derived from the graph rather than typed, they cannot
 * drift apart from the work.
 */

export function StatusTriplet({
  status, size = 'sm', showStage = true, viewerId, wrap = true,
}: { status: DerivedStatus; size?: 'sm' | 'md'; showStage?: boolean; viewerId?: string; wrap?: boolean }) {
  // Repeating the viewer's own name down a column of their own queue is noise.
  // "Your turn" is both shorter and more actionable.
  const isMine = !!viewerId && status.owner?.id === viewerId && status.ownerSide === 'firm';
  const ownerLabel =
    status.ownerSide === 'none' ? 'complete'
    : status.owner ? status.owner.name.split(' ')[0]
    : 'unassigned';

  return (
    <span className={cx('flex items-center gap-1', wrap ? 'flex-wrap' : 'flex-nowrap overflow-hidden', size === 'md' && 'gap-1.5')}>
      {showStage && (
        <Chip tone={status.stage === 'filed' ? 'ok' : 'brand'}>
          {STAGE_LABELS[status.stage]}
        </Chip>
      )}
      <Chip tone={isMine ? 'brand' : status.ownerSide === 'client' ? 'warn' : status.ownerSide === 'none' ? 'ok' : 'neutral'} icon="user">
        {status.ownerSide === 'none' ? 'Complete' : isMine ? 'Your turn' : `Waiting on ${ownerLabel}`}
      </Chip>
      {status.blockers.length > 0 && (
        <Chip tone={status.overdueBlockers.length ? 'danger' : 'neutral'} icon="alert">
          {status.blockers.length} open
          {status.overdueBlockers.length ? ` · ${status.overdueBlockers.length} overdue` : ''}
        </Chip>
      )}
    </span>
  );
}

/** The seven gates, rendered as a rail. Same component, both audiences. */
export function StageRail({
  status, audience = 'firm',
}: { status: DerivedStatus; audience?: 'firm' | 'client' }) {
  // Clients see four plain-language phases; staff see all seven gates. Same
  // underlying state — this is "appropriate detail by audience", not a different
  // status model.
  const CLIENT_PHASES = [
    { label: 'Documents', covers: ['intake', 'documents'] },
    // Clients do not need prep and internal review as separate ideas — but the
    // label has to cover both, or the rail contradicts the headline.
    { label: 'Preparation & review', covers: ['preparation', 'internal-review'] },
    { label: 'Your approval', covers: ['client-signoff'] },
    { label: 'Filed', covers: ['e-file', 'filed'] },
  ];

  const steps = audience === 'client'
    ? CLIENT_PHASES.map((p) => ({
        label: p.label,
        done: p.covers.every((c) => STAGES.indexOf(c as never) < status.stageIndex),
        current: p.covers.includes(status.stage),
      }))
    : STAGES.map((s, i) => ({
        label: STAGE_LABELS[s],
        done: i < status.stageIndex,
        current: i === status.stageIndex,
      }));

  return (
    <ol className="flex items-center gap-0" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s.label} className="flex flex-1 items-center gap-0 last:flex-none">
          <span className="flex flex-col items-center gap-1">
            <span className={cx(
              'grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
              s.done ? 'border-ok bg-ok text-white'
                : s.current ? 'border-brand bg-surface' : 'border-line bg-surface',
            )}>
              {s.done && <Icon name="check" size={14} />}
              {s.current && <span className="size-1.5 rounded-full bg-brand" />}
            </span>
            <span className={cx(
              'text-center text-[10px] leading-tight whitespace-nowrap',
              s.current ? 'font-semibold text-ink' : s.done ? 'text-ink-muted' : 'text-ink-subtle',
            )}>
              {s.label}
            </span>
          </span>
          {i < steps.length - 1 && (
            <span className={cx('mb-4 h-px flex-1', s.done ? 'bg-ok' : 'bg-line')} />
          )}
        </li>
      ))}
    </ol>
  );
}
