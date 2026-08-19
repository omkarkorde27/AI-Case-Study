'use client';

import { useEffect } from 'react';
import { Ref } from '@/lib/types';
import {
  documentsFor, getDocument, getTask, getThread, getUser, questionsFor,
  relatedTo, resolveRef,
} from '@/lib/graph';
import { formatDate, formatMoney, relativeDays } from '@/lib/format';
import { Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { ThreadView } from '@/components/collab/Thread';
import { TracePanel } from '@/components/trace/TracePanel';
import { useSession, useUrlState } from './session';

/**
 * Challenge 04 — the overlay stack.
 *
 * Opening a related object never navigates away. It stacks on top, with the
 * workspace still visible (and still scrolled where you left it) behind. The
 * stack is serialised into the URL, so:
 *
 *   - Escape pops exactly one level
 *   - the browser back button unwinds one level, not the whole workspace
 *   - a pasted link reopens the same stack, three levels deep, on someone
 *     else's machine
 *
 * That last property is what turns "we preserve context" from a claim into
 * something a reviewer can verify in ten seconds.
 */

export function StackBreadcrumb({ rootLabel, returnId }: { rootLabel: string; returnId: string }) {
  const { stack, popTo, clearStack } = useUrlState();
  if (stack.length === 0) return null;
  return (
    <nav aria-label="Overlay stack" className="flex items-center gap-1 overflow-x-auto whitespace-nowrap px-3 py-1.5 text-2xs">
      <button onClick={clearStack} className="shrink-0 text-ink-muted hover:text-brand hover:underline">
        {rootLabel}
      </button>
      {stack.map((r, i) => {
        const res = resolveRef(r, returnId);
        const last = i === stack.length - 1;
        return (
          <span key={`${r.type}:${r.id}`} className="flex shrink-0 items-center gap-1">
            <Icon name="chevronRight" size={11} className="text-ink-subtle" />
            <button
              onClick={() => popTo(i)}
              className={cx('max-w-[220px] truncate', last ? 'font-medium text-ink' : 'text-ink-muted hover:text-brand hover:underline')}
            >
              {res.title}
            </button>
          </span>
        );
      })}
    </nav>
  );
}

export function OverlayStack({ returnId }: { returnId: string }) {
  const { stack, pop, push, set, get } = useUrlState();
  const { touch } = useSession();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && stack.length) { e.preventDefault(); pop(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stack.length, pop]);

  useEffect(() => {
    const top = stack[stack.length - 1];
    if (top) touch(top);
    // `touch` is stable enough for this; re-running on identity churn would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stack.length, stack[stack.length - 1]?.id]);

  if (stack.length === 0) return null;

  return (
    <>
      <div className="fixed inset-0 z-30 bg-inverse/20" onClick={pop} aria-hidden />
      {stack.map((r, i) => {
        const depth = stack.length - 1 - i;
        const res = resolveRef(r, returnId);
        return (
          <aside
            key={`${r.type}:${r.id}:${i}`}
            style={{ right: depth * 26, zIndex: 31 + i }}
            className={cx(
              'fixed top-0 bottom-0 flex w-[min(620px,88vw)] flex-col border-l border-line-strong bg-surface shadow-2xl',
              depth > 0 && 'brightness-[0.985]',
            )}
            role="dialog" aria-label={res.title}
          >
            <header className="flex shrink-0 items-start gap-2 border-b border-line px-3 py-2.5">
              <Icon
                name={r.type === 'document' ? 'doc' : r.type === 'thread' ? 'message' : r.type === 'task' ? 'task' : r.type === 'question' ? 'info' : 'list'}
                size={15} className="mt-0.5 shrink-0 text-ink-subtle"
              />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-ink">{res.title}</h2>
                <Meta className="block truncate">{res.subtitle}</Meta>
              </div>
              <Button variant="ghost" icon="x" onClick={pop} aria-label="Close (Esc)">Esc</Button>
            </header>

            <div className="min-h-0 flex-1 overflow-hidden">
              {!res.exists ? (
                <div className="px-4 py-8 text-center">
                  <Icon name="info" size={20} className="mx-auto text-ink-subtle" />
                  <p className="mt-2 text-sm font-medium text-ink-muted">This object is no longer available.</p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    The link still resolves, so you know where you were rather than hitting a dead page.
                  </p>
                </div>
              ) : (
                <OverlayBody
                  target={r} returnId={returnId}
                  onOpenRef={(next) => push(next)}
                  onJumpToSource={(documentId, page, regionId) => {
                    set({ doc: documentId, page: String(page), region: regionId });
                    push({ type: 'document', id: documentId });
                  }}
                  activeRegion={get('region')}
                  activePage={Number(get('page') ?? 1)}
                />
              )}
            </div>
          </aside>
        );
      })}
    </>
  );
}

function OverlayBody({
  target, returnId, onOpenRef, onJumpToSource, activeRegion, activePage,
}: {
  target: Ref;
  returnId: string;
  onOpenRef: (r: Ref) => void;
  onJumpToSource: (documentId: string, page: number, regionId: string) => void;
  activeRegion: string | null;
  activePage: number;
}) {
  const { set } = useUrlState();
  const page = activePage;
  const setPage = (next: number) => set({ page: String(next), region: null }, { replace: true });

  if (target.type === 'document') {
    const doc = getDocument(target.id);
    if (!doc) return null;
    const groups = relatedTo(target, doc.returnId);
    return (
      <div className="flex h-full min-h-0">
        <div className="min-h-0 flex-1 overflow-y-auto bg-sunken p-4">
          <DocumentRender doc={doc} page={page} highlightRegionId={activeRegion} />
          {doc.pageCount > 1 && (
            <div className="mt-3 flex items-center justify-center gap-1.5">
              <Button variant="ghost" icon="arrowLeft" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</Button>
              <Meta>Page {page} of {doc.pageCount}</Meta>
              <Button variant="ghost" iconRight="arrowRight" disabled={page >= doc.pageCount} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </div>
        <div className="w-56 shrink-0 overflow-y-auto border-l border-line px-2.5 py-3">
          <Meta className="block font-semibold tracking-wide uppercase">Document</Meta>
          <dl className="mt-1.5 space-y-1.5 text-2xs">
            <div><dt className="text-ink-subtle">Type</dt><dd className="text-ink">{doc.kind}</dd></div>
            <div><dt className="text-ink-subtle">Issuer</dt><dd className="text-ink">{doc.issuer}</dd></div>
            <div><dt className="text-ink-subtle">Uploaded</dt><dd className="text-ink">{formatDate(doc.uploadedAt)}</dd></div>
            <div><dt className="text-ink-subtle">By</dt><dd className="text-ink">{getUser(doc.uploadedById)?.name}</dd></div>
          </dl>
          {doc.needsReview && <Chip tone="danger" icon="alert" className="mt-2">Needs review</Chip>}
          {doc.supersededByDocumentId && (
            <p className="mt-2 rounded-sm border border-danger-line bg-danger-soft px-1.5 py-1 text-2xs text-danger">
              Superseded by a corrected version.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.label} className="mt-3">
              <Meta className="block font-semibold tracking-wide uppercase">{g.label}</Meta>
              <div className="mt-1 flex flex-col gap-0.5">
                {g.refs.slice(0, 8).map((r) => {
                  const res = resolveRef(r, returnId);
                  return (
                    <button key={`${r.type}:${r.id}`} onClick={() => onOpenRef(r)}
                      className="truncate rounded-sm px-1 py-0.5 text-left text-2xs text-ink hover:bg-sunken">
                      {res.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (target.type === 'thread') {
    const thread = getThread(target.id);
    if (!thread) return null;
    return <ThreadView thread={thread} onOpenRef={onOpenRef} />;
  }

  if (target.type === 'field') {
    return (
      <TracePanel
        returnId={returnId} fieldId={target.id}
        onJumpToSource={onJumpToSource} onOpenRef={onOpenRef}
      />
    );
  }

  if (target.type === 'task') {
    const task = getTask(target.id);
    if (!task) return null;
    const owner = getUser(task.ownerId);
    const anchor = resolveRef(task.anchor, returnId);
    return (
      <div className="space-y-3 overflow-y-auto p-3">
        <Panel>
          <PanelHeader icon="task" title="Task" />
          <div className="space-y-2 px-3 py-2.5">
            <p className="text-sm font-medium text-ink">{task.title}</p>
            <div className="flex flex-wrap gap-1.5">
              <Chip tone={task.status === 'done' ? 'ok' : task.blocking ? 'danger' : 'neutral'} icon={task.status === 'done' ? 'check' : 'clock'}>
                {task.status === 'done' ? 'Done' : task.blocking ? 'Blocking' : 'Open'}
              </Chip>
              <Chip tone={task.ownerSide === 'client' ? 'warn' : 'brand'} icon="user">{owner?.name}</Chip>
              <Chip tone="neutral" icon="clock">Due {relativeDays(task.dueDate)}</Chip>
            </div>
            <button onClick={() => onOpenRef(task.anchor)} className="flex w-full items-center gap-1.5 rounded-sm border border-line px-2 py-1.5 text-left hover:bg-sunken">
              <Icon name="link" size={12} className="text-ink-subtle" />
              <span className="min-w-0 flex-1 truncate text-xs">{anchor.title}</span>
              <Icon name="arrowRight" size={11} className="text-ink-subtle" />
            </button>
          </div>
        </Panel>
      </div>
    );
  }

  if (target.type === 'question') {
    const q = questionsFor(returnId).find((x) => x.id === target.id);
    if (!q) return null;
    return (
      <div className="space-y-3 overflow-y-auto p-3">
        <Panel>
          <PanelHeader icon="info" title="Questionnaire item" />
          <div className="space-y-2 px-3 py-2.5">
            <p className="text-sm font-medium text-ink">{q.prompt}</p>
            {q.helpText && <p className="text-xs text-ink-muted">{q.helpText}</p>}
            <Chip tone={q.state === 'answered' ? 'ok' : q.state === 'needs-followup' ? 'warn' : 'neutral'}>
              {q.state === 'answered' ? `Answered: ${q.answer}` : q.state === 'needs-followup' ? 'Needs follow-up' : 'Not answered'}
            </Chip>
          </div>
        </Panel>
      </div>
    );
  }

  if (target.type === 'return') {
    const docs = documentsFor(target.id);
    return (
      <div className="space-y-3 overflow-y-auto p-3">
        <Panel>
          <PanelHeader icon="list" title="Return" subtitle={`${docs.length} documents`} />
          <div className="px-3 py-2.5">
            <a href={`/firm/returns/${target.id}/review`} className="text-xs text-brand hover:underline">
              Open the full return workspace →
            </a>
          </div>
        </Panel>
      </div>
    );
  }

  return null;
}

export { formatMoney };
