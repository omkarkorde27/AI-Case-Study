'use client';

import { useParams } from 'next/navigation';
import { eventsFor, getReturn, getUser, STAGE_LABELS } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { formatDate, relativeDays } from '@/lib/format';
import { daysBetween } from '@/lib/seed/rng';
import { Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StageRail, StatusTriplet } from '@/components/ds/StatusTriplet';
import { useUrlState } from '@/components/shell/session';

/* ==================================================================
   Challenge 06 — one state, two renderings.

   Both panels below are driven by the same `deriveStatus()` call. Nothing is
   duplicated and nothing can drift; the difference is entirely in how much of
   the same truth each audience is shown.

   Putting them side by side is deliberate — it is the fastest way to show that
   "appropriate detail by audience" is a rendering decision, not two systems.
   ================================================================== */

export default function StatusPage() {
  const { id: returnId } = useParams<{ id: string }>();
  const { push } = useUrlState();
  // Work-aware throughout: a question asked ninety seconds ago in the exception
  // queue has to change what this page says, or the tabs disagree with each other.
  const { status: workStatus, tasks: workTasks, stageOf, exceptions, work } = useWork();
  const rtn = getReturn(returnId)!;
  const status = workStatus(returnId)!;
  const stage = stageOf(returnId);
  const summary = exceptions(returnId);
  const tasks = workTasks(returnId);
  const open = tasks.filter((t) => t.status === 'open');
  const done = tasks.filter((t) => t.status === 'done');

  const events = [
    ...eventsFor(returnId).map((e) => ({ at: e.at, stage: e.stage, summary: e.summary, actorId: e.actorId })),
    ...work.events.filter((e) => e.returnId === returnId)
      .map((e) => ({ at: e.at, stage, summary: e.summary, actorId: e.actorId })),
  ].sort((a, b) => +new Date(a.at) - +new Date(b.at));

  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 py-4">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* --- the shared model ---------------------------------- */}
        <Panel>
          <PanelHeader
            icon="clock" title="Where this return is"
            subtitle="Stage, owner and blockers are computed from the work itself — never typed by hand, so they cannot drift."
          />
          <div className="px-4 py-4">
            <StageRail status={status} audience="firm" />
          </div>
        </Panel>

        {/* --- the two renderings --------------------------------- */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader
              icon="user" title="What the firm sees"
              actions={<Chip tone="brand">Dense</Chip>}
            />
            <div className="space-y-3 px-3 py-3">
              <StatusTriplet status={status} size="md" />
              <dl className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ['Exceptions', summary.total === 0 ? 'none' : `${summary.cleared.length} of ${summary.total} cleared${summary.waiting.length ? `, ${summary.waiting.length} with the client` : ''}`],
                  ['Stage', `${STAGE_LABELS[status.stage]} · gate ${status.stageIndex + 1} of 7`],
                  ['Days in stage', `${status.daysInStage}d`],
                  ['Assigned', getUser(rtn.preparerId)?.name ?? '—'],
                  ['Reviewer', getUser(rtn.reviewerId)?.name ?? '—'],
                  ['Deadline', `${formatDate(rtn.deadline)} (${relativeDays(rtn.deadline)})`],
                  ['Next action', status.nextAction],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-2xs text-ink-subtle">{k}</dt>
                    <dd className="text-ink">{v}</dd>
                  </div>
                ))}
              </dl>

              {status.blockers.length > 0 && (
                <div>
                  <Meta className="mb-1 block font-semibold tracking-wide uppercase">
                    Blocking completion ({status.blockers.length})
                  </Meta>
                  <ul className="space-y-1">
                    {status.blockers.map((t) => {
                      const overdue = daysBetween(t.dueDate) < 0;
                      return (
                        <li key={t.id}>
                          <button
                            onClick={() => push({ type: 'task', id: t.id })}
                            className={cx(
                              'flex w-full items-center gap-2 rounded-sm border px-2 py-1.5 text-left hover:bg-sunken',
                              overdue ? 'border-danger-line bg-danger-soft' : 'border-line',
                            )}
                          >
                            <Icon name="alert" size={12} className={overdue ? 'text-danger' : 'text-ink-subtle'} />
                            <span className="min-w-0 flex-1 truncate text-xs text-ink">{t.title}</span>
                            <Chip tone={t.ownerSide === 'client' ? 'warn' : 'neutral'}>
                              {getUser(t.ownerId)?.name.split(' ')[0]}
                            </Chip>
                            <Meta className={overdue ? 'font-medium text-danger' : ''}>{relativeDays(t.dueDate)}</Meta>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </Panel>

          {/* Rendered at client density, with internal blockers withheld. */}
          <Panel data-density="comfortable" className="border-brand-line">
            <PanelHeader
              icon="eye" title="What the client sees"
              actions={<Chip tone="warn">Comfortable</Chip>}
            />
            <div className="space-y-4 px-4 py-4">
              <div>
                <h3 className="text-lg font-semibold text-ink">{status.clientHeadline}</h3>
                <p className="mt-1 text-sm text-ink-muted">{status.clientSubhead}</p>
              </div>

              <StageRail status={status} audience="client" />

              {status.blockers.some((t) => t.ownerSide === 'client') ? (
                <div className="rounded-md border border-warn-line bg-warn-soft px-3 py-2.5">
                  <p className="text-xs font-semibold tracking-wide text-warn uppercase">Your turn</p>
                  <ul className="mt-1.5 space-y-1">
                    {status.blockers.filter((t) => t.ownerSide === 'client').map((t) => (
                      <li key={t.id} className="text-sm text-ink">{t.title}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="rounded-md border border-ok-line bg-ok-soft px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-sm text-ok">
                    <Icon name="check" size={14} />
                    Nothing needed from you right now.
                  </p>
                </div>
              )}

              <p className="rounded-md bg-sunken px-3 py-2 text-xs text-ink-muted">
                {status.blockers.length > 0 && !status.blockers.some((t) => t.ownerSide === 'client')
                  ? `${status.blockers.length} internal item${status.blockers.length > 1 ? 's are' : ' is'} withheld here on purpose — they are the firm's work, not the client's, and surfacing them only creates anxiety without giving anyone an action.`
                  : 'The client sees the same underlying state, translated into what it means for them.'}
              </p>
            </div>
          </Panel>
        </div>

        {/* --- history ------------------------------------------- */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader icon="clock" title="What has happened" subtitle={`${events.length} recorded events`} />
            <ol className="px-3 py-2">
              {events.map((e, i) => (
                <li key={`${e.at}-${i}`} className="flex gap-2.5 pb-3 last:pb-1">
                  <span className="flex flex-col items-center">
                    <span className={cx('mt-1 size-2 shrink-0 rounded-full',
                      i === events.length - 1 ? 'bg-brand ring-2 ring-brand-line' : 'bg-ok')} />
                    {i < events.length - 1 && <span className="w-px flex-1 bg-line" />}
                  </span>
                  <span className="min-w-0 flex-1 pb-1">
                    <span className="block text-xs font-medium text-ink">{STAGE_LABELS[e.stage]}</span>
                    <Meta className="block">{e.summary}</Meta>
                    <Meta className="block">{formatDate(e.at)} · {getUser(e.actorId)?.name}</Meta>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel>
            <PanelHeader icon="task" title="Everything on this return" subtitle={`${open.length} open · ${done.length} complete`} />
            <ul className="max-h-80 overflow-y-auto px-3 py-2">
              {[...open, ...done].map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => push({ type: 'task', id: t.id })}
                    className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1.5 text-left hover:bg-sunken"
                  >
                    <Icon name={t.status === 'done' ? 'check' : 'dot'} size={12}
                      className={t.status === 'done' ? 'text-ok' : t.blocking ? 'text-danger' : 'text-ink-subtle'} />
                    <span className={cx('min-w-0 flex-1 truncate text-xs', t.status === 'done' ? 'text-ink-subtle line-through' : 'text-ink')}>
                      {t.title}
                    </span>
                    <Chip tone={t.ownerSide === 'client' ? 'warn' : 'neutral'}>{t.ownerSide}</Chip>
                    <Meta>{relativeDays(t.dueDate)}</Meta>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
