'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ref } from '@/lib/types';
import {
  clientContactFor, getClient, getReturn, getUser, formatMoney, rankQueue,
  relativeDays, returnsForPreparer,
} from '@/lib/graph';
import { EXCEPTION_LABEL, Exception } from '@/lib/work/model';
import { useWork } from '@/lib/work/store';
import { Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { ConfidenceDot } from '@/components/ds/Value';
import { AICard } from '@/components/ds/AICard';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { useSession, useUrlState } from '@/components/shell/session';
import { AskClientComposer } from './AskClientComposer';

/* ==================================================================
   The exception queue.

   The single change that makes this product navigable. Previously you landed
   on 33 form lines with nothing telling you what to do. Now you land on
   "Exception 3 of 8" with one decision in front of you and a finish line.

   The form view still exists — it is one toggle away — but it stops being the
   default, because browsing a return is not the job. Clearing it is.
   ================================================================== */

export function ExceptionQueue({ returnId }: { returnId: string }) {
  const { exceptions, accept, correct, escalate, recompute, undo } = useWork();
  const { allows, why } = useSession();
  const { get, set, push } = useUrlState();
  const router = useRouter();

  const summary = exceptions(returnId);
  const rtn = getReturn(returnId)!;
  const client = clientContactFor(returnId);
  const reviewer = getUser(rtn.reviewerId);

  // No URL parameter means "wherever the work is" — derived, not written into
  // the URL by an effect. It is only written when the user actually navigates.
  const currentId = get('ex') ?? (summary.open[0] ?? summary.all[0])?.field.id;
  const index = Math.max(0, summary.all.findIndex((e) => e.field.id === currentId));
  const current: Exception | undefined = summary.all[index];

  const [mode, setMode] = useState<'idle' | 'correcting' | 'asking'>('idle');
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

  /** After a decision, jump to the next thing still needing one. */
  const advanceToNextOpen = (justResolvedId: string) => {
    const rest = summary.open.filter((e) => e.field.id !== justResolvedId);
    if (rest.length === 0) { navigate('done'); return; }
    const after = rest.find((e) => summary.all.indexOf(e) > index) ?? rest[0];
    navigate(after.field.id);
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

  const { field, insight, trace, kind, resolution } = current;
  const sources = trace?.steps.filter((s) => s.input.kind === 'extraction' && s.region) ?? [];
  const activeSource = sources[Math.min(sourceIdx, sources.length - 1)];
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
            {summary.open.length > 0 && ` · ${summary.open.length} left`}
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
              <Chip tone={kind === 'conflict' ? 'danger' : kind === 'approval' ? 'warn' : kind === 'recompute' ? 'warn' : 'ai'}>
                {EXCEPTION_LABEL[kind]}
              </Chip>
              <Meta>Line {field.line}</Meta>
              {resolution && <ResolutionChip exception={current} />}
            </div>

            <h1 className="mt-2 text-xl leading-snug font-semibold text-ink">{field.label}</h1>
            <p className={cx('tnum mt-2 text-3xl font-semibold', field.value === null ? 'text-danger' : 'text-ink')}>
              {field.value === null ? 'No value' : formatMoney(field.value)}
            </p>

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
                          <span className="tnum shrink-0 text-xs font-medium text-ink">{formatMoney(step.input.value)}</span>
                          {isSource && <Icon name="arrowRight" size={12} className="shrink-0 text-brand" />}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {trace.isStale && (
                  <p className="flex items-start gap-1.5 border-t border-danger-line bg-danger-soft px-3 py-2 text-2xs text-danger">
                    <Icon name="refresh" size={12} className="mt-px shrink-0" />
                    The source document was re-uploaded after this value was extracted.
                  </p>
                )}
              </Panel>
            )}

            {/* --- what the AI says --- */}
            {insight && (
              <div className="mt-3">
                <AICard insight={insight} onOpenRef={(r: Ref) => push(r)} />
              </div>
            )}

            {field.lockedReason && (
              <p className="mt-3 flex items-start gap-1.5 rounded-sm border border-line bg-sunken px-3 py-2 text-xs text-ink-muted">
                <Icon name="lock" size={13} className="mt-px shrink-0" />{field.lockedReason}
              </p>
            )}
          </div>
        </div>

        {/* ---------------------------------------------- the evidence */}
        <aside className="hidden w-[460px] shrink-0 flex-col border-l border-line bg-sunken lg:flex">
          {activeSource?.document ? (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
                <Meta className="font-semibold tracking-wide uppercase">Source</Meta>
                <span className="min-w-0 flex-1 truncate text-2xs text-ink">{activeSource.document.title}</span>
                {sources.length > 1 && (
                  <Meta>{Math.min(sourceIdx, sources.length - 1) + 1} of {sources.length}</Meta>
                )}
                <Button variant="ghost" iconRight="external" onClick={() => push({ type: 'document', id: activeSource.document!.id })}>
                  Open
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <DocumentRender
                  doc={activeSource.document}
                  page={activeSource.input.kind === 'extraction' ? activeSource.input.page : 1}
                  highlightRegionId={activeSource.region?.id}
                />
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-items-center px-6 text-center">
              <div>
                <Icon name="doc" size={20} className="mx-auto text-ink-subtle" />
                <p className="mt-2 text-xs font-medium text-ink-muted">No source document</p>
                <p className="mt-1 text-2xs text-ink-subtle">
                  This figure came from the client, not from a document we hold.
                </p>
              </div>
            </div>
          )}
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

            <div className="flex flex-1 items-center justify-center gap-2">
              {resolution ? (
                <>
                  <ResolutionChip exception={current} />
                  <Button icon="undo" onClick={() => undo(returnId, field.id)}>Undo</Button>
                </>
              ) : kind === 'recompute' ? (
                <Button variant="primary" icon="refresh" onClick={() => { recompute(field.id); advanceToNextOpen(field.id); }}>
                  Recompute this line
                </Button>
              ) : kind === 'conflict' ? (
                <>
                  {sources.slice(0, 2).map((s) => (
                    <Button
                      key={s.input.label} variant="primary" icon="check"
                      onClick={() => { accept(returnId, field.id, s.input.value); advanceToNextOpen(field.id); }}
                    >
                      Use {formatMoney(s.input.value)}
                    </Button>
                  ))}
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
                    {/* The capability layer is doing real work here: a preparer
                        cannot approve, so the action becomes a hand-off. */}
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
              ) : (
                <>
                  <Button variant="primary" icon="check" onClick={() => { accept(returnId, field.id); advanceToNextOpen(field.id); }}>
                    Accept as correct
                  </Button>
                  <Button icon="pencil" onClick={() => setMode('correcting')}>Correct</Button>
                  <Button icon="message" onClick={() => setMode('asking')}>Ask {client?.name.split(' ')[0]}</Button>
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
  const { exceptions, advance, stageOf, nextAction } = useWork();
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
              ? `${summary.waiting.length} question${summary.waiting.length === 1 ? ' is' : 's are'} still with ${client?.name.split(' ')[0]}. You can send the rest for review now, or wait.`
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
          {!sent && (
            <Button
              variant="primary" size="md" iconRight="arrowRight"
              onClick={() => advance(returnId, 'internal-review')}
            >
              Send to {reviewer?.name.split(' ')[0]} for review
            </Button>
          )}
          <Button size="md" icon="arrowLeft" onClick={() => router.push(`/firm/returns/${returnId}`)}>
            Back to the return
          </Button>
          {summary.open.length > 0 && (
            <button onClick={() => set({ ex: summary.open[0].field.id }, { replace: true })} className="text-2xs text-ink-subtle underline hover:text-ink">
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
            <button onClick={() => router.push('/firm')} className="text-2xs text-ink-subtle underline hover:text-ink">
              Back to Today
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
