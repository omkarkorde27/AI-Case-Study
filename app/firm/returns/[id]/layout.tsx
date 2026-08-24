'use client';

import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import {
  clientContactFor, getClient, getReturn, getUser, questionsFor, STAGE_LABELS,
} from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { outcomeOf } from '@/lib/work/model';
import { relativeDays } from '@/lib/format';
import { Button, Count, Empty, Meta, Money, Panel, SegmentedControl, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StatusTriplet } from '@/components/ds/StatusTriplet';
import { OverlayStack, StackBreadcrumb } from '@/components/shell/OverlayStack';
import { useSession, useUrlState } from '@/components/shell/session';

/**
 * The return workspace.
 *
 * Global navigation moves you between workspaces; you never leave one to look at
 * something inside it. Everything inside a return — a document, a thread, a task,
 * a field's trace — opens in the overlay stack on top of this shell, which stays
 * mounted and scrolled where you left it.
 *
 * The header answers three questions in falling order of size: what is this
 * (the client's name), what does it come to (the outcome, in display type),
 * and how far through are we (the work strip). The strip lives here rather
 * than inside each screen because progress is a fact about the return, not
 * about whichever list you happen to be scrolling — and a progress bar that
 * scrolls away is unreadable at exactly the moment you are completing it.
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
  const { touch, allows, why } = useSession();
  const { status: workStatus, exceptions, documents, isReviewing, review, fields } = useWork();

  // Only what you actually reached. A refused return was still being recorded
  // as touched, so a preparer's working set filled up with doors that say no.
  const reachable = !!rtn && allows('view-return', { type: 'return', id: rtn.id });
  useEffect(() => {
    if (rtn && reachable) touch({ type: 'return', id: rtn.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnId, reachable]);

  if (!rtn) {
    return <Empty icon="info" title="No such return" hint="The link may point at a return that no longer exists." />;
  }

  // The door, locked rather than hidden. A preparer's book already excluded
  // colleagues' returns and her own; nothing stopped her opening either by URL.
  if (!reachable) {
    return <ReturnRefused returnId={rtn.id} reason={why('view-return', { type: 'return', id: rtn.id })} />;
  }

  const client = getClient(rtn.clientId)!;
  // Work-aware: a question asked two minutes ago has to change what this says.
  const status = workStatus(rtn.id)!;
  const summary = exceptions(rtn.id);
  const preparer = getUser(rtn.preparerId);
  const docs = documents(rtn.id);
  const reviewing = isReviewing(rtn.id);
  const rev = reviewing ? review(rtn.id) : null;
  const openQuestions = questionsFor(rtn.id).filter((q) => q.state !== 'answered').length;
  // Derived from the return's own outcome lines, so correcting a figure moves
  // the headline. A stored total is a total that can lie.
  const outcome = outcomeOf(fields(rtn.id));

  // The counts belong on the tabs they describe. They used to sit in a
  // four-column table in the top right — the most valuable real estate on the
  // screen spent restating what the navigation already says, while the number
  // the whole return is about had nowhere to go.
  const tabCount: Record<string, number> = {
    review: rev ? rev.outstanding.length : summary.open.length,
    documents: docs.length,
    questions: openQuestions,
  };

  const onReview = pathname.startsWith(`/firm/returns/${returnId}/review`);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex items-start justify-between gap-8 px-5 pt-3 pb-3">
          <div className="min-w-0">
            {/* Identity, in one mono line: where you are, what form, what year.
                Three facts that never change while you work, so they get the
                smallest type on the screen rather than three separate pills. */}
            <div className="ident flex items-center gap-1.5 text-2xs tracking-widest text-ink-subtle uppercase">
              <Link href="/firm" className="hover:text-brand hover:underline">Today</Link>
              <Icon name="chevronRight" size={14} className="opacity-60" />
              <span className="font-medium text-ink-muted">{STAGE_LABELS[status.stage]}</span>
              <span className="opacity-50">·</span>
              <span>Form {rtn.formType}</span>
              <span className="opacity-50">·</span>
              <span>TY{rtn.taxYear}</span>
            </div>

            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-ink">{client.name}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <StatusTriplet status={status} />
              <Meta>
                Prepared by <span className="text-ink-muted">{preparer?.name}</span>
                {' · due '}
                <span className={cx('ident', status.daysToDeadline <= 7 && 'font-medium text-danger')}>
                  {relativeDays(rtn.deadline)}
                </span>
              </Meta>
            </div>
          </div>

          {/* The answer. Everyone who opens a return — preparer, reviewer,
              taxpayer — is asking this first, so it is the largest thing on
              the page and it is rendered in tabular mono, because a figure you
              compare down a column is not prose. */}
          <div className="hidden shrink-0 text-right sm:block">
            <p className="text-2xs font-semibold tracking-widest text-ink-subtle uppercase">{outcome.label}</p>
            <Money
              value={outcome.amount}
              size="display"
              tone={outcome.kind === 'owed' ? 'danger' : outcome.kind === 'refund' ? 'ok' : 'muted'}
              className="mt-0.5 block"
            />
            <p className="mt-0.5 text-xs text-ink-subtle">
              {outcome.kind === 'refund'
                ? <>Overpaid by <span className="ident">${outcome.amount.toLocaleString('en-US')}</span> · direct deposit on file</>
                : outcome.kind === 'owed'
                  ? 'Payable by the filing deadline'
                  : 'Nothing due either way'}
            </p>
          </div>
        </div>

        <WorkStrip returnId={returnId} />

        <nav className="flex items-center gap-0.5 border-t border-line px-3">
          {TABS.map((t) => {
            const href = t.seg ? `/firm/returns/${returnId}/${t.seg}` : `/firm/returns/${returnId}`;
            const active = t.seg ? pathname.startsWith(href) : pathname === href;
            const n = tabCount[t.seg];
            return (
              <Link
                key={t.seg}
                href={href}
                className={cx(
                  'flex items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm transition-colors',
                  active ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink',
                )}
              >
                <Icon name={t.icon} size={14} />
                {t.label}
                {n ? (
                  <span className={cx(
                    'tnum ident rounded-xs px-1 text-2xs font-medium',
                    active ? 'bg-brand-soft text-brand-ink' : 'bg-sunken text-ink-subtle',
                  )}>
                    {n}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {/* The way back. Form view used to be a one-way door: you entered it
              from a stat on the overview and the only exit was a ghost button
              in a sidebar corner, so people escaped by clicking the tab they
              were already on. A control that takes you into a view stays on
              screen inside it, with the current option marked. */}
          {onReview && <ReviewViewSwitcher />}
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

/* ------------------------------------------------------------------ *
 * Refused, with somewhere to go.
 *
 * A denial that only says no leaves you on a dead page. Your own return has an
 * obvious next step — the client side, where it is actually yours — so the
 * refusal offers it rather than describing it.
 * ------------------------------------------------------------------ */

function ReturnRefused({ returnId, reason }: { returnId: string; reason: string }) {
  const router = useRouter();
  const { user } = useSession();
  const own = user.personalReturnId === returnId;
  return (
    <div className="grid h-full place-items-center p-6">
      <Panel className="max-w-md px-5 py-6 text-center">
        <Icon name={own ? 'user' : 'lock'} size={20} className="mx-auto text-ink-subtle" />
        <p className="mt-2 text-base font-semibold text-ink">
          {own ? 'This one is yours as a taxpayer' : 'Not your return'}
        </p>
        <p className="mt-1.5 text-sm text-ink-muted">{reason}</p>
        <Button
          variant="primary"
          size="md"
          className="mx-auto mt-4"
          iconRight="arrowRight"
          onClick={() => router.push(own ? '/client' : '/firm/returns')}
        >
          {own ? 'Open it as a taxpayer' : 'Back to your returns'}
        </Button>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * The work strip.
 *
 * One measure of "how far through the current gate are we", and the button
 * that passes it. Which measure depends on the stage, because the gate does:
 * in preparation it is exceptions cleared, in review it is lines signed off.
 * Both are counted from the work store, so they move as you work.
 * ------------------------------------------------------------------ */

function WorkStrip({ returnId }: { returnId: string }) {
  const router = useRouter();
  const {
    stageOf, exceptions, review, isReviewing, releaseToClient,
    canSendToReview, handToReviewer, transmit,
  } = useWork();
  const stage = stageOf(returnId);
  const client = clientContactFor(returnId);
  const first = client?.name.split(' ')[0];

  let done = 0, total = 0, unit = '', action: React.ReactNode = null, note: React.ReactNode = null;

  if (stage === 'internal-review') {
    const rev = review(returnId);
    total = rev.items.filter((i) => i.blocking).length;
    done = rev.approved.length;
    unit = 'signed off';
    if (rev.queried.length > 0) {
      note = <Count value={rev.queried.length} tone="warn" label="sent back" icon="undo" />;
    }
    if (isReviewing(returnId) && rev.ready) {
      action = (
        <Button variant="primary" iconRight="arrowRight"
          onClick={() => { releaseToClient(returnId); router.push(`/firm/returns/${returnId}`); }}>
          Release to {first}
        </Button>
      );
    }
  } else if (stage === 'preparation' || stage === 'documents' || stage === 'intake') {
    const summary = exceptions(returnId);
    total = summary.total;
    done = summary.cleared.length;
    unit = 'cleared';
    if (summary.waiting.length > 0) {
      note = <Count value={summary.waiting.length} tone="warn" label={`waiting on ${first}`} icon="clock" />;
    }
    const send = canSendToReview(returnId);
    if (send.allowed) {
      action = (
        <Button variant="primary" iconRight="arrowRight"
          onClick={() => { handToReviewer(returnId); router.push(`/firm/returns/${returnId}`); }}>
          Send to review
        </Button>
      );
    }
  } else if (stage === 'e-file') {
    return (
      <div className="flex items-center gap-3 border-t border-line bg-ok-soft/50 px-5 py-2">
        <Icon name="check" size={14} className="text-ok" />
        <span className="text-sm text-ink">{first} has signed. This return is ready to transmit.</span>
        <Button variant="primary" className="ml-auto" iconRight="arrowRight" onClick={() => transmit(returnId)}>
          Transmit to the IRS
        </Button>
      </div>
    );
  } else {
    // Client sign-off and filed have no firm-side progress to report, and a
    // 100%-full bar that means "not our turn" is worse than no bar.
    return null;
  }

  const pct = total === 0 ? 100 : Math.round((done / total) * 100);

  return (
    <div className="flex items-center gap-3 border-t border-line px-5 py-2">
      <span className="h-1.5 w-full max-w-64 shrink overflow-hidden rounded-full bg-sunken">
        <span
          className="block h-full rounded-full bg-ok transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className="tnum ident shrink-0 text-xs text-ink-muted">
        {done} / {total} {unit}
      </span>
      {note}
      <span className="ml-auto">{action}</span>
    </div>
  );
}

/* Queue and form are two readings of one return, not two places. */
function ReviewViewSwitcher() {
  const { get, set } = useUrlState();
  const mode = get('mode') === 'form' ? 'form' : 'queue';
  return (
    <div className="ml-auto pb-1.5">
      <SegmentedControl
        ariaLabel="How to read this return"
        value={mode}
        options={[
          { value: 'queue', label: 'Queue', icon: 'task', title: 'One decision at a time, with a finish line' },
          { value: 'form', label: 'Form', icon: 'list', title: 'The whole 1040, for scanning and checking' },
        ]}
        onChange={(v) => set({ mode: v === 'form' ? 'form' : null, field: null, ex: null })}
      />
    </div>
  );
}
