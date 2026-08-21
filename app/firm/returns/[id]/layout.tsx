'use client';

import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getClient, getReturn, getUser } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { relativeDays } from '@/lib/format';
import { Chip, cx, Empty, Meta } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { OverlayStack, StackBreadcrumb } from '@/components/shell/OverlayStack';
import { useSession } from '@/components/shell/session';

/**
 * The return workspace.
 *
 * Global navigation moves you between workspaces; you never leave one to look at
 * something inside it. Everything inside a return — a document, a thread, a task,
 * a field's trace — opens in the overlay stack on top of this shell, which stays
 * mounted and scrolled where you left it.
 */

// Overview leads, and it is where the return opens. Landing on the form was
// the single clearest symptom of a product organised around objects rather
// than around work.
const TABS = [
  { seg: '', label: 'Overview', icon: 'grid' },
  { seg: 'review', label: 'Review', icon: 'list' },
  { seg: 'documents', label: 'Documents', icon: 'doc' },
  { seg: 'questions', label: 'Questions', icon: 'task' },
  { seg: 'status', label: 'Status', icon: 'clock' },
] as const;

export default function ReturnLayout({ children }: { children: React.ReactNode }) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const returnId = params.id;
  const rtn = getReturn(returnId);
  const { touch } = useSession();
  const { status: workStatus, exceptions, documents, isReviewing, review } = useWork();

  useEffect(() => {
    if (rtn) touch({ type: 'return', id: rtn.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnId]);

  if (!rtn) {
    return <Empty icon="info" title="No such return" hint="The link may point at a return that no longer exists." />;
  }

  const client = getClient(rtn.clientId)!;
  // Work-aware: a question asked two minutes ago has to change what this says.
  const status = workStatus(rtn.id)!;
  const summary = exceptions(rtn.id);
  const preparer = getUser(rtn.preparerId);
  const docs = documents(rtn.id);
  // The counts have to be the viewer's own. "0 need you · 8 cleared" is the
  // preparer's scoreboard, and showing it to the reviewer is the same mistake
  // as showing him her queue.
  const reviewing = isReviewing(rtn.id);
  const rev = reviewing ? review(rtn.id) : null;
  const counts = rev
    ? [
        { k: 'To sign off', v: rev.outstanding.length, warn: rev.outstanding.length > 0 },
        { k: 'Signed off', v: rev.approved.length, warn: false },
        { k: 'Sent back', v: rev.queried.length, warn: false },
        { k: 'Documents', v: docs.length, warn: false },
      ]
    : [
        { k: 'Need you', v: summary.pending.length, warn: summary.pending.length > 0 },
        { k: 'Waiting', v: summary.waiting.length, warn: false },
        { k: 'Cleared', v: summary.cleared.length, warn: false },
        { k: 'Documents', v: docs.length, warn: false },
      ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex items-start justify-between gap-4 px-4 pt-3 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Link href="/firm" className="text-2xs text-ink-subtle hover:text-brand hover:underline">Today</Link>
              <Icon name="chevronRight" size={10} className="text-ink-subtle" />
              <Meta>Returns</Meta>
            </div>
            <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight text-ink">{client.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Chip tone="neutral">Form {rtn.formType}</Chip>
              <Chip tone="neutral">TY {rtn.taxYear}</Chip>
              <StatusTriplet status={status} />
              <Chip tone={status.daysToDeadline <= 7 ? 'danger' : 'neutral'} icon="clock">
                Due {relativeDays(rtn.deadline)}
              </Chip>
            </div>
          </div>
          <dl className="hidden shrink-0 grid-cols-4 gap-4 text-right lg:grid">
            {counts.map((s) => (
              <div key={s.k}>
                <dd className={`tnum text-lg font-semibold ${s.warn ? 'text-brand' : 'text-ink'}`}>{s.v}</dd>
                <dt className="text-2xs text-ink-subtle">{s.k}</dt>
              </div>
            ))}
          </dl>
        </div>

        <nav className="flex items-center gap-0.5 px-3">
          {TABS.map((t) => {
            const href = t.seg ? `/firm/returns/${returnId}/${t.seg}` : `/firm/returns/${returnId}`;
            const active = t.seg ? pathname.startsWith(href) : pathname === href;
            return (
              <Link
                key={t.seg}
                href={href}
                className={cx(
                  'flex items-center gap-1.5 border-b-2 px-2.5 py-1.5 text-xs transition-colors',
                  active ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                )}
              >
                <Icon name={t.icon} size={13} />
                {t.label}
              </Link>
            );
          })}
          <span className="ml-auto">
            <Meta>Prepared by {preparer?.name}</Meta>
          </span>
        </nav>
      </header>

      <div className="shrink-0 border-b border-line bg-raised empty:hidden">
        <StackBreadcrumb rootLabel={client.name} returnId={returnId} />
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>

      <OverlayStack returnId={returnId} />
    </div>
  );
}
