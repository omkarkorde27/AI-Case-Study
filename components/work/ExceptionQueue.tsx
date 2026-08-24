'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ref } from '@/lib/types';
import {
  clientContactFor, getClient, getDocument, getReturn, getUser, formatMoney, rankQueue,
  relativeDays, returnsForPreparer,
} from '@/lib/graph';
import { EXCEPTION_LABEL, Exception } from '@/lib/work/model';
import { formatDay } from '@/lib/format';
import { useWork } from '@/lib/work/store';
import { Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { ConfidenceDot } from '@/components/ds/Value';
import { AICard } from '@/components/ds/AICard';
import { useSession, useUrlState } from '@/components/shell/session';
import { AskClientComposer } from './AskClientComposer';
import { ExceptionEvidence } from './ExceptionEvidence';
import { ExceptionConversation } from './ExceptionConversation';
import { displayedInsight } from '@/lib/work/insights';

/* ==================================================================
   The exception queue.

   The single change that makes this product navigable. Previously you landed
   on 33 form lines with nothing telling you what to do. Now you land on
   "Exception 3 of 8" with one decision in front of you and a finish line.

   The form view still exists — it is one toggle away — but it stops being the
   default, because browsing a return is not the job. Clearing it is.
   ================================================================== */

/** A multiplier is not money. `$0` for "× 20%" reads as a broken calculation. */
function formatInput(value: number): string {
  if (value !== 0 && Math.abs(value) < 1) {
    return `× ${Number((value * 100).toFixed(2))}%`;
  }
  return formatMoney(value);
}

export function ExceptionQueue({ returnId }: { returnId: string }) {
  const {
    exceptions, accept, correct, escalate, recomputeLine, rerun, undo,
    chase, decideAnyway, openRequestFor, clientAnswerFor, work,
  } = useWork();
  const { allows, why } = useSession();
  const { get, set, push } = useUrlState();
  const router = useRouter();

  const summary = exceptions(returnId);
  const rtn = getReturn(returnId)!;
  const client = clientContactFor(returnId);
  const reviewer = getUser(rtn.reviewerId);

  // No URL parameter means "wherever the work is" — derived, not written into
  // the URL by an effect. It is only written when the user actually navigates.
  const currentId = get('ex') ?? (summary.pending[0] ?? summary.all[0])?.field.id;
  const index = Math.max(0, summary.all.findIndex((e) => e.field.id === currentId));
  const current: Exception | undefined = summary.all[index];

  const [mode, setMode] = useState<'idle' | 'correcting' | 'asking' | 'chasing'>('idle');
  const [draft, setDraft] = useState('');
  const [sourceIdx, setSourceIdx] = useState(0);

  const navigate = (fieldId: string) => {
    setMode('idle');
    setDraft('');
    setSourceIdx(0);
    set({ ex: fieldId }, { replace: true });
  };

  const goTo = (i: number) => {
    const next = summary.all[Math.max(0, Math.min(i, summary.all.length - 1))];
    if (next) navigate(next.field.id);
  };

  /**
   * Advance to the next exception that is not yet cleared — including ones
   * parked with the client. Skipping those meant you never saw a line you had
   * already asked about, and only found it by pressing Previous.
   */
  const advanceToNextOpen = (justHandledId: string) => {
    const rest = summary.pending.filter((e) => e.field.id !== justHandledId);
    // Forward only. Wrapping round to the first unsettled line meant finishing
    // the last exception threw you back to one you had already walked past,
    // instead of to the finish line that summarises what is left.
    const after = rest.find((e) => summary.all.indexOf(e) > index);
    navigate(after ? after.field.id : 'done');
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (mode !== 'idle') return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'j') { e.preventDefault(); goTo(index + 1); }
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'k') { e.preventDefault(); goTo(index - 1); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (summary.all.length === 0) {
    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-sm text-center">
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-ok-soft text-ok"><Icon name="check" size={20} /></span>
          <h2 className="mt-3 text-lg font-semibold text-ink">Nothing needs a decision</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Every line on this return has either been checked or has no ambiguity to resolve.
          </p>
          <Button variant="secondary" className="mt-4" icon="arrowLeft" onClick={() => router.push(`/firm/returns/${returnId}`)}>
            Back to the return
          </Button>
        </div>
      </div>
    );
  }

  if (currentId === 'done' || !current) return <QueueComplete returnId={returnId} />;

  const { field, trace, kind, resolution, rerun: rerunRecord } = current;
  const clientReply = clientAnswerFor(returnId, field.id);
  const sentBack = work.reviews[field.id]?.kind === 'queried' ? work.reviews[field.id] : null;
  // The card reflects what is true now, not what was true when extraction ran.
  const shownInsight = displayedInsight(current, reviewer?.name.split(' ')[0], clientReply?.answer);
  const outstanding = openRequestFor(returnId, field.id);
  // After either a re-run or a recompute, the evidence should be the document
  // the figure now rests on — not the one it has just moved away from.
  const amendedEvidenceId = rerunRecord?.documentId
    ?? (rerunRecord?.subs.length
      ? (() => {
          const step = trace?.steps.find(
            (st) => st.input.kind === 'extraction' && st.input.regionId === rerunRecord.subs[0].regionId,
          );
          return step?.document?.supersededByDocumentId;
        })()
      : undefined);
  const waiting = resolution?.kind === 'asked';
  const askedByUs = waiting && !!(resolution as { taskId?: string }).taskId;
  const sources = trace?.steps.filter((s) => s.input.kind === 'extraction' && s.region) ?? [];
  const canApprove = allows('approve-field', { type: 'return', id: returnId });

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* ---------------------------------------------- progress bar */}
      <header className="shrink-0 border-b border-line bg-surface px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-ink">
            Exception {index + 1} of {summary.all.length}
          </span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
            <span
              className="block h-full rounded-full bg-ok transition-all duration-300"
              style={{ width: `${(summary.cleared.length / summary.all.length) * 100}%` }}
            />
          </span>
          <Meta>
            {summary.cleared.length} cleared
            {summary.waiting.length > 0 && ` · ${summary.waiting.length} waiting on ${client?.name.split(' ')[0]}`}
            {summary.pending.length > 0 && ` · ${summary.pending.length} left`}
          </Meta>
          <Button variant="ghost" icon="list" onClick={() => set({ mode: 'form', ex: null })}>
            Form view
          </Button>
        </div>
      </header>

      {/* ---------------------------------------------- the decision */}
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-2xl px-5 py-5">
            <div className="flex items-center gap-2">
              {/* Once a decision exists it carries the state; leaving "Not yet
                  checked" beside "Verified by PR" says two things at once. */}
              {!resolution && (
                <Chip tone={kind === 'conflict' ? 'danger' : kind === 'approval' || kind === 'recompute' ? 'warn' : kind === 'stale' ? 'danger' : 'ai'}>
                  {EXCEPTION_LABEL[kind]}
                </Chip>
              )}
              <Meta>Line <span className="ident">{field.line}</span></Meta>
              {rerunRecord && (
                <Chip tone="ai" icon="refresh">{rerunRecord.kind === 'rerun' ? 'Re-extracted' : 'Recomputed'}</Chip>
              )}
              {resolution && <ResolutionChip exception={current} />}
            </div>

            <h1 className="mt-2 text-xl leading-snug font-semibold text-ink">{field.label}</h1>
            <p className="mt-2 flex items-baseline gap-2.5">
              {rerunRecord && (
                <span className="tnum text-lg text-ink-subtle line-through">{formatMoney(rerunRecord.from)}</span>
              )}
              <span className={cx('tnum text-3xl font-semibold', field.value === null ? 'text-danger' : 'text-ink')}>
                {field.value === null ? 'No value' : formatMoney(field.value)}
              </span>
            </p>

            {/* The stale case, made actionable. Telling a preparer the source
                changed and then offering only Accept or Correct leaves them
                stuck: they cannot judge a figure they know is out of date. */}
            {kind === 'stale' && (
              <div className="mt-3 rounded-md border border-danger-line bg-danger-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-danger">
                  <Icon name="refresh" size={13} className="mt-px shrink-0" />
                  <span>
                    <span className="font-semibold">The source behind this figure was replaced. </span>
                    {client?.name.split(' ')[0]} uploaded an amended copy after extraction ran, so this
                    number came from the earlier version. Re-run extraction to see the current figure
                    before deciding.
                  </span>
                </p>
              </div>
            )}
            {rerunRecord?.kind === 'recomputed' && (
              <div className="mt-3 rounded-md border border-ok-line bg-ok-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-ok">
                  <Icon name="check" size={13} className="mt-px shrink-0" />
                  <span>
                    Recomputed from the amended figures — {formatMoney(rerunRecord.from)} became{' '}
                    {formatMoney(rerunRecord.to)}. Every total below it on the return has re-run itself.
                  </span>
                </p>
              </div>
            )}
            {/* The answer landed. It is evidence, not a decision — the line is
                back on the preparer's plate, now with something to go on. */}
            {clientReply && !resolution && (
              <div className="mt-3 rounded-md border border-ok-line bg-ok-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-ok">
                  <Icon name="message" size={13} className="mt-px shrink-0" />
                  <span>
                    <span className="font-semibold">{client?.name.split(' ')[0]} answered. </span>
                    “{clientReply.answer.text}”
                    {clientReply.answer.documentId && (
                      <span className="mt-0.5 block text-ok/80">
                        Her answer points at {getDocument(clientReply.answer.documentId)?.title}.
                      </span>
                    )}
                  </span>
                </p>
              </div>
            )}
            {/* The reviewer sent it back. Same shape as the client's answer
                landing, and for the same reason: it is a fact about the line
                that reopens it, not a decision that settles it. */}
            {sentBack && !resolution && (
              <div className="mt-3 rounded-md border border-warn-line bg-warn-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-warn">
                  <Icon name="undo" size={13} className="mt-px shrink-0" />
                  <span>
                    <span className="font-semibold">
                      {getUser(sentBack.by)?.name.split(' ')[0] ?? 'The reviewer'} sent this back.{' '}
                    </span>
                    “{sentBack.note}”
                    <span className="mt-0.5 block text-warn/80">
                      {formatDay(sentBack.at)} · internal — {client?.name.split(' ')[0]} is not told a return
                      went back to review.
                    </span>
                  </span>
                </p>
              </div>
            )}
            {/* A line already out with the client, before Priya arrived this morning. */}
            {waiting && !askedByUs && outstanding && (
              <div className="mt-3 rounded-md border border-warn-line bg-warn-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-warn">
                  <Icon name="clock" size={13} className="mt-px shrink-0" />
                  <span>
                    <span className="font-semibold">Already with {client?.name.split(' ')[0]}. </span>
                    You asked about this on {formatDay(outstanding.thread.messages[0]?.createdAt ?? outstanding.due)} and it was
                    due {relativeDays(outstanding.due)}. Chase it, or settle the line without the answer.
                  </span>
                </p>
              </div>
            )}
            {rerunRecord?.kind === 'rerun' && (
              <div className="mt-3 rounded-md border border-ok-line bg-ok-soft px-3 py-2.5">
                <p className="flex items-start gap-1.5 text-xs text-ok">
                  <Icon name="check" size={13} className="mt-px shrink-0" />
                  <span>
                    Re-extracted against the amended document — {formatMoney(rerunRecord.from)} became{' '}
                    {formatMoney(rerunRecord.to)}. Anything else reading that document has been flagged
                    for recompute. {resolution ? 'You have confirmed it.' : 'It is yours to accept or correct now.'}
                  </span>
                </p>
              </div>
            )}

            {/* --- the chain --- */}
            {trace?.derivation && (
              <Panel className="mt-4">
                <PanelHeader
                  icon="sum" title="Where this came from"
                  subtitle={trace.derivation.formula ?? undefined}
                />
                <ol className="px-3 py-2">
                  {trace.steps.map((step, i) => {
                    const isSource = step.input.kind === 'extraction' && !!step.region;
                    const active = isSource && sources.indexOf(step) === Math.min(sourceIdx, sources.length - 1);
                    // After a re-run the chain must show what actually changed,
                    // or the trace and the total contradict each other.
                    const sub = rerunRecord && step.input.kind === 'extraction'
                      ? rerunRecord.subs.find((x) => step.input.kind === 'extraction' && x.regionId === step.input.regionId)
                      : undefined;
                    return (
                      <li key={i}>
                        <button
                          disabled={!isSource}
                          onClick={() => setSourceIdx(sources.indexOf(step))}
                          className={cx(
                            'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left',
                            isSource && 'hover:bg-brand-soft',
                            active && 'bg-brand-soft',
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs text-ink">{step.input.label}</span>
                            {step.input.kind === 'extraction' && (
                              <span className="flex items-center gap-1">
                                <ConfidenceDot confidence={step.input.confidence} />
                                <Meta>{step.document?.title} · page {step.input.page}</Meta>
                              </span>
                            )}
                          </span>
                          <span className="tnum flex shrink-0 items-baseline gap-1.5 text-xs font-medium text-ink">
                            {sub && <span className="text-ink-subtle line-through">{formatMoney(sub.from)}</span>}
                            <span className={sub ? 'text-ok' : undefined}>{formatInput(sub ? sub.to : step.input.value)}</span>
                          </span>
                          {isSource && <Icon name="arrowRight" size={12} className="shrink-0 text-brand" />}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {trace.isStale && !rerunRecord && (
                  <p className="flex items-start gap-1.5 border-t border-danger-line bg-danger-soft px-3 py-2 text-xs text-danger">
                    <Icon name="refresh" size={12} className="mt-px shrink-0" />
                    The source document was re-uploaded after this value was extracted.
                  </p>
                )}
                {rerunRecord && (
                  <p className="flex items-start gap-1.5 border-t border-ok-line bg-ok-soft px-3 py-2 text-xs text-ok">
                    <Icon name="check" size={12} className="mt-px shrink-0" />
                    {rerunRecord.kind === 'rerun' ? 'Re-extracted' : 'Recomputed'} {formatDay(rerunRecord.at)} against the amended document.
                  </p>
                )}
              </Panel>
            )}

            {/* --- what the AI says --- */}
            {shownInsight && (
              <div className="mt-3">
                <AICard insight={shownInsight} onOpenRef={(r: Ref) => push(r)} />
              </div>
            )}

            <ExceptionConversation returnId={returnId} exception={current} onOpen={(r) => push(r)} />

            {field.lockedReason && (
              <p className="mt-3 flex items-start gap-1.5 rounded-sm border border-line bg-sunken px-3 py-2 text-xs text-ink-muted">
                <Icon name="lock" size={13} className="mt-px shrink-0" />{field.lockedReason}
              </p>
            )}
          </div>
        </div>

        {/* ---------------------------------------------- the evidence */}
        <aside className="hidden w-[460px] shrink-0 flex-col border-l border-line bg-sunken lg:flex">
          <ExceptionEvidence
            exception={current}
            returnId={returnId}
            onOpenRef={(r) => push(r)}
            amendedDocumentId={amendedEvidenceId}
            sourceIdx={Math.min(sourceIdx, Math.max(0, sources.length - 1))}
            onSourceChange={setSourceIdx}
          />
        </aside>
      </div>

      {/* ---------------------------------------------- the decision bar */}
      <footer className="shrink-0 border-t border-line bg-surface px-4 py-2.5">
        {mode === 'asking' && client ? (
          <AskClientComposer
            returnId={returnId} exception={current} client={client}
            onCancel={() => setMode('idle')}
            onSent={() => { setMode('idle'); advanceToNextOpen(field.id); }}
          />
        ) : mode === 'chasing' ? (
          <div className="flex items-end gap-2">
            <label className="flex-1">
              <span className="mb-1 block text-xs font-medium text-ink">
                Reminder on the existing thread — {outstanding?.thread.subject}
              </span>
              <input
                autoFocus value={draft} onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') { setMode('idle'); setDraft(''); } }}
                placeholder={`Hi ${client?.name.split(' ')[0]} — just circling back on this one. We are eight days from the filing deadline, so it would help to settle it this week.`}
                className="h-9 w-full rounded-sm border border-line bg-surface px-2 text-xs outline-none focus:border-brand"
              />
            </label>
            <Button
              variant="primary" icon="arrowRight"
              onClick={() => {
                chase(returnId, field.id, draft.trim() || `Hi ${client?.name.split(' ')[0]} — just circling back on this one. We are eight days from the filing deadline, so it would help to settle it this week.`);
                setMode('idle'); setDraft(''); advanceToNextOpen(field.id);
              }}
            >
              Send reminder
            </Button>
            <Button variant="ghost" onClick={() => { setMode('idle'); setDraft(''); }}>Cancel</Button>
          </div>
        ) : mode === 'correcting' ? (
          <div className="flex items-center gap-2">
            <label className="text-xs text-ink-muted">Correct line {field.line} to</label>
            <input
              autoFocus value={draft} onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && draft.trim()) {
                  correct(returnId, field.id, Number(draft.replace(/[^0-9.-]/g, '')));
                  setMode('idle'); setDraft(''); advanceToNextOpen(field.id);
                }
                if (e.key === 'Escape') { setMode('idle'); setDraft(''); }
              }}
              inputMode="decimal" placeholder={field.value === null ? '0' : String(field.value)}
              className="tnum h-8 w-40 rounded-sm border border-brand bg-surface px-2 text-sm outline-none"
            />
            <Button
              variant="primary" icon="check" disabled={!draft.trim()}
              onClick={() => {
                correct(returnId, field.id, Number(draft.replace(/[^0-9.-]/g, '')));
                setMode('idle'); setDraft(''); advanceToNextOpen(field.id);
              }}
            >
              Save correction
            </Button>
            <Button variant="ghost" onClick={() => { setMode('idle'); setDraft(''); }}>Cancel</Button>
            <Meta className="ml-auto">Anything calculated from this line will be flagged for recompute, not silently changed.</Meta>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="ghost" icon="arrowLeft" onClick={() => goTo(index - 1)} disabled={index === 0}>Previous</Button>

            <div className="flex flex-1 flex-wrap items-center justify-center gap-2">
              {/* The bar reads the conversation the card is already showing.
                  Offering "Ask" on a line you asked about nine days ago was the
                  product not listening to itself. */}
              {waiting ? (
                <>
                  <Button icon="message" onClick={() => setMode('chasing')}>
                    {askedByUs ? `Remind ${client?.name.split(' ')[0]}` : `Chase ${client?.name.split(' ')[0]}`}
                  </Button>
                  {kind === 'conflict' && sources.length >= 2
                    ? sources.slice(0, 2).map((sr) => (
                        <Button
                          key={sr.input.label} variant="primary" icon="check"
                          onClick={() => { decideAnyway(returnId, field.id, sr.input.value); advanceToNextOpen(field.id); }}
                        >
                          Decide: use {formatMoney(sr.input.value)}
                        </Button>
                      ))
                    : (
                      <Button
                        variant="primary" icon="check"
                        onClick={() => { decideAnyway(returnId, field.id, field.value); advanceToNextOpen(field.id); }}
                      >
                        Decide without the answer
                      </Button>
                    )}
                  {askedByUs && <Button variant="ghost" icon="undo" onClick={() => undo(returnId, field.id)}>Undo</Button>}
                </>
              ) : resolution ? (
                <>
                  <ResolutionChip exception={current} />
                  <Button icon="undo" onClick={() => undo(returnId, field.id)}>Undo</Button>
                </>
              ) : kind === 'stale' ? (
                <>
                  <Button variant="primary" icon="refresh" onClick={() => rerun(returnId, field.id)}>
                    Re-run extraction against the amended document
                  </Button>
                  <Button icon="message" onClick={() => setMode('asking')}>Ask {client?.name.split(' ')[0]}</Button>
                </>
              ) : kind === 'recompute' ? (
                <>
                  <Button variant="primary" icon="refresh" onClick={() => recomputeLine(returnId, field.id)}>
                    Recompute this line
                  </Button>
                  <Button icon="pencil" onClick={() => setMode('correcting')}>Correct</Button>
                </>
              ) : kind === 'conflict' ? (
                <>
                  {sources.slice(0, 2).map((sr) => {
                    const named = !!clientReply?.answer.documentId
                      && sr.document?.id === clientReply.answer.documentId;
                    return (
                      <Button
                        key={sr.input.label}
                        variant={named || !clientReply?.answer.documentId ? 'primary' : 'secondary'}
                        icon="check"
                        onClick={() => { accept(returnId, field.id, sr.input.value); advanceToNextOpen(field.id); }}
                      >
                        Use {formatMoney(sr.input.value)}
                        {named ? ` — ${client?.name.split(' ')[0]}’s answer` : ''}
                      </Button>
                    );
                  })}
                  <Button icon="message" onClick={() => setMode('asking')}>Ask {client?.name.split(' ')[0]}</Button>
                </>
              ) : kind === 'approval' ? (
                canApprove ? (
                  <>
                    <Button variant="primary" icon="check" onClick={() => { accept(returnId, field.id); advanceToNextOpen(field.id); }}>Approve</Button>
                    <Button icon="pencil" onClick={() => setMode('correcting')}>Correct</Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="primary" icon="arrowRight"
                      onClick={() => { escalate(returnId, field.id, rtn.reviewerId); advanceToNextOpen(field.id); }}
                    >
                      Send to {reviewer?.name.split(' ')[0]} for approval
                    </Button>
                    <Button icon="pencil" onClick={() => setMode('correcting')}>Correct</Button>
                    <Meta className="max-w-xs">{why('approve-field', { type: 'return', id: returnId })}</Meta>
                  </>
                )
              ) : kind === 'queried' ? (
                /* The reviewer asked for something. Accepting it unchanged is
                   not one of the moves — she either changes it, or sends it
                   back to him with her reasoning. */
                <>
                  <Button variant="primary" icon="pencil" onClick={() => setMode('correcting')}>
                    Correct it
                  </Button>
                  <Button
                    icon="arrowRight"
                    onClick={() => { escalate(returnId, field.id, rtn.reviewerId); advanceToNextOpen(field.id); }}
                  >
                    Back to {reviewer?.name.split(' ')[0]} unchanged
                  </Button>
                  <Button icon="message" onClick={() => setMode('asking')}>Ask {client?.name.split(' ')[0]}</Button>
                </>
              ) : (
                <>
                  <Button variant="primary" icon="check" onClick={() => { accept(returnId, field.id); advanceToNextOpen(field.id); }}>
                    {rerunRecord ? `Accept ${formatMoney(field.value)}` : 'Accept as correct'}
                  </Button>
                  <Button icon="pencil" onClick={() => setMode('correcting')}>Correct</Button>
                  <Button icon="message" onClick={() => setMode('asking')}>Ask {client?.name.split(' ')[0]}</Button>
                  {rerunRecord && (
                    <Button variant="ghost" icon="undo" onClick={() => undo(returnId, field.id)}>
                      Undo {rerunRecord.kind === 'rerun' ? 're-run' : 'recompute'}
                    </Button>
                  )}
                </>
              )}
            </div>

            <Button variant="ghost" iconRight="arrowRight" onClick={() => goTo(index + 1)} disabled={index >= summary.all.length - 1}>Next</Button>
          </div>
        )}
      </footer>
    </div>
  );
}

function ResolutionChip({ exception }: { exception: Exception }) {
  const r = exception.resolution;
  if (!r) return null;
  if (r.kind === 'accepted') return <Chip tone="ok" icon="check">Verified by {getUser(r.by)?.initials}</Chip>;
  if (r.kind === 'corrected') return <Chip tone="neutral" icon="undo">Corrected by {getUser(r.by)?.initials}</Chip>;
  if (r.kind === 'escalated') return <Chip tone="warn" icon="arrowRight">With {getUser(r.to)?.name.split(' ')[0]}</Chip>;
  return <Chip tone="warn" icon="clock">Asked · due {relativeDays(r.due)}</Chip>;
}

/* ------------------------------------------------------------------ *
 * The finish line. Its absence is why the product felt unnavigable.
 * ------------------------------------------------------------------ */

function QueueComplete({ returnId }: { returnId: string }) {
  const { exceptions, advance, stageOf, nextAction, canSendToReview } = useWork();
  const [override, setOverride] = useState(false);
  const { user } = useSession();
  const { set } = useUrlState();
  const router = useRouter();
  const summary = exceptions(returnId);

  // Finishing one return should hand you the next one, not drop you on a dead
  // end. This is the seam where a day becomes a workflow rather than a series
  // of separate visits.
  const upNext = useMemo(() => {
    const mine = rankQueue(returnsForPreparer(user.id).filter((r) => r.id !== returnId));
    return mine.find((r) => nextAction(r.rtn.id).kind === 'work') ?? null;
  }, [user.id, returnId, nextAction]);
  const rtn = getReturn(returnId)!;
  const reviewer = getUser(rtn.reviewerId);
  const client = clientContactFor(returnId);
  const stage = stageOf(returnId);
  const sent = stage === 'internal-review';
  const gate = canSendToReview(returnId);

  return (
    <div className="grid h-full place-items-center px-6">
      <div className="w-full max-w-md text-center">
        <span className={cx('mx-auto grid size-11 place-items-center rounded-full', sent ? 'bg-brand-soft text-brand' : 'bg-ok-soft text-ok')}>
          <Icon name={sent ? 'arrowRight' : 'check'} size={22} />
        </span>
        <h2 className="mt-3 text-xl font-semibold text-ink">
          {sent ? `Sent to ${reviewer?.name}` : `${summary.cleared.length} of ${summary.all.length} cleared`}
        </h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          {sent
            ? `This return is now in internal review. ${client?.name.split(' ')[0]} can see that it has moved on.`
            : summary.waiting.length > 0
              ? `Every decision that was yours to make has been made. ${summary.waiting.length} question${summary.waiting.length === 1 ? ' is' : 's are'} still with ${client?.name.split(' ')[0]}.`
              : 'Everything on this return has been decided.'}
        </p>

        {summary.waiting.length > 0 && !sent && (
          <ul className="mt-4 space-y-1 rounded-md border border-warn-line bg-warn-soft px-3 py-2.5 text-left">
            {summary.waiting.map((e) => (
              <li key={e.field.id} className="flex items-center gap-2 text-xs text-warn">
                <Icon name="clock" size={12} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">Line {e.field.line} — {e.field.label}</span>
                {e.resolution?.kind === 'asked' && <Meta className="text-warn">due {relativeDays(e.resolution.due)}</Meta>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex flex-col items-stretch gap-2">
          {/*
            Domain rule: a return does not go to a reviewer while client questions
            that bear on the figures are still open. Reviewing an incomplete return
            burns the reviewer's pass and guarantees rework, so firms hold it in
            preparation until the open-items list is clear.

            Blocked by default, overridable in one click — because immaterial items
            genuinely do get waived, and a system that cannot be overridden gets
            worked around instead.
          */}
          {!sent && !gate.allowed && !override && (
            <div className="rounded-md border border-warn-line bg-warn-soft px-3 py-2.5 text-left">
              <p className="flex items-start gap-1.5 text-xs text-warn">
                <Icon name="lock" size={13} className="mt-px shrink-0" />
                <span><span className="font-semibold">Not ready for review. </span>{gate.reason}</span>
              </p>
              <button onClick={() => setOverride(true)} className="mt-1.5 text-xs text-warn underline hover:text-ink">
                Send anyway — the open item does not affect the figures under review
              </button>
            </div>
          )}
          {!sent && (gate.allowed || override) && (
            <Button
              variant="primary" size="md" iconRight="arrowRight"
              onClick={() => advance(returnId, 'internal-review')}
            >
              Send to {reviewer?.name.split(' ')[0]} for review
              {override ? ' anyway' : ''}
            </Button>
          )}
          <Button size="md" icon="arrowLeft" onClick={() => router.push(`/firm/returns/${returnId}`)}>
            Back to the return
          </Button>
          {summary.open.length > 0 && (
            <button onClick={() => set({ ex: summary.open[0].field.id }, { replace: true })} className="text-xs text-ink-subtle underline hover:text-ink">
              {summary.open.length} still open — go back to them
            </button>
          )}
          {sent && upNext && (
            <button
              onClick={() => router.push(`/firm/returns/${upNext.rtn.id}/review`)}
              className="mt-1 flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-brand-line"
            >
              <span className="min-w-0 flex-1">
                <Meta className="block">Up next</Meta>
                <span className="block truncate text-xs font-medium text-ink">{getClient(upNext.rtn.clientId)?.name}</span>
                <Meta className="block">{nextAction(upNext.rtn.id).label} · due {relativeDays(upNext.rtn.deadline)}</Meta>
              </span>
              <Icon name="arrowRight" size={14} className="shrink-0 text-brand" />
            </button>
          )}
          {sent && (
            <button onClick={() => router.push('/firm')} className="text-xs text-ink-subtle underline hover:text-ink">
              Back to Today
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
