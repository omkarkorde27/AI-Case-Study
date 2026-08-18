'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { allReturns, getClient, rankQueue, STAGE_LABELS } from '@/lib/graph';
import { relativeDays } from '@/lib/format';
import { STAGES } from '@/lib/types';
import { Chip, cx, Empty, Meta, Panel } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { VirtualList } from '@/components/ds/VirtualList';
import { useSession } from '@/components/shell/session';

/** The whole book of business — 320 returns, filtered and virtualised. */
export default function ReturnsPage() {
  const router = useRouter();
  const { allows, why } = useSession();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<string>('all');

  const rows = useMemo(() => {
    const ranked = rankQueue(allReturns());
    const needle = q.trim().toLowerCase();
    return ranked.filter((r) => {
      if (stage !== 'all' && r.rtn.stage !== stage) return false;
      if (!needle) return true;
      const name = getClient(r.rtn.clientId)?.name.toLowerCase() ?? '';
      return name.includes(needle) || r.rtn.formType.toLowerCase().includes(needle);
    });
  }, [q, stage]);

  if (!allows('view-all-returns')) {
    return (
      <div className="p-6">
        <Panel className="mx-auto max-w-md px-4 py-6 text-center">
          <Icon name="lock" size={20} className="mx-auto text-ink-subtle" />
          <p className="mt-2 text-sm font-medium text-ink">Not available to you</p>
          {/* The reason, not merely a locked door. */}
          <p className="mt-1 text-xs text-ink-muted">{why('view-all-returns')}</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-4 py-3">
        <h1 className="text-lg font-semibold tracking-tight text-ink">All returns</h1>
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
