'use client';

import { useMemo, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Thread } from '@/lib/types';
import { allReturns, getClient, resolveRef, returnForClientUser, returnsForUser } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { formatDay } from '@/lib/format';
import { daysBetween } from '@/lib/seed/rng';
import { Chip, cx, Empty, Meta, Tag } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { OwnerChip, ThreadView } from '@/components/collab/Thread';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenge 02 — this is not an inbox.

   Every thread in this list is anchored to an object: a document, a return
   line, a questionnaire item, or the return itself. There is no compose button
   here, because a message that is about nothing is exactly what turns a
   collaboration surface back into email. You start a conversation from the
   thing you are asking about.

   What this screen provides is a *view* over those anchored threads — filtered
   by what you owe, what is overdue, and what is internal.
   ================================================================== */

const FILTERS = [
  { key: 'all', label: 'All conversations', icon: 'message' },
  { key: 'awaiting', label: 'Outstanding requests', icon: 'clock' },
  { key: 'overdue', label: 'Overdue', icon: 'alert' },
  { key: 'internal', label: 'Internal only', icon: 'lock' },
] as const;

export default function MessagesPage() {
  return (
    <AppShell>
      <MessagesInner />
    </AppShell>
  );
}

function MessagesInner() {
  const { user, viewAsClient, allows } = useSession();
  const { threads: workThreads } = useWork();
  const canSeeInternal = allows('view-internal-notes') && !viewAsClient;
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const [selected, setSelected] = useState<string | null>(null);

  // Your own book, not an arbitrary slice of the return table. Sampling the
  // first sixty returns by id meant a preparer's most active client could be
  // absent from their own inbox — which is how the flagship return had no
  // conversations here at all.
  const all = useMemo(() => {
    // Capacity-aware, like the queue: a reviewer's conversations live on the
    // returns he reviews, and scoping by `preparerId` left Marcus with an empty
    // inbox on a book of a hundred and sixty-six returns.
    const scope = user.side === 'firm'
      ? returnsForUser(user.id)
      : [returnForClientUser(user.id)].filter(Boolean) as ReturnType<typeof allReturns>;
    const rows: { thread: Thread; returnId: string }[] = [];
    for (const r of scope) {
      for (const t of workThreads(r.id)) rows.push({ thread: t, returnId: r.id });
    }
    return rows.sort((a, b) => +new Date(b.thread.updatedAt) - +new Date(a.thread.updatedAt));
  }, [user.id, user.side, workThreads]);

  const visible = useMemo(() => all.filter(({ thread }) => {
    if (thread.visibility === 'internal' && !canSeeInternal) return false;
    switch (filter) {
      case 'awaiting': return thread.requests.some((r) => r.status === 'open');
      case 'overdue': return thread.requests.some((r) => r.status === 'open' && daysBetween(r.dueDate) < 0);
      case 'internal': return thread.visibility === 'internal';
      default: return true;
    }
  }), [all, filter, canSeeInternal]);

  const current = visible.find((v) => v.thread.id === selected) ?? visible[0];

  const counts = useMemo(() => ({
    awaiting: all.filter((v) => v.thread.requests.some((r) => r.status === 'open')).length,
    overdue: all.filter((v) => v.thread.requests.some((r) => r.status === 'open' && daysBetween(r.dueDate) < 0)).length,
  }), [all]);

  return (
    <div className="flex h-full min-h-0">
      <aside className="w-52 shrink-0 border-r border-line bg-raised p-2">
        <Meta className="block px-2 pb-1 font-semibold tracking-wide uppercase">Views</Meta>
        <ul className="space-y-px">
          {FILTERS.map((f) => (
            <li key={f.key}>
              <button
                onClick={() => setFilter(f.key)}
                className={cx(
                  'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs transition-colors',
                  filter === f.key ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink-muted hover:bg-sunken hover:text-ink',
                )}
              >
                <Icon name={f.icon} size={13} />
                <span className="flex-1 text-left">{f.label}</span>
                {f.key === 'awaiting' && counts.awaiting > 0 && <span className="tnum text-xs text-ink-subtle">{counts.awaiting}</span>}
                {f.key === 'overdue' && counts.overdue > 0 && <span className="tnum text-xs text-danger">{counts.overdue}</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-sm border border-dashed border-line px-2 py-2 text-[10px] leading-relaxed text-ink-subtle">
          There is no “new message” button. Every conversation starts from the
          document, line or question it is about — which is what keeps this from
          becoming a second inbox.
        </p>
      </aside>

      <div className="w-[340px] shrink-0 overflow-y-auto border-r border-line">
        {visible.length === 0 && <Empty icon="message" title="Nothing here" hint="Try another view." />}
        {visible.map(({ thread, returnId }) => {
          const client = getClient(allReturns().find((r) => r.id === returnId)?.clientId ?? '');
          const anchor = resolveRef(thread.anchor, returnId);
          const active = current?.thread.id === thread.id;
          return (
            <button
              key={thread.id}
              onClick={() => setSelected(thread.id)}
              className={cx(
                'flex w-full flex-col gap-1 border-b border-line px-3 py-2 text-left',
                active ? 'bg-brand-soft' : 'hover:bg-sunken',
              )}
            >
              <span className="flex items-center gap-1.5">
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{thread.subject}</span>
                <Meta>{formatDay(thread.updatedAt)}</Meta>
              </span>
              <Meta className="truncate">{client?.name}</Meta>
              <span className="flex flex-wrap items-center gap-1">
                <Tag tone="neutral" icon={thread.anchor.type === 'document' ? 'doc' : 'link'}>
                  <span className="max-w-[130px] truncate">{anchor.title}</span>
                </Tag>
                {thread.visibility === 'internal' && <Chip tone="warn" icon="lock">Internal</Chip>}
                <OwnerChip thread={thread} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="min-w-0 flex-1">
        {current ? (
          <ThreadView key={current.thread.id} thread={current.thread} />
        ) : (
          <Empty icon="message" title="Select a conversation" />
        )}
      </div>
    </div>
  );
}
