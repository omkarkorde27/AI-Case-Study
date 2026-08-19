'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RankedReturn, getClient, getUser } from '@/lib/graph';
import { api } from '@/lib/api';
import { relativeDays } from '@/lib/format';
import { TODAY } from '@/lib/seed/rng';
import { Button, Chip, cx, Meta, Panel, PanelHeader, Empty, Avatar } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Popover } from '@/components/ds/Popover';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { VirtualList } from '@/components/ds/VirtualList';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenge 07 — an actionable dashboard.

   The landing page answers one question: what should I work on right now.
   So the top of the page is a ranked answer, not a row of KPI tiles.

   The ranking is real logic over the seeded dataset, and every row can explain
   its own position — which is challenge 10's trust problem applied to a ranked
   machine output, solved with the same disclosure pattern.
   ================================================================== */

const BUCKETS = [
  { key: 'needs-you', label: 'Needs you now', tone: 'danger' },
  { key: 'ready-to-review', label: 'Ready to review', tone: 'brand' },
  { key: 'waiting-on-client', label: 'Waiting on client', tone: 'warn' },
  { key: 'snoozed', label: 'Snoozed', tone: 'neutral' },
  { key: 'done', label: 'Filed', tone: 'ok' },
] as const;

export default function DashboardPage() {
  const { user, allows } = useSession();
  const router = useRouter();
  const canSeeAll = allows('view-all-returns');
  const [scope, setScope] = useState<'mine' | 'firm'>('mine');
  const [bucket, setBucket] = useState<(typeof BUCKETS)[number]['key']>('needs-you');
  const [managerView, setManagerView] = useState(false);

  // Loaded through the simulated API rather than read straight from the graph,
  // so every screen is written the way it would have to be against a real
  // service — including the loading state.
  //
  // Results are stored against the request that produced them, so a stale
  // result is simply not shown; nothing has to be reset synchronously.
  const requestKey = `${scope === 'firm' && canSeeAll ? 'firm' : 'mine'}:${user.id}`;
  const [result, setResult] = useState<{ key: string; rows: RankedReturn[] } | null>(null);
  useEffect(() => {
    let live = true;
    const [reqScope] = requestKey.split(':');
    api.queue({ preparerId: user.id, scope: reqScope as 'mine' | 'firm' })
      .then((rows) => { if (live) setResult({ key: requestKey, rows }); });
    return () => { live = false; };
  }, [requestKey, user.id]);
  const ranked = result?.key === requestKey ? result.rows : null;

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    (ranked ?? []).forEach((r) => m.set(r.bucket, (m.get(r.bucket) ?? 0) + 1));
    return m;
  }, [ranked]);

  const rows = useMemo(() => (ranked ?? []).filter((r) => r.bucket === bucket), [ranked, bucket]);
  const top = ranked?.find((r) => r.bucket === 'needs-you');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              {greeting()}, {user.name.split(' ')[0]}
            </h1>
            <Meta className="mt-0.5 block">
              {TODAY.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              {' · '}
              {ranked ? `${ranked.length} return${ranked.length === 1 ? '' : 's'} in scope` : 'loading…'}
            </Meta>
          </div>
          <div className="flex items-center gap-1.5">
            {canSeeAll && (
              <div className="flex rounded-sm border border-line p-px">
                {(['mine', 'firm'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setScope(s)}
                    className={cx('rounded-xs px-2 py-1 text-2xs font-medium transition-colors',
                      scope === s ? 'bg-brand text-white' : 'text-ink-muted hover:bg-sunken')}
                  >
                    {s === 'mine' ? 'My queue' : 'Whole firm'}
                  </button>
                ))}
              </div>
            )}
            {scope === 'firm' && canSeeAll && (
              <Button variant={managerView ? 'primary' : 'secondary'} icon="user" onClick={() => setManagerView((v) => !v)}>
                By assignee
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* The single answer, before any list. */}
        {top && !managerView && (
          <section className="border-b border-line bg-brand-soft/40 px-4 py-3">
            <Meta className="font-semibold tracking-wide text-brand-ink uppercase">Start here</Meta>
            <div className="mt-1.5 flex items-center gap-3 rounded-md border border-brand-line bg-surface px-3 py-2.5 transition-colors hover:border-brand">
              <div className="min-w-0 flex-1">
                <button
                  onClick={() => router.push(`/firm/returns/${top.rtn.id}/review`)}
                  className="block text-left text-sm font-semibold text-ink hover:underline"
                >
                  {getClient(top.rtn.clientId)?.name}
                </button>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <StatusTriplet status={top.status} viewerId={user.id} />
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className={cx('block text-xs font-medium', top.status.daysToDeadline <= 7 ? 'text-danger' : 'text-ink-muted')}>
                  Due {relativeDays(top.rtn.deadline)}
                </span>
                <div className="mt-1 flex justify-end"><WhyPopover row={top} /></div>
              </div>
              <Button
                variant="primary" iconRight="arrowRight"
                onClick={() => router.push(`/firm/returns/${top.rtn.id}/review`)}
              >
                Open
              </Button>
            </div>
          </section>
        )}

        {!ranked ? (
          <QueueSkeleton />
        ) : managerView ? (
          <ManagerView ranked={ranked} />
        ) : (
          <>
            <nav className="sticky top-0 z-10 flex gap-1 border-b border-line bg-surface px-4 py-1.5">
              {BUCKETS.map((b) => {
                const n = counts.get(b.key) ?? 0;
                return (
                  <button
                    key={b.key}
                    onClick={() => setBucket(b.key)}
                    className={cx(
                      'flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs transition-colors',
                      bucket === b.key ? 'bg-sunken font-medium text-ink' : 'text-ink-muted hover:bg-sunken',
                    )}
                  >
                    {b.label}
                    <span className={cx('tnum rounded-xs px-1 text-2xs',
                      bucket === b.key ? 'bg-ink text-white' : 'bg-sunken text-ink-subtle')}>{n}</span>
                  </button>
                );
              })}
            </nav>

            <div className="px-4 py-3">
              <Panel className="overflow-hidden">
                <QueueHeader />
                <VirtualList
                  items={rows}
                  rowHeight={52}
                  className="max-h-[calc(100vh-320px)]"
                  empty={<Empty icon="check" title="Nothing in this bucket" hint="Work moves between buckets as its blockers change." />}
                  renderRow={(row, i) => <QueueRow key={row.rtn.id} row={row} index={i} viewerId={user.id} />}
                />
              </Panel>
              <Meta className="mt-2 block">
                Ranked by a real scoring function over the mock dataset — deadline proximity,
                who is blocking, time in stage, review SLA, and AI risk flags. Open “why” on any
                row to see the terms.
              </Meta>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Loading is a designed state, not a spinner. Row rhythm is preserved so the
 *  page does not jump when data arrives. */
function QueueSkeleton() {
  return (
    <div className="px-4 py-3">
      <Panel className="overflow-hidden">
        <QueueHeader />
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="flex h-[52px] items-center gap-3 border-b border-line px-3">
            <span className="h-2 w-4 rounded-xs bg-sunken" />
            <span className="flex-1 space-y-1.5">
              <span className="block h-2.5 w-48 rounded-xs bg-sunken" />
              <span className="block h-2 w-32 rounded-xs bg-sunken" />
            </span>
            <span className="h-4 w-[320px] rounded-xs bg-sunken" />
            <span className="h-2.5 w-16 rounded-xs bg-sunken" />
          </div>
        ))}
      </Panel>
    </div>
  );
}

function greeting() {
  const h = TODAY.getUTCHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function QueueHeader() {
  return (
    <div className="flex items-center gap-3 border-b border-line bg-raised px-3 py-1.5">
      <span className="w-8" />
      <Meta className="flex-1 font-semibold tracking-wide uppercase">Client</Meta>
      <Meta className="w-[320px] shrink-0 font-semibold tracking-wide uppercase">Status</Meta>
      <Meta className="w-24 text-right font-semibold tracking-wide uppercase">Due</Meta>
      <Meta className="w-20 text-right font-semibold tracking-wide uppercase">Priority</Meta>
      <span className="w-16" />
    </div>
  );
}

function QueueRow({ row, index, viewerId }: { row: RankedReturn; index: number; viewerId: string }) {
  const router = useRouter();
  const client = getClient(row.rtn.clientId);
  const urgent = row.status.daysToDeadline <= 7 && row.rtn.stage !== 'filed';

  return (
    <div
      onClick={() => router.push(`/firm/returns/${row.rtn.id}/review`)}
      className="flex h-[52px] cursor-pointer items-center gap-3 border-b border-line px-3 hover:bg-sunken"
    >
      <span className="tnum w-8 text-2xs text-ink-subtle">{index + 1}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-ink">{client?.name}</span>
        <Meta className="block truncate">
          Form {row.rtn.formType} · TY{row.rtn.taxYear} · {row.rtn.documentCount} docs
        </Meta>
      </span>
      <span className="w-[320px] shrink-0"><StatusTriplet status={row.status} viewerId={viewerId} wrap={false} /></span>
      <span className={cx('tnum w-24 text-right text-2xs', urgent ? 'font-semibold text-danger' : 'text-ink-muted')}>
        {relativeDays(row.rtn.deadline)}
      </span>
      <span className="flex w-20 justify-end"><WhyPopover row={row} /></span>
      <span className="flex w-16 justify-end" onClick={(e) => e.stopPropagation()}>
        <Button variant="ghost" iconRight="arrowRight" onClick={() => router.push(`/firm/returns/${row.rtn.id}/review`)}>
          Open
        </Button>
      </span>
    </div>
  );
}

/**
 * "Why is this first?" — a ranked machine output that cannot explain itself is
 * one people quietly stop trusting. Same disclosure pattern as the AI cards.
 */
function WhyPopover({ row }: { row: RankedReturn }) {
  return (
    <Popover
      width={280}
      trigger={(open) => (
        <span className={cx(
          'tnum inline-flex items-center gap-1 rounded-xs border px-1.5 py-px text-2xs font-medium transition-colors',
          open ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-sunken text-ink-muted hover:border-brand-line',
        )}>
          {Math.round(row.score)}
          <Icon name="info" size={10} />
        </span>
      )}
    >
      <p className="mb-1.5 text-2xs font-semibold tracking-wide text-ink uppercase">Why this ranks here</p>
      <ul className="space-y-1">
        {row.terms.map((t) => (
          <li key={t.label} className="flex items-baseline justify-between gap-3 text-2xs">
            <span className="text-ink-muted">{t.label}</span>
            <span className={cx('tnum shrink-0 font-medium', t.points > 0 ? 'text-danger' : 'text-ok')}>
              {t.points > 0 ? '+' : ''}{t.points}
            </span>
          </li>
        ))}
        {row.terms.length === 0 && <li className="text-2xs text-ink-subtle">Nothing is pushing this up or down.</li>}
      </ul>
      <p className="mt-2 flex items-baseline justify-between border-t border-line pt-1.5 text-2xs font-semibold">
        <span>Priority score</span><span className="tnum">{Math.round(row.score)}</span>
      </p>
    </Popover>
  );
}

/** Same data, different aggregation — managers need bottlenecks, not rows. */
function ManagerView({ ranked }: { ranked: RankedReturn[] }) {
  const router = useRouter();
  const byPerson = useMemo(() => {
    const m = new Map<string, RankedReturn[]>();
    ranked.forEach((r) => m.set(r.rtn.preparerId, [...(m.get(r.rtn.preparerId) ?? []), r]));
    return [...m.entries()]
      .map(([id, rows]) => ({
        user: getUser(id)!,
        rows,
        blocked: rows.filter((r) => r.status.ownerSide === 'firm' && r.status.isBlocked).length,
        overdue: rows.filter((r) => r.status.overdueBlockers.length > 0).length,
        urgent: rows.filter((r) => r.status.daysToDeadline <= 7 && r.rtn.stage !== 'filed').length,
      }))
      .sort((a, b) => b.urgent - a.urgent || b.blocked - a.blocked);
  }, [ranked]);

  return (
    <div className="grid gap-3 px-4 py-3 lg:grid-cols-2">
      {byPerson.map((p) => (
        <Panel key={p.user.id}>
          <PanelHeader
            title={<span className="flex items-center gap-2 normal-case"><Avatar initials={p.user.initials} size={20} tone="brand" />{p.user.name}</span>}
            subtitle={p.user.title}
            actions={<Chip tone={p.urgent > 2 ? 'danger' : 'neutral'}>{p.rows.length} returns</Chip>}
          />
          <div className="grid grid-cols-3 gap-px bg-line">
            {[
              { label: 'Due within 7d', value: p.urgent, tone: p.urgent > 2 ? 'text-danger' : 'text-ink' },
              { label: 'They are blocking', value: p.blocked, tone: p.blocked > 3 ? 'text-warn' : 'text-ink' },
              { label: 'Overdue requests', value: p.overdue, tone: p.overdue ? 'text-danger' : 'text-ink' },
            ].map((s) => (
              <div key={s.label} className="bg-surface px-2.5 py-2">
                <p className={cx('tnum text-lg font-semibold', s.tone)}>{s.value}</p>
                <Meta className="block leading-tight">{s.label}</Meta>
              </div>
            ))}
          </div>
          {(p.urgent > 2 || p.overdue > 1) && (
            <p className="flex items-start gap-1.5 border-t border-line bg-warn-soft px-2.5 py-1.5 text-2xs text-warn">
              <Icon name="alert" size={12} className="mt-px shrink-0" />
              Bottleneck: {p.urgent} return{p.urgent === 1 ? '' : 's'} due within a week
              {p.overdue > 1 ? ` and ${p.overdue} overdue client requests` : ''}. Consider reassigning.
            </p>
          )}
          <div className="border-t border-line">
            {p.rows.slice(0, 3).map((r) => (
              <button
                key={r.rtn.id}
                onClick={() => router.push(`/firm/returns/${r.rtn.id}/review`)}
                className="flex w-full items-center gap-2 border-b border-line px-2.5 py-1.5 text-left last:border-0 hover:bg-sunken"
              >
                <span className="min-w-0 flex-1 truncate text-2xs text-ink">{getClient(r.rtn.clientId)?.name}</span>
                <StatusTriplet status={r.status} showStage={false} wrap={false} />
              </button>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}
