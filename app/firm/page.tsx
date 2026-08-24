'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RankedReturn, STAGE_LABELS, getClient, getUser, relativeDays } from '@/lib/graph';
import { api } from '@/lib/api';
import { NextAction } from '@/lib/work/model';
import { useWork } from '@/lib/work/store';
import { TODAY } from '@/lib/seed/rng';
import { Avatar, Button, Chip, Count, Empty, Meta, Panel, PanelHeader, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Popover } from '@/components/ds/Popover';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { VirtualList } from '@/components/ds/VirtualList';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Today.

   A dashboard answers "how are things?". A preparer at 9am on 12 March does
   not have that question — she has 26 returns and four days. So this page
   answers "what am I doing next", states it in a sentence, and every row below
   names an action and its size rather than a status.

   "Preparation · waiting on Priya" describes a state. "Clear 8 exceptions"
   is something you can press.
   ================================================================== */

const BUCKETS = [
  { key: 'work', label: 'Needs you now' },
  { key: 'ready', label: 'Ready to send' },
  { key: 'blocked', label: 'Waiting on others' },
  { key: 'snoozed', label: 'Snoozed' },
  { key: 'done', label: 'Filed' },
] as const;

type Row = RankedReturn & { action: NextAction };

/** Straight to the work where there is work, the brief otherwise. */
const hrefFor = (r: Row) =>
  r.action.kind === 'work' ? `/firm/returns/${r.rtn.id}/review` : `/firm/returns/${r.rtn.id}`;

/**
 * A whole card that behaves as one control.
 *
 * The click target was already the card rather than the button in the corner of
 * it, but only for a mouse — a div with an onClick is invisible to the keyboard,
 * which makes the primary action of the primary screen unreachable without one.
 */
const asCard = (go: () => void) => ({
  role: 'button' as const,
  tabIndex: 0,
  onClick: go,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
  },
});

export default function TodayPage() {
  const { user, allows, todayPlan, planToday, addToToday } = useSession();
  const { nextAction, status: workStatus, escalatedToMe, ready } = useWork();
  const router = useRouter();
  const canSeeAll = allows('view-all-returns');
  const [scope, setScope] = useState<'mine' | 'firm'>('mine');
  const [bucket, setBucket] = useState<(typeof BUCKETS)[number]['key']>('work');
  const [managerView, setManagerView] = useState(false);

  const requestKey = `${scope === 'firm' && canSeeAll ? 'firm' : 'mine'}:${user.id}`;
  const [result, setResult] = useState<{ key: string; rows: RankedReturn[] } | null>(null);
  useEffect(() => {
    let live = true;
    const [reqScope] = requestKey.split(':');
    api.queue({ userId: user.id, scope: reqScope as 'mine' | 'firm' })
      .then((rows) => { if (live) setResult({ key: requestKey, rows }); });
    return () => { live = false; };
  }, [requestKey, user.id]);
  const ranked = result?.key === requestKey ? result.rows : null;

  // Next actions are recomputed whenever work changes, so clearing a return's
  // exceptions moves it out of "Needs you now" without a reload.
  // Ranking runs off the seeded baseline, but what a row *says* has to reflect
  // this session's work — otherwise a return still reads "1 late" after the
  // thing that was late has been dealt with.
  const rows: Row[] | null = useMemo(
    () => ranked?.map((r) => {
      // A line escalated to you *by name* is a stronger signal than a return
      // that merely landed in your stage. It is the difference between the
      // newest thing in a reviewer's queue and the twenty-third oldest.
      const named = escalatedToMe(r.rtn.id);
      const terms = named > 0
        ? [...r.terms, { label: `${named} line${named === 1 ? '' : 's'} escalated to you by name`, points: 18 * named }]
        : r.terms;
      return {
        ...r,
        terms,
        score: terms.reduce((sum, t) => sum + t.points, 0),
        action: nextAction(r.rtn.id),
        status: workStatus(r.rtn.id) ?? r.status,
      };
    }).sort((a, b) => b.score - a.score) ?? null,
    [ranked, nextAction, workStatus, escalatedToMe],
  );

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    (rows ?? []).forEach((r) => m.set(r.action.kind, (m.get(r.action.kind) ?? 0) + 1));
    return m;
  }, [rows]);

  const visible = useMemo(() => (rows ?? []).filter((r) => r.action.kind === bucket), [rows, bucket]);

  /**
   * Today, not everything.
   *
   * "37 returns need you" is technically true and useless — nobody works 37
   * returns in a day, and saying so contradicts the one thing this page is for.
   * A return earns a place in today's focus by being both actionable and
   * genuinely time-critical: inside the deadline window, or already late on
   * something. The rest of the book is a scroll away, not gone.
   */
  /**
   * Today's list is planned once, and does not refill.
   *
   * Taking the top four of a live ranking meant clearing one pulled the next in
   * behind it, so the headline read "4 returns need you today" for ever — a
   * figure that cannot move is not information, and a list that refills as fast
   * as you empty it is a treadmill rather than a day's work.
   *
   * It is picked off the ranking as it stood when the queue loaded, so what you
   * do today changes how much of today is left rather than what today is.
   * "Urgent" alone does not discriminate in April: every 1040 is inside the
   * deadline window, so the honest limit is capacity, not risk.
   *
   * `ready` gates the planning: the work store reads this session back from
   * storage a tick after mount, and a plan captured before that read records
   * the seeded world as "what was on my plate this morning".
   */
  const actionable = useMemo(
    () => (rows ?? []).filter((r) => r.action.kind === 'work' || r.action.kind === 'ready'),
    [rows],
  );
  const plan = todayPlan(requestKey);
  useEffect(() => {
    if (!rows || !ready || plan) return;
    planToday(requestKey, {
      list: actionable.slice(0, 4).map((r) => r.rtn.id),
      known: actionable.map((r) => r.rtn.id),
    });
  }, [rows, ready, plan, actionable, requestKey, planToday]);

  /**
   * Not refilling is not the same as not listening.
   *
   * A return that was not yours to act on when the day was planned, and is now,
   * did not move up a ranking — it landed on your desk. Marcus's day really does
   * get longer the moment Priya sends him a return, and the dashboard saying
   * "4 left today" while ranking a fifth above all four is the page arguing with
   * itself on the one question it exists to answer.
   *
   * Only genuinely new work qualifies. Clearing an item cannot make another one
   * newly actionable, so the treadmill stays shut.
   */
  useEffect(() => {
    if (!plan) return;
    for (const r of actionable) {
      if (!plan.known.includes(r.rtn.id)) addToToday(requestKey, r.rtn.id);
    }
  }, [plan, actionable, requestKey, addToToday]);

  const todayIds = useMemo(() => plan?.list ?? [], [plan]);

  const todaysList = useMemo(
    () => (rows ?? []).filter((r) => todayIds.includes(r.rtn.id)),
    [rows, todayIds],
  );
  /** Landed after the day was planned — worth saying, so the count changing is explained. */
  const arrivals = useMemo(
    () => new Set(plan ? plan.list.filter((id) => !plan.known.includes(id)) : []),
    [plan],
  );
  const focus = useMemo(
    () => todaysList.filter((r) => r.action.kind === 'work' || r.action.kind === 'ready'),
    [todaysList],
  );
  const clearedToday = todaysList.length - focus.length;
  const actionableTotal = actionable.length;
  const top = focus[0];
  const alsoToday = focus.slice(1);

  /** Actionable work that has been sitting with this person for over a week. */
  const stale = useMemo(
    () => (rows ?? []).filter((r) => r.action.kind === 'work' && r.status.daysInStage >= 7).length,
    [rows],
  );

  /**
   * A reviewer has two units of work at two altitudes: whole returns to give a
   * verdict on, and individual figures escalated to them by name from returns
   * they are not otherwise touching. Collapsing the second into the first is
   * how single lines wait a fortnight inside a return nobody has opened.
   */
  const approvals = useMemo(() => (rows ?? [])
    .map((r) => ({ row: r, count: escalatedToMe(r.rtn.id) }))
    .filter((a) => a.count > 0)
    .slice(0, 6), [rows, escalatedToMe]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-4 pt-3 pb-2">
        <div className="flex items-end justify-between gap-4">
          <div>
            <Meta className="block font-semibold tracking-wide uppercase">
              {TODAY.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
            </Meta>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-ink">
              {!rows ? 'Loading your day…'
                : todaysList.length === 0 ? `Nothing needs you today, ${user.name.split(' ')[0]}.`
                : focus.length === 0 ? 'Today’s list is clear.'
                : `${focus.length} return${focus.length === 1 ? '' : 's'} left today.`}
            </h1>
            {rows && (
              <Meta className="mt-0.5 block">
                {clearedToday > 0 && `${clearedToday} cleared · `}
                {arrivals.size > 0 && `${arrivals.size} arrived since · `}
                {`Filing deadline in ${top ? relativeDays(top.rtn.deadline).replace('in ', '') : '8 days'} · ${actionableTotal} returns need your time overall`}
                {/* A reviewer's real problem is not today's four — it is the
                    backlog behind them, and his own dashboard is the last place
                    that should be quiet about it. */}
                {canSeeAll && stale > 0 && ` · ${stale} have been with you a week or more`}
              </Meta>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {canSeeAll && (
              <div className="flex rounded-sm border border-line p-px">
                {(['mine', 'firm'] as const).map((s) => (
                  <button key={s} onClick={() => setScope(s)}
                    className={cx('rounded-xs px-2 py-1 text-xs font-medium transition-colors',
                      scope === s ? 'bg-brand text-white' : 'text-ink-muted hover:bg-sunken')}>
                    {s === 'mine' ? 'My work' : 'Whole firm'}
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
        {/* ------------------------------------------- start here */}
        {top && !managerView && (
          <section className="border-b border-line bg-brand-soft/40 px-4 py-3">
            <Meta className="font-semibold tracking-wide text-brand-ink uppercase">Start here</Meta>
            {/* The whole card is the target, not the button in the corner of
                it. A row that reads as one object should behave as one — and the
                score popover inside it stops the click so "why is this first?"
                does not double as "open it". */}
            <div
              {...asCard(() => router.push(hrefFor(top)))}
              className="mt-1.5 flex cursor-pointer flex-wrap items-center gap-3 rounded-lg bg-surface px-3.5 py-3 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_-2px_rgba(16,24,40,0.06)] ring-1 ring-brand-line transition-shadow hover:shadow-[0_1px_3px_rgba(16,24,40,0.08),0_8px_20px_-4px_rgba(16,24,40,0.10)] hover:ring-brand"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{getClient(top.rtn.clientId)?.name}</p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight text-brand-ink">{top.action.label}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <StatusTriplet status={top.status} viewerId={user.id} />
                  <Chip tone={top.status.daysToDeadline <= 7 ? 'danger' : 'neutral'} icon="clock">
                    Due {relativeDays(top.rtn.deadline)}
                  </Chip>
                  {arrivals.has(top.rtn.id) && <Chip tone="brand">New since you started</Chip>}
                  <WhyPopover row={top} />
                </div>
              </div>
              <Button variant="primary" size="md" iconRight="arrowRight">
                {top.action.kind === 'work' ? 'Start' : 'Open'}
              </Button>
            </div>

            {alsoToday.length > 0 && (
              <div className="mt-2">
                <Meta className="block pb-1">Then</Meta>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {alsoToday.map((r) => (
                    <div key={r.rtn.id}
                      {...asCard(() => router.push(hrefFor(r)))}
                      className="cursor-pointer rounded-sm border border-line bg-surface px-2.5 py-2 text-left transition-colors hover:border-brand-line focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand">
                      <span className="block max-w-full truncate text-xs font-medium text-ink">
                        {getClient(r.rtn.clientId)?.name}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <Chip tone={ACTION_TONE[r.action.kind]}>{r.action.label}</Chip>
                        {arrivals.has(r.rtn.id) && <Chip tone="brand">New</Chip>}
                        <Meta className={r.status.daysToDeadline <= 7 ? 'text-danger' : ''}>{relativeDays(r.rtn.deadline)}</Meta>
                        <WhyPopover row={r} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ------------------------------------------- lines, not returns */}
        {approvals.length > 0 && !managerView && (
          <section className="border-b border-line px-4 py-3">
            <div className="flex items-baseline gap-2">
              <h2 className="text-xs font-semibold tracking-wide text-ink uppercase">Lines waiting on your sign-off</h2>
              <Meta>{approvals.reduce((n, a) => n + a.count, 0)} across {approvals.length} returns</Meta>
            </div>
            <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {approvals.map(({ row, count }) => (
                <button
                  key={row.rtn.id}
                  onClick={() => router.push(`/firm/returns/${row.rtn.id}/review`)}
                  className="rounded-sm border border-warn-line bg-surface px-2.5 py-2 text-left transition-colors hover:border-warn"
                >
                  <span className="block truncate text-xs font-medium text-ink">{getClient(row.rtn.clientId)?.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <Chip tone="warn" icon="alert">
                      {count} line{count === 1 ? '' : 's'} to sign off
                    </Chip>
                    <Meta className={row.status.daysToDeadline <= 7 ? 'text-danger' : ''}>
                      {relativeDays(row.rtn.deadline)}
                    </Meta>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {!rows ? <QueueSkeleton /> : managerView ? <ManagerView rows={rows} /> : (
          <>
            <div className="flex items-baseline gap-2 px-4 pt-3">
              <h2 className="text-xs font-semibold tracking-wide text-ink uppercase">Your whole book</h2>
              <Meta>{rows.length} returns</Meta>
            </div>
            <nav className="sticky top-0 z-10 mt-1.5 flex gap-1 border-y border-line bg-surface px-4 py-1.5">
              {BUCKETS.map((b) => {
                const n = counts.get(b.key) ?? 0;
                return (
                  <button key={b.key} onClick={() => setBucket(b.key)}
                    className={cx('flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs transition-colors',
                      bucket === b.key ? 'bg-sunken font-medium text-ink' : 'text-ink-muted hover:bg-sunken')}>
                    {b.label}
                    <span className={cx('tnum rounded-xs px-1 text-xs',
                      bucket === b.key ? 'bg-ink text-white' : 'bg-sunken text-ink-subtle')}>{n}</span>
                  </button>
                );
              })}
            </nav>

            <div className="px-4 py-3">
              <Panel className="overflow-hidden">
                <QueueHeader />
                <VirtualList
                  items={visible} rowHeight={52} className="max-h-[calc(100vh-340px)]"
                  empty={<Empty icon="check" title="Nothing in here" hint="Work moves between these as its blockers change." />}
                  renderRow={(row, i) => <QueueRow key={row.rtn.id} row={row} index={i} />}
                />
              </Panel>
              <Meta className="mt-2 block">
                Ordered by a scoring function over the mock dataset — deadline proximity, who is
                blocking, time in stage, review SLA and AI risk. Open the score on any row to see the terms.
              </Meta>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const ACTION_TONE: Record<NextAction['kind'], 'brand' | 'ok' | 'warn' | 'neutral'> = {
  work: 'brand', ready: 'ok', blocked: 'warn', snoozed: 'neutral', done: 'neutral',
};

function QueueHeader() {
  return (
    <div className="flex items-center gap-3 border-b border-line bg-raised px-3 py-1.5">
      <span className="w-8" />
      <Meta className="flex-1 font-semibold tracking-wide uppercase">Client</Meta>
      <Meta className="w-[250px] shrink-0 font-semibold tracking-wide uppercase">Next action</Meta>
      <Meta className="w-[150px] shrink-0 font-semibold tracking-wide uppercase">Stage</Meta>
      <Meta className="w-20 text-right font-semibold tracking-wide uppercase">Due</Meta>
      <Meta className="w-14 text-right font-semibold tracking-wide uppercase">Priority</Meta>
      <span className="w-8" />
    </div>
  );
}

function QueueRow({ row, index }: { row: Row; index: number }) {
  const router = useRouter();
  const client = getClient(row.rtn.clientId);
  const urgent = row.status.daysToDeadline <= 7 && row.rtn.stage !== 'filed';

  return (
    <div {...asCard(() => router.push(hrefFor(row)))}
      className="row min-h-[52px] cursor-pointer gap-3 border-b border-line hover:bg-sunken focus-visible:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
      <span className="tnum w-8 text-xs text-ink-subtle">{index + 1}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium text-ink">{client?.name}</span>
        <Meta className="block truncate">Form {row.rtn.formType} · {row.rtn.documentCount} docs</Meta>
      </span>
      <span className="w-[250px] shrink-0">
        <Chip tone={ACTION_TONE[row.action.kind]} icon={row.action.kind === 'work' ? 'arrowRight' : row.action.kind === 'blocked' ? 'clock' : 'check'}>
          {row.action.label}
        </Chip>
        {row.action.detail && <Meta className="mt-0.5 block truncate">{row.action.detail}</Meta>}
      </span>
      {/* Ownership lives in Next action now, so repeating it here would be noise. */}
      <span className="flex w-[150px] shrink-0 items-center gap-1">
        <Chip tone={row.rtn.stage === 'filed' ? 'ok' : 'neutral'}>{STAGE_LABELS[row.status.stage]}</Chip>
        {row.status.overdueBlockers.length > 0 && (
          <Chip tone="danger" icon="alert">{row.status.overdueBlockers.length} late</Chip>
        )}
      </span>
      <span className={cx('tnum w-20 text-right text-xs', urgent ? 'font-semibold text-danger' : 'text-ink-muted')}>
        {relativeDays(row.rtn.deadline)}
      </span>
      <span className="flex w-14 justify-end"><WhyPopover row={row} /></span>
      <Icon name="chevronRight" size={14} className="w-8 shrink-0 text-ink-subtle" />
    </div>
  );
}

function WhyPopover({ row }: { row: RankedReturn }) {
  return (
    <Popover width={280} trigger={(open) => (
      <span className={cx('tnum inline-flex items-center gap-1 rounded-xs border px-1.5 py-px text-xs font-medium transition-colors',
        open ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-sunken text-ink-muted hover:border-brand-line')}>
        {Math.round(row.score)}<Icon name="info" size={14} />
      </span>
    )}>
      <p className="mb-1.5 text-xs font-semibold tracking-wide text-ink uppercase">Why this ranks here</p>
      <ul className="space-y-1">
        {row.terms.map((t) => (
          <li key={t.label} className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-ink-muted">{t.label}</span>
            <span className={cx('tnum shrink-0 font-medium', t.points > 0 ? 'text-danger' : 'text-ok')}>
              {t.points > 0 ? '+' : ''}{t.points}
            </span>
          </li>
        ))}
        {row.terms.length === 0 && <li className="text-xs text-ink-subtle">Nothing is pushing this up or down.</li>}
      </ul>
      <p className="mt-2 flex items-baseline justify-between border-t border-line pt-1.5 text-xs font-semibold">
        <span>Priority score</span><span className="tnum">{Math.round(row.score)}</span>
      </p>
    </Popover>
  );
}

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
            <span className="h-4 w-[250px] rounded-xs bg-sunken" />
            <span className="h-4 w-[150px] rounded-xs bg-sunken" />
          </div>
        ))}
      </Panel>
    </div>
  );
}

function ManagerView({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const byPerson = useMemo(() => {
    const m = new Map<string, Row[]>();
    rows.forEach((r) => m.set(r.rtn.preparerId, [...(m.get(r.rtn.preparerId) ?? []), r]));
    return [...m.entries()].map(([id, list]) => ({
      user: getUser(id)!,
      rows: list,
      needsThem: list.filter((r) => r.action.kind === 'work').length,
      blocked: list.filter((r) => r.action.kind === 'blocked').length,
      urgent: list.filter((r) => r.status.daysToDeadline <= 7 && r.rtn.stage !== 'filed').length,
    })).sort((a, b) => b.urgent - a.urgent || b.needsThem - a.needsThem);
  }, [rows]);

  return (
    <div className="grid gap-3 px-4 py-3 lg:grid-cols-2">
      {byPerson.map((p) => (
        <Panel key={p.user.id}>
          <PanelHeader
            title={<span className="flex items-center gap-2"><Avatar initials={p.user.initials} size={20} tone="brand" />{p.user.name}</span>}
            subtitle={p.user.title}
            actions={<Count value={p.rows.length} tone={p.urgent > 2 ? 'danger' : 'neutral'} label="returns" />}
          />
          <div className="grid grid-cols-3 gap-px bg-line">
            {[
              { label: 'Due within 7d', value: p.urgent, tone: p.urgent > 2 ? 'text-danger' : 'text-ink' },
              { label: 'Needs their time', value: p.needsThem, tone: p.needsThem > 8 ? 'text-warn' : 'text-ink' },
              { label: 'Waiting on others', value: p.blocked, tone: 'text-ink' },
            ].map((s) => (
              <div key={s.label} className="bg-surface px-2.5 py-2">
                <p className={cx('tnum text-lg font-semibold', s.tone)}>{s.value}</p>
                <Meta className="block leading-tight">{s.label}</Meta>
              </div>
            ))}
          </div>
          {(p.urgent > 2 || p.needsThem > 8) && (
            <p className="flex items-start gap-1.5 border-t border-line bg-warn-soft px-2.5 py-1.5 text-xs text-warn">
              <Icon name="alert" size={14} className="mt-px shrink-0" />
              Bottleneck: {p.urgent} due within a week{p.needsThem > 8 ? `, ${p.needsThem} still needing their time` : ''}. Consider reassigning.
            </p>
          )}
          <div className="border-t border-line">
            {p.rows.slice(0, 3).map((r) => (
              <button key={r.rtn.id} onClick={() => router.push(`/firm/returns/${r.rtn.id}`)}
                className="flex w-full items-center gap-2 border-b border-line px-2.5 py-1.5 text-left last:border-0 hover:bg-sunken">
                <span className="min-w-0 flex-1 truncate text-xs text-ink">{getClient(r.rtn.clientId)?.name}</span>
                <Chip tone={ACTION_TONE[r.action.kind]}>{r.action.label}</Chip>
              </button>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}
