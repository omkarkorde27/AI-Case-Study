'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Thread as ThreadT, RequestItem, Ref } from '@/lib/types';
import { getClient, getReturn, getUser, resolveRef, STAGE_LABELS } from '@/lib/graph';
import { formatDay, relativeDays } from '@/lib/format';
import { Avatar, Button, Chip, cx, Meta } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { useSession } from '@/components/shell/session';
import { daysBetween } from '@/lib/seed/rng';

/**
 * Challenge 02 — a conversation, always anchored.
 *
 * Two mechanisms carry the internal/external distinction, because one is not
 * convincing on its own:
 *
 *  1. Internal messages are hatched and rule-marked — a texture, not just a
 *     colour, so it survives greyscale and reads as different in kind.
 *  2. "View as client" removes them from the DOM entirely rather than blurring
 *     them, so the permission is demonstrably real rather than cosmetic.
 */

export function OwnerChip({ thread }: { thread: ThreadT }) {
  const openRequest = thread.requests.find((r) => r.status === 'open');
  if (!openRequest) {
    return <Chip tone="neutral" icon="check">No open request</Chip>;
  }
  const owner = getUser(openRequest.ownerId);
  const overdue = daysBetween(openRequest.dueDate) < 0;
  return (
    <Chip tone={overdue ? 'danger' : 'warn'} icon="user">
      Waiting on {owner?.name.split(' ')[0] ?? 'someone'} · {relativeDays(openRequest.dueDate)}
    </Chip>
  );
}

function RequestCard({ request }: { request: RequestItem }) {
  const owner = getUser(request.ownerId);
  const overdue = request.status === 'open' && daysBetween(request.dueDate) < 0;
  const label = { upload: 'Document request', answer: 'Question', approve: 'Approval request' }[request.kind];
  return (
    <div className={cx(
      'rounded-sm border px-2.5 py-2',
      request.status === 'fulfilled' ? 'border-ok-line bg-ok-soft'
        : overdue ? 'border-danger-line bg-danger-soft' : 'border-brand-line bg-brand-soft',
    )}>
      <div className="flex items-center justify-between gap-2">
        <Meta className="font-semibold tracking-wide uppercase">{label}</Meta>
        {request.status === 'fulfilled'
          ? <Chip tone="ok" icon="check">Fulfilled</Chip>
          : <Chip tone={overdue ? 'danger' : 'warn'} icon="clock">Due {relativeDays(request.dueDate)}</Chip>}
      </div>
      <p className="mt-1 text-xs font-medium text-ink">{request.prompt}</p>
      <Meta className="mt-1 block">Owned by {owner?.name ?? 'unassigned'}</Meta>
    </div>
  );
}

export function ThreadView({
  thread, onOpenRef, compact,
}: { thread: ThreadT; onOpenRef?: (r: Ref) => void; compact?: boolean }) {
  const { user, viewAsClient, effectiveSide, allows, why } = useSession();
  const isFirm = effectiveSide === 'firm';
  const canSeeInternal = allows('view-internal-notes') && !viewAsClient;
  const [internalDraft, setInternalDraft] = useState(false);
  const [draft, setDraft] = useState('');

  // Not filtered in the renderer, not hidden with CSS — genuinely absent.
  const messages = thread.messages.filter((m) => m.visibility === 'shared' || canSeeInternal);
  const hiddenCount = thread.messages.length - messages.length;
  const anchor = resolveRef(thread.anchor, thread.returnId);
  const rtn = getReturn(thread.returnId);
  const client = rtn ? getClient(rtn.clientId) : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line px-3 py-2.5">
        {/* Which case this belongs to, above the subject.
            A conversation with no client on it is a conversation you have to
            remember the context of — and the whole point of anchoring threads
            was that you never should. */}
        {/* Firm side only. A client has exactly one case, so naming it tells
            them nothing — and the link behind it goes somewhere they cannot go. */}
        {isFirm && rtn && client && (
          <p className="mb-1 flex flex-wrap items-center gap-1.5">
            <Link
              href={`/firm/returns/${thread.returnId}`}
              className="text-2xs font-medium text-brand hover:underline"
            >
              {client.name}
            </Link>
            <Meta>Form {rtn.formType} · TY {rtn.taxYear} · {STAGE_LABELS[rtn.stage]}</Meta>
          </p>
        )}
        <h3 className="text-sm font-semibold text-ink">{thread.subject}</h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {/* The anchor is the point: a thread is always ABOUT something. */}
          <button
            onClick={() => onOpenRef?.(thread.anchor)}
            className="inline-flex items-center gap-1 rounded-xs border border-line bg-sunken px-1.5 py-px text-2xs text-ink-muted hover:border-brand-line hover:text-brand"
          >
            <Icon name="link" size={11} />
            {anchor.title}
          </button>
          {thread.visibility === 'internal' && canSeeInternal && (
            <Chip tone="warn" icon="lock">Internal thread</Chip>
          )}
          <OwnerChip thread={thread} />
        </div>
      </header>

      <div className={cx('min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3', compact && 'py-2')}>
        {thread.requests.map((r) => <RequestCard key={r.id} request={r} />)}

        {messages.map((m) => {
          const author = getUser(m.authorId);
          const internal = m.visibility === 'internal';
          const mine = m.authorId === user.id;
          return (
            <article
              key={m.id}
              className={cx(
                'rounded-sm border px-2.5 py-2',
                internal ? 'hatch-internal border-warn-line' : 'border-line bg-surface',
              )}
            >
              <div className="flex items-center gap-1.5">
                <Avatar initials={author?.initials ?? '??'} size={18} tone={author?.side === 'client' ? 'client' : 'brand'} />
                <span className="text-2xs font-semibold text-ink">{author?.name ?? 'Unknown'}</span>
                <Meta>{author?.side === 'client' ? 'Client' : 'Firm'}</Meta>
                <Meta className="ml-auto">{formatDay(m.createdAt)}</Meta>
              </div>
              {internal && (
                <p className="mt-1.5 flex items-center gap-1 text-2xs font-semibold tracking-wide text-warn uppercase">
                  <Icon name="lock" size={10} /> Internal — not visible to the client
                </p>
              )}
              <p className={cx('mt-1 text-xs leading-relaxed', mine ? 'text-ink' : 'text-ink')}>{m.body}</p>
            </article>
          );
        })}

        {hiddenCount > 0 && (
          <p className="rounded-sm border border-dashed border-line px-2.5 py-2 text-2xs text-ink-subtle">
            {hiddenCount} internal note{hiddenCount > 1 ? 's' : ''} on this thread {viewAsClient ? 'are hidden in client view' : 'are not visible to you'}.
          </p>
        )}
      </div>

      {/* The composer changes colour AND label when internal — you cannot type an
          internal note believing it is public. */}
      <footer className={cx(
        'shrink-0 border-t px-3 py-2.5 transition-colors',
        internalDraft ? 'hatch-internal border-warn-line' : 'border-line bg-surface',
      )}>
        {canSeeInternal ? (
          <label className="mb-1.5 flex cursor-pointer items-center gap-1.5 text-2xs font-medium">
            <input
              type="checkbox" checked={internalDraft}
              onChange={(e) => setInternalDraft(e.target.checked)}
              className="size-3 accent-[var(--color-warn)]"
            />
            <span className={internalDraft ? 'text-warn' : 'text-ink-subtle'}>
              {internalDraft ? 'Internal note — the client will not see this' : 'Internal note'}
            </span>
          </label>
        ) : (
          <Meta className="mb-1.5 block">{viewAsClient ? 'Client view — internal notes are unavailable' : why('post-internal-note')}</Meta>
        )}
        <div className="flex items-end gap-1.5">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            placeholder={internalDraft ? 'Note for the team…' : 'Message the client…'}
            className="flex-1 resize-none rounded-sm border border-line bg-surface px-2 py-1.5 text-xs outline-none placeholder:text-ink-subtle focus:border-brand"
          />
          <Button variant={internalDraft ? 'secondary' : 'primary'} icon="arrowRight" disabled={!draft.trim()}>
            {internalDraft ? 'Add note' : 'Send'}
          </Button>
        </div>
        <Meta className="mt-1 block">Composing is simulated — messages are not persisted.</Meta>
      </footer>
    </div>
  );
}
