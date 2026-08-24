'use client';

import { useParams, useRouter } from 'next/navigation';
import {
  clientContactFor, eventsFor, getReturn, getUser,
  questionsFor, STAGE_LABELS, formatDate, relativeDays,
} from '@/lib/graph';
import { daysBetween } from '@/lib/seed/rng';
import { useWork } from '@/lib/work/store';
import { Button, Chip, Count, Empty, Meta, Panel, PanelHeader, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StageRail } from '@/components/ds/StatusTriplet';
import { useUrlState } from '@/components/shell/session';

/* ==================================================================
   The return brief.

   You used to land on 33 form lines. You now land on an answer to
   "where is this and what is left", with exactly one thing to press.

   The 412 documents are context here, not the opening move.
   ================================================================== */

export default function ReturnOverview() {
  const { id: returnId } = useParams<{ id: string }>();
  const router = useRouter();
  const { push } = useUrlState();
  const {
    exceptions, status, stageOf, nextAction, advance, threads, documents, work,
    isReviewing, review, releaseToClient, transmit,
  } = useWork();

  const rtn = getReturn(returnId);
  if (!rtn) return <Empty icon="info" title="No such return" />;

  const contact = clientContactFor(returnId);
  const summary = exceptions(returnId);
  const st = status(returnId)!;
  const stage = stageOf(returnId);
  const action = nextAction(returnId);
  const reviewer = getUser(rtn.reviewerId);
  const reviewing = isReviewing(returnId);
  const rev = reviewing ? review(returnId) : null;
  // The preparer cannot open his screen, but she can be told where he is.
  const reviewProgress = (() => {
    if (stage !== 'internal-review') return { approved: 0, queried: 0, total: 0 };
    const r = review(returnId);
    return { approved: r.approved.length, queried: r.queried.length, total: r.items.filter((i) => i.blocking).length };
  })();
  // Through the work layer, so a document a client uploaded a minute ago is on
  // the preparer's screen too. Reading the seed here is what let Owen's W-2 be
  // visible on his own side and missing on hers.
  const docs = documents(returnId);
  const questions = questionsFor(returnId);
  const openQuestions = questions.filter((q) => q.state !== 'answered').length;
  const liveThreads = threads(returnId);
  const openRequests = liveThreads.flatMap((t) => t.requests).filter((r) => r.status === 'open');
  /**
   * The thread that actually holds an unanswered question *for the client*.
   * An internal request between two staff is not "the open question" — and
   * matching on any open request pointed this at a colleague's note.
   */
  const outstanding = liveThreads.find((t) =>
    t.visibility === 'shared'
    && t.requests.some((r) => r.status === 'open' && r.ownerId === contact?.id)) ?? null;

  const activity = [
    ...eventsFor(returnId).map((e) => ({ at: e.at, summary: e.summary, who: getUser(e.actorId)?.name ?? '' })),
    ...work.events.filter((e) => e.returnId === returnId).map((e) => ({ at: e.at, summary: e.summary, who: getUser(e.actorId)?.name ?? '' })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 6);

  const pct = summary.total === 0 ? 100 : Math.round((summary.cleared.length / summary.total) * 100);

  return (
    <div className="h-full min-h-0 overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-4 px-5 py-5">

        {/* ------------------------------------------- the one thing to do */}
        <Panel className={cx(
          action.kind === 'work' ? 'border-brand-line' : action.kind === 'ready' ? 'border-ok-line' : 'border-line',
        )}>
          <div className="flex flex-wrap items-center gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <Meta className="font-semibold tracking-wide uppercase">
                {action.kind === 'work' ? 'Your next step' : action.kind === 'ready' ? 'Ready' : 'Currently'}
              </Meta>
              <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-ink">{action.label}</h2>
              <p className="mt-1 text-sm text-ink-muted">
                {action.kind === 'work'
                  ? reviewing
                    ? `${getUser(rtn.preparerId)?.name} changed ${rev?.items.filter((i) => i.blocking).length ?? 0} lines. The other ${rev?.untouched ?? 0} came straight off a document.`
                    : `${summary.linesCleared} of ${summary.linesTotal} lines on this return are settled. These are the ones still carrying a question.`
                  : action.kind === 'ready'
                    ? reviewing && stage === 'internal-review'
                      ? `Every changed line is signed off. ${contact?.name.split(' ')[0]} signs Form 8879 before we can file.`
                      : reviewing && stage === 'e-file'
                        ? `${contact?.name.split(' ')[0]} has signed. This return is ready to go to the IRS.`
                        : `Everything has been decided. ${reviewer?.name} reviews this return.`
                    : reviewing || stage !== 'internal-review'
                      ? action.detail ?? `This return is in ${STAGE_LABELS[stage].toLowerCase()}.`
                      // What the reviewer has actually done, stated. The button
                      // that used to sit here said "see what Marcus has" and
                      // then opened her own exception queue — the preparer's
                      // screen, showing her own cleared work under his name.
                      : reviewProgress.total === 0
                        ? `${reviewer?.name.split(' ')[0]} has it. Nothing is needed from you until it comes back.`
                        : reviewProgress.queried > 0
                          ? `${reviewer?.name.split(' ')[0]} has sent ${reviewProgress.queried} line${reviewProgress.queried === 1 ? '' : 's'} back — they are in your queue.`
                          : `${reviewer?.name.split(' ')[0]} has signed off ${reviewProgress.approved} of ${reviewProgress.total} changed lines. Nothing is needed from you until it comes back.`}
              </p>
            </div>

            {action.kind === 'work' && (
              <Button variant="primary" size="md" iconRight="arrowRight" onClick={() => router.push(`/firm/returns/${returnId}/review`)}>
                {reviewing
                  ? `Review ${rev?.outstanding.length ?? 0} changed line${(rev?.outstanding.length ?? 0) === 1 ? '' : 's'}`
                  : `Clear ${summary.pending.length} exception${summary.pending.length === 1 ? '' : 's'}`}
              </Button>
            )}
            {action.kind === 'ready' && !reviewing && stage === 'preparation' && (
              <Button variant="primary" size="md" iconRight="arrowRight" onClick={() => advance(returnId, 'internal-review')}>
                Send to {reviewer?.name.split(' ')[0]} for review
              </Button>
            )}
            {action.kind === 'ready' && reviewing && stage === 'internal-review' && (
              <Button variant="primary" size="md" iconRight="arrowRight" onClick={() => releaseToClient(returnId)}>
                Release to {contact?.name.split(' ')[0]} for signature
              </Button>
            )}
            {action.kind === 'ready' && reviewing && stage === 'e-file' && (
              <Button variant="primary" size="md" iconRight="arrowRight" onClick={() => transmit(returnId)}>
                Transmit to the IRS
              </Button>
            )}
            {/* Only when there IS one. This pointed at the most recently
                updated thread whatever its state, so a return sitting with the
                reviewer offered "see the open question" and opened a settled
                conversation from a fortnight ago. */}
            {action.kind === 'blocked' && outstanding && (
              <Button size="md" icon="message" onClick={() => push({ type: 'thread', id: outstanding.id })}>
                See the open question
              </Button>
            )}
            {/* Now that the Review tab renders his view read-only for her, this
                goes somewhere that answers the question it asks. It used to
                open her own exception queue — a finished list under his name. */}
            {action.kind === 'blocked' && !reviewing && stage === 'internal-review' && reviewProgress.total > 0 && (
              <Button size="md" icon="eye" onClick={() => router.push(`/firm/returns/${returnId}/review`)}>
                See the lines he is on
              </Button>
            )}

          </div>

          {summary.total > 0 && (
            <div className="border-t border-line px-4 py-2.5">
              <div className="flex items-center gap-3">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                  <span className="block h-full rounded-full bg-ok transition-all duration-500" style={{ width: `${pct}%` }} />
                </span>
                <Meta className="tnum shrink-0">{summary.cleared.length} of {summary.total} cleared</Meta>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {summary.open.length > 0 && <Chip tone="ai" icon="sparkle">{summary.open.length} need a decision</Chip>}
                {summary.waiting.length > 0 && <Chip tone="warn" icon="clock">{summary.waiting.length} waiting on {contact?.name.split(' ')[0]}</Chip>}
                {summary.cleared.length > 0 && <Chip tone="ok" icon="check">{summary.cleared.length} cleared</Chip>}
              </div>
            </div>
          )}
        </Panel>

        {/* ------------------------------------------- where it stands */}
        <Panel>
          <PanelHeader icon="clock" title="Where this return stands" subtitle="Stage, owner and blockers are computed from the work — never typed." />
          <div className="px-4 py-4"><StageRail status={st} audience="firm" /></div>
          <dl className="grid grid-cols-2 gap-3 border-t border-line px-4 py-3 text-xs sm:grid-cols-4">
            {[
              ['Deadline', `${formatDate(rtn.deadline)} · ${relativeDays(rtn.deadline)}`, st.daysToDeadline <= 7],
              ['Days in stage', `${st.daysInStage}d`, st.daysInStage > 10],
              ['Prepared by', getUser(rtn.preparerId)?.name ?? '—', false],
              ['Reviewed by', reviewer?.name ?? '—', false],
            ].map(([k, v, warn]) => (
              <div key={k as string}>
                <dt className="text-xs text-ink-subtle">{k as string}</dt>
                <dd className={cx('text-ink', warn && 'font-medium text-danger')}>{v as string}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* ------------------------------------------- what is blocking */}
          <Panel>
            <PanelHeader
              icon="alert" title="Blocking completion"
              actions={<Count value={st.blockers.length} tone={st.blockers.length ? 'danger' : 'ok'} />}
            />
            {st.blockers.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-muted">Nothing is blocking this return.</p>
            ) : (
              <ul className="px-3 py-2">
                {st.blockers.map((t) => {
                  const overdue = daysBetween(t.dueDate) < 0;
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => push(t.anchor.type === 'thread' ? t.anchor : { type: 'task', id: t.id })}
                        className={cx('flex w-full items-center gap-2 rounded-sm border px-2 py-1.5 text-left hover:bg-sunken',
                          overdue ? 'border-danger-line bg-danger-soft' : 'border-line')}
                      >
                        <Icon name="alert" size={12} className={overdue ? 'text-danger' : 'text-ink-subtle'} />
                        <span className="min-w-0 flex-1 truncate text-xs text-ink">{t.title}</span>
                        <Chip tone={t.ownerSide === 'client' ? 'warn' : 'neutral'}>{getUser(t.ownerId)?.name.split(' ')[0]}</Chip>
                        <Meta className={overdue ? 'font-medium text-danger' : ''}>{relativeDays(t.dueDate)}</Meta>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {/* ------------------------------------------- recent activity */}
          <Panel>
            <PanelHeader icon="clock" title="Recent activity" />
            <ol className="px-4 py-2.5">
              {activity.map((e, i) => (
                <li key={i} className="flex gap-2.5 py-1">
                  <span className={cx('mt-1.5 size-1.5 shrink-0 rounded-full', i === 0 ? 'bg-brand' : 'bg-line-strong')} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-ink">{e.summary}</span>
                    <Meta>{formatDate(e.at)} · {e.who}</Meta>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        {/* ------------------------------------------- the rest, on demand */}
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Documents', value: docs.length, href: `/firm/returns/${returnId}/documents`, icon: 'doc' as const, hint: `${docs.filter((d) => d.needsReview).length} need review` },
            { label: 'Questions', value: `${questions.length - openQuestions}/${questions.length}`, href: `/firm/returns/${returnId}/questions`, icon: 'task' as const, hint: openQuestions ? `${openQuestions} outstanding` : 'all answered' },
            { label: 'Conversations', value: liveThreads.length, href: `/messages`, icon: 'message' as const, hint: openRequests.length ? `${openRequests.length} open requests` : 'nothing outstanding' },
            { label: 'All lines', value: summary.linesTotal, href: `/firm/returns/${returnId}/review?mode=form`, icon: 'list' as const, hint: 'open the full form' },
          ].map((s) => (
            <button
              key={s.label}
              onClick={() => router.push(s.href)}
              className="rounded-md border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-brand-line"
            >
              <Icon name={s.icon} size={13} className="text-ink-subtle" />
              <p className="tnum mt-1 text-lg font-semibold text-ink">{s.value}</p>
              <Meta className="block">{s.label}</Meta>
              <Meta className="block text-ink-subtle">{s.hint}</Meta>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
