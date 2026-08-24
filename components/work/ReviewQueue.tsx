'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ref } from '@/lib/types';
import { clientContactFor, formatDate, getReturn, getUser, relativeDays } from '@/lib/graph';
import { REVIEW_KIND_LABEL, REVIEW_KIND_TONE, ReviewItem } from '@/lib/work/review';
import { displayedInsight } from '@/lib/work/insights';
import { useWork } from '@/lib/work/store';
import { AICard } from '@/components/ds/AICard';
import { Avatar, Button, Count, cx, Meta, Panel, PanelHeader, Tag } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Value } from '@/components/ds/Value';
import { useSession, useUrlState } from '@/components/shell/session';

/* ==================================================================
   The reviewer's screen.

   Deliberately NOT the preparer's queue with different words on it.

   A preparer's job is a walk: thirty-three lines, decide each one, and the
   interface hands them over one at a time with a finish line. A reviewer's job
   is a scan — "is anything here wrong?" — and a walk is the wrong shape for it,
   because the answer usually comes from seeing the changes next to each other
   rather than in sequence.

   So this is one list of the lines a person touched, all visible at once, with
   the twenty-odd nobody touched counted rather than shown. A reviewer made to
   re-read the whole return is a reviewer who rubber-stamps it.
   ================================================================== */

export function ReviewQueue({ returnId, readOnly = false }: { returnId: string; readOnly?: boolean }) {
  const { review, approveLine, queryLine, releaseToClient, stageOf } = useWork();
  const { user, why } = useSession();
  const { push } = useUrlState();
  const router = useRouter();

  const summary = review(returnId);
  const rtn = getReturn(returnId)!;
  const preparer = getUser(rtn.preparerId);
  const reviewer = getUser(rtn.reviewerId);
  const client = clientContactFor(returnId);
  const stage = stageOf(returnId);

  const signedOff = summary.approved.length;
  const needed = summary.items.filter((i) => i.blocking).length;
  const pct = needed === 0 ? 100 : Math.round((signedOff / needed) * 100);

  const checked = summary.items.filter((i) => !i.blocking);

  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-3 px-5 py-5">

        {/* ---------------------------------------- what he is being asked */}
        <header>
          <Meta className="block font-semibold tracking-wide uppercase">Internal review</Meta>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            {readOnly ? `What ${reviewer?.name.split(' ')[0]} is looking at` : 'Is this return safe to release?'}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {readOnly
              ? `The ${needed} line${needed === 1 ? '' : 's'} you touched, and where ${reviewer?.name.split(' ')[0]} has got to on each. You will get anything he queries back as an exception.`
              : <>
                  {preparer?.name} touched <strong className="text-ink">{needed} line
                  {needed === 1 ? '' : 's'}</strong> on this return. The other {summary.untouched} came
                  straight off a document and nobody has changed them.
                </>}
          </p>
        </header>

        {/* The rule that shapes this screen, said once rather than repeated
            under all six cards. */}
        <p className="flex items-start gap-1.5 rounded-sm bg-sunken px-3 py-2 text-xs text-ink-muted">
          <Icon name="lock" size={14} className="mt-px shrink-0 text-ink-subtle" />
          {readOnly
            ? `This return is with ${reviewer?.name}. You can see where he has got to, but it is not yours to change until he sends something back.`
            : why('edit-field', { type: 'return', id: returnId })}
        </p>

        {/* The bar follows you down the list.
            A progress meter that scrolls away is a progress meter you cannot
            read while making the progress — and the moment you sign off the
            last line is the moment it is furthest off screen. It carries the
            release action too once everything is signed off, so finishing and
            acting on it are the same place rather than another scroll. */}
        <div className="sticky top-0 z-10 bg-canvas pb-2">
        <Panel className="w-full shadow-sm">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="h-1.5 min-w-32 flex-1 overflow-hidden rounded-full bg-sunken">
              <span className="block h-full rounded-full bg-ok transition-all duration-500" style={{ width: `${pct}%` }} />
            </span>
            <Meta className="tnum shrink-0">{signedOff} of {needed} signed off</Meta>
            {summary.queried.length > 0 && (
              <Count value={summary.queried.length} tone="warn" label="sent back" icon="undo" />
            )}
            <Tag tone={rtn.deadline && new Date(rtn.deadline) < new Date('2026-04-16') ? 'danger' : 'neutral'} icon="clock">
              Due {relativeDays(rtn.deadline)}
            </Tag>
            {!readOnly && summary.ready && stage === 'internal-review' && (
              <Button
                variant="primary" iconRight="arrowRight"
                onClick={() => { releaseToClient(returnId); router.push(`/firm/returns/${returnId}`); }}
              >
                Release to {client?.name.split(' ')[0]}
              </Button>
            )}
          </div>
        </Panel>
        </div>

        {/* ---------------------------------------- the diff */}
        {summary.items.filter((i) => i.blocking).map((item) => (
          <ReviewCard
            key={item.field.id}
            item={item}
            returnId={returnId}
            viewerId={user.id}
            readOnly={readOnly}
            editDeniedReason={why('edit-field', { type: 'return', id: returnId })}
            onOpenRef={(r) => push(r)}
            onApprove={() => approveLine(returnId, item.field.id)}
            onQuery={(note) => queryLine(returnId, item.field.id, note)}
          />
        ))}

        {/* ---------------------------------------- counted, not listed */}
        {checked.length > 0 && (
          <Panel>
            <PanelHeader
              icon="check"
              title={`${checked.length} lines the AI read and ${preparer?.name.split(' ')[0]} agreed with`}
              subtitle="Nothing was changed on these, so they are not review work. Open the form view to see them."
            />
            <p className="px-4 py-3 text-xs leading-relaxed text-ink-muted">
              {checked.map((i, n) => (
                <span key={i.field.id}>
                  {n > 0 && <span className="text-ink-subtle">, </span>}
                  <span className="ident text-ink">{i.field.line}</span>
                  <span className="text-ink-subtle"> {i.field.label}</span>
                </span>
              ))}
            </p>
          </Panel>
        )}

        {/* ---------------------------------------- the verdict */}
        <Panel className={summary.ready ? 'ring-ok-line' : summary.queried.length > 0 ? 'ring-warn-line' : 'ring-line'}>
          <div className="flex flex-wrap items-center gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <Meta className="font-semibold tracking-wide uppercase">
                {summary.ready ? 'Ready' : summary.queried.length > 0 ? 'Back with the preparer' : 'Not yet'}
              </Meta>
              <h2 className="mt-0.5 text-lg font-semibold text-ink">
                {summary.ready
                  ? `Release to ${client?.name.split(' ')[0]} for signature`
                  : summary.queried.length > 0
                    ? `${summary.queried.length} line${summary.queried.length === 1 ? '' : 's'} went back to ${preparer?.name.split(' ')[0]}`
                    : `${summary.outstanding.length} line${summary.outstanding.length === 1 ? '' : 's'} still need you`}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                {/* The permission that matters most on this screen, stated
                    rather than implied by a missing button. */}
                {readOnly
                  ? summary.ready
                    ? `${reviewer?.name.split(' ')[0]} has signed everything off. He releases it to ${client?.name.split(' ')[0]} for signature.`
                    : `Nothing needed from you while this is with him.`
                  : summary.ready
                  ? why('sign-off')
                  : summary.queried.length > 0
                    ? `${preparer?.name.split(' ')[0]} has them back with your notes. This return is hers again until she returns it.`
                    : 'Sign off or send back every changed line before the return can leave review.'}
              </p>
            </div>
            {!readOnly && summary.ready && stage === 'internal-review' && (
              <Button
                variant="primary" size="md" iconRight="arrowRight"
                onClick={() => { releaseToClient(returnId); router.push(`/firm/returns/${returnId}`); }}
              >
                Release to {client?.name.split(' ')[0]}
              </Button>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * One changed line.
 * ------------------------------------------------------------------ */

function ReviewCard({
  item, returnId, viewerId, readOnly, editDeniedReason, onOpenRef, onApprove, onQuery,
}: {
  item: ReviewItem;
  returnId: string;
  viewerId: string;
  readOnly: boolean;
  editDeniedReason: string;
  onOpenRef: (r: Ref) => void;
  onApprove: () => void;
  onQuery: (note: string) => void;
}) {
  const [querying, setQuerying] = useState(false);
  const [note, setNote] = useState('');
  const { field, verdict } = item;
  const actor = item.who ? getUser(item.who) : null;
  const settled = displayedInsight({
    field, insight: item.insight, trace: item.trace, kind: 'unverified',
    resolution: item.resolution, rerun: item.rerun, open: false,
  });
  const moved = item.from !== undefined && item.from !== null && item.from !== item.to;

  const sources = (item.trace?.steps ?? []).filter((s) => s.document && s.region);

  return (
    <Panel className={cx(
      verdict?.kind === 'approved' ? 'border-ok-line'
        : verdict?.kind === 'queried' ? 'border-warn-line'
        : item.kind === 'approval' || item.kind === 'attested' ? 'border-warn-line'
        : 'border-line',
    )}>
      {/* ------------------------------------------ what and who */}
      <div className="flex flex-wrap items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5">
            <Tag tone={REVIEW_KIND_TONE[item.kind]} dot>{REVIEW_KIND_LABEL[item.kind]}</Tag>
            <Meta>Line <span className="ident">{field.line}</span></Meta>
          </p>
          <h3 className="mt-1 text-base font-semibold text-ink">{field.label}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
            {actor && <Avatar initials={actor.initials} size={18} tone="brand" />}
            <span>
              {item.what}
              {actor && <> — <strong className="font-medium text-ink">{actor.name}</strong></>}
              {item.at && <>, {formatDate(item.at)}</>}
            </span>
          </p>
        </div>

        <div className="shrink-0 text-right">
          {moved && (
            <Meta className="block tnum line-through">
              {item.from!.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
            </Meta>
          )}
          {/* Read-only by construction: no onCommit is passed, and the reason
              is on the control rather than left to be inferred. */}
          <Value
            state={verdict?.kind === 'approved' ? 'ai-verified' : field.state}
            value={field.value}
            verifiedBy={verdict?.kind === 'approved' ? getUser(viewerId)?.initials : undefined}
            editDeniedReason={editDeniedReason}
          />
        </div>
      </div>

      {/* ------------------------------------------ why he should believe it

          The *settled* card, never the original alarm. A reviewer reading
          "two documents disagree — ask the client" on a line the client already
          answered would reasonably conclude the product had lost track. */}
      {settled && (
        <div className="px-4 py-3">
          <AICard insight={settled} onOpenRef={(r) => onOpenRef(r)} dense />
        </div>
      )}

      {sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2.5">
          <Meta>Source</Meta>
          {sources.slice(0, 3).map((s) => (
            <button
              key={s.region!.id}
              onClick={() => onOpenRef({ type: 'document', id: s.document!.id })}
              className="inline-flex items-center gap-1 rounded-sm bg-sunken px-1.5 py-px text-xs text-ink-muted transition-colors hover:bg-brand-soft hover:text-brand"
            >
              <Icon name="doc" size={14} />
              {s.document!.title.slice(0, 34)} · <span className="ident">{s.region!.box}</span>
            </button>
          ))}
        </div>
      )}

      {/* ------------------------------------------ his verdict */}
      {verdict ? (
        <div className={cx(
          'flex items-start gap-2 border-t px-4 py-2.5',
          verdict.kind === 'approved' ? 'border-ok-line bg-ok-soft' : 'border-warn-line bg-warn-soft',
        )}>
          <Icon
            name={verdict.kind === 'approved' ? 'check' : 'undo'}
            size={14}
            className={cx('mt-0.5 shrink-0', verdict.kind === 'approved' ? 'text-ok' : 'text-warn')}
          />
          <p className="text-xs text-ink">
            <strong className="font-semibold">
              {verdict.kind === 'approved' ? 'Signed off' : 'Sent back'}
            </strong>
            {' by you, '}{formatDate(verdict.at)}
            {verdict.note && <span className="mt-0.5 block text-ink-muted">“{verdict.note}”</span>}
          </p>
        </div>
      ) : querying ? (
        <div className="border-t border-line px-4 py-3">
          <label className="block text-xs font-semibold text-ink">
            What should {getUser(getReturn(returnId)!.preparerId)?.name.split(' ')[0]} look at again?
          </label>
          <Meta className="mt-0.5 block">
            This is an internal note. The client is never told a return was sent back.
          </Meta>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            autoFocus
            placeholder="e.g. The safe-harbour hours log for 2025 is not on file — I cannot sign this off on last year's."
            className="mt-2 w-full resize-none rounded-sm border border-line bg-surface px-2.5 py-2 text-xs outline-none focus:border-brand"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button
              variant="primary"
              icon="undo"
              disabled={note.trim().length === 0}
              onClick={() => { onQuery(note.trim()); setQuerying(false); }}
            >
              Send line {field.line} back
            </Button>
            <Button variant="ghost" onClick={() => { setQuerying(false); setNote(''); }}>Cancel</Button>
          </div>
        </div>
      ) : readOnly ? (
        <div className="flex items-center gap-2 border-t border-line px-4 py-2.5">
          <Icon name="clock" size={14} className="shrink-0 text-ink-subtle" />
          <Meta>Waiting on the reviewer</Meta>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2.5">
          <Button icon="check" onClick={onApprove}>Sign this off</Button>
          <Button icon="undo" onClick={() => setQuerying(true)}>Send back</Button>
        </div>
      )}
    </Panel>
  );
}
