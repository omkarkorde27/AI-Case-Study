'use client';

import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import {
  deriveStatus, documentsFor, getClient, getReturn, getUser, insightsFor, threadsFor,
} from '@/lib/graph';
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

const TABS = [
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
  const { touch, viewAsClient } = useSession();

  useEffect(() => {
    if (rtn) touch({ type: 'return', id: rtn.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnId]);

  if (!rtn) {
    return <Empty icon="info" title="No such return" hint="The link may point at a return that no longer exists." />;
  }

  const client = getClient(rtn.clientId)!;
  const status = deriveStatus(rtn.id)!;
  const preparer = getUser(rtn.preparerId);
  const docs = documentsFor(rtn.id);
  const threads = threadsFor(rtn.id);
  const risky = insightsFor(rtn.id).filter((i) => i.confidenceBand !== 'high').length;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex items-start justify-between gap-4 px-4 pt-3 pb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Link href="/firm" className="text-2xs text-ink-subtle hover:text-brand hover:underline">Dashboard</Link>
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
          <dl className="hidden shrink-0 grid-cols-3 gap-4 text-right lg:grid">
            {[
              { k: 'Documents', v: docs.length },
              { k: 'Conversations', v: threads.length },
              { k: 'Need review', v: risky },
            ].map((s) => (
              <div key={s.k}>
                <dd className="tnum text-lg font-semibold text-ink">{s.v}</dd>
                <dt className="text-2xs text-ink-subtle">{s.k}</dt>
              </div>
            ))}
          </dl>
        </div>

        <nav className="flex items-center gap-0.5 px-3">
          {TABS.map((t) => {
            const href = `/firm/returns/${returnId}/${t.seg}`;
            const active = pathname.startsWith(href);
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
