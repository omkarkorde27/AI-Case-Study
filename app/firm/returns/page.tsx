'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { allReturns, getClient, rankQueue, returnsForUser, STAGE_LABELS } from '@/lib/graph';
import { relativeDays } from '@/lib/format';
import { STAGES } from '@/lib/types';
import { cx, Empty, Meta } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { VirtualList } from '@/components/ds/VirtualList';
import { useSession } from '@/components/shell/session';

/**
 * The book of business — filtered and virtualised.
 *
 * Scoped like the dashboard: your own returns, in the capacity you hold, with
 * the whole firm behind a capability. Denying the whole page to a preparer
 * while the denial read "preparers see returns assigned to them" described a
 * view that did not exist — a reason is only honest if the thing it describes
 * is reachable.
 */
export default function ReturnsPage() {
  const router = useRouter();
  const { user, allows, why } = useSession();
  const canSeeAll = allows('view-all-returns');
  const [scope, setScope] = useState<'mine' | 'firm'>('mine');
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<string>('all');
  const wholeFirm = scope === 'firm' && canSeeAll;

  const rows = useMemo(() => {
    const ranked = rankQueue(wholeFirm ? allReturns() : returnsForUser(user.id));
    const needle = q.trim().toLowerCase();
    return ranked.filter((r) => {
      if (stage !== 'all' && r.rtn.stage !== stage) return false;
      if (!needle) return true;
      const name = getClient(r.rtn.clientId)?.name.toLowerCase() ?? '';
      return name.includes(needle) || r.rtn.formType.toLowerCase().includes(needle);
    });
  }, [q, stage, wholeFirm, user.id]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            {wholeFirm ? 'All returns' : 'Your returns'}
          </h1>
          {/* The capability is on the scope, not the page. Whole-firm access is
              what a preparer does not have; her own book is not in question. */}
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-sm border border-line p-px">
              {(['mine', 'firm'] as const).map((sc) => (
                <button
                  key={sc}
                  onClick={() => canSeeAll || sc === 'mine' ? setScope(sc) : undefined}
                  title={sc === 'firm' && !canSeeAll ? why('view-all-returns') : undefined}
                  className={cx('rounded-xs px-2 py-1 text-2xs font-medium transition-colors',
                    scope === sc && (canSeeAll || sc === 'mine') ? 'bg-brand text-white'
                      : sc === 'firm' && !canSeeAll ? 'cursor-not-allowed text-ink-subtle'
                      : 'text-ink-muted hover:bg-sunken')}
                >
                  {sc === 'mine' ? 'Your work' : 'Whole firm'}
                  {sc === 'firm' && !canSeeAll && <Icon name="lock" size={10} className="ml-1 inline" />}
                </button>
              ))}
            </div>
          </div>
        </div>
        {!canSeeAll && (
          <Meta className="mt-1 block">{why('view-all-returns')}</Meta>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="flex h-7 w-64 items-center gap-1.5 rounded-sm border border-line bg-raised px-2">
            <Icon name="search" size={13} className="text-ink-subtle" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Filter by client or form…"
              className="flex-1 bg-transparent text-xs outline-none placeholder:text-ink-subtle"
            />
          </span>
          <select
            value={stage} onChange={(e) => setStage(e.target.value)}
            className="h-7 rounded-sm border border-line bg-raised px-1.5 text-2xs text-ink-muted"
          >
            <option value="all">Every stage</option>
            {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
          </select>
          <Meta>{rows.length} of {allReturns().length}</Meta>
        </div>
      </header>

      <VirtualList
        items={rows} rowHeight={48} className="min-h-0 flex-1"
        empty={<Empty title="No returns match" hint="Try clearing the stage filter." />}
        renderRow={(row) => {
          const client = getClient(row.rtn.clientId);
          return (
            <div
              onClick={() => router.push(`/firm/returns/${row.rtn.id}/review`)}
              className="flex h-12 cursor-pointer items-center gap-3 border-b border-line px-4 hover:bg-sunken"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium text-ink">{client?.name}</span>
                <Meta>Form {row.rtn.formType} · {row.rtn.documentCount} documents</Meta>
              </span>
              <StatusTriplet status={row.status} />
              <span className={cx('tnum w-24 text-right text-2xs',
                row.status.daysToDeadline <= 7 && row.rtn.stage !== 'filed' ? 'font-medium text-danger' : 'text-ink-muted')}>
                {relativeDays(row.rtn.deadline)}
              </span>
              <Icon name="chevronRight" size={13} className="text-ink-subtle" />
            </div>
          );
        }}
      />
    </div>
  );
}
