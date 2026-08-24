'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Ref, ReturnField } from '@/lib/types';
import { derivationsFor, getDocument, getInsight, getUser, traceField } from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { useWork } from '@/lib/work/store';
import { Button, Empty, Meta, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Value } from '@/components/ds/Value';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { TracePanel } from '@/components/trace/TracePanel';
import { ExceptionQueue } from '@/components/work/ExceptionQueue';
import { ReviewQueue } from '@/components/work/ReviewQueue';
import { useSession, useUrlState } from '@/components/shell/session';

/**
 * Two modes over the same return.
 *
 *   queue (default) — one decision at a time, with a finish line
 *   form            — the whole 1040, for when you want to scan or check
 *
 * The form is not gone; it stopped being the default. Browsing a return is not
 * the job, so it should not be the thing you land in.
 */
export default function ReviewPage() {
  const { id: returnId } = useParams<{ id: string }>();
  const { get } = useUrlState();
  const { isReviewing, stageOf } = useWork();
  const mode = get('mode') ?? 'queue';
  if (mode === 'form') return <FormView returnId={returnId} />;
  // Same URL, same shell, same components — a different question over the same
  // data. The reviewer's job is not the preparer's job with other words on it,
  // so it does not get the preparer's screen.
  //
  // And once a return is in review the preparer's exception queue is empty by
  // definition, so sending her there showed her a finished list and told her
  // nothing. She gets the reviewer's view, read-only: what he has signed off,
  // what he has not, and nothing to press.
  if (stageOf(returnId) === 'internal-review') {
    if (isReviewing(returnId)) return <ReviewQueue returnId={returnId} />;
    return <ReviewQueue returnId={returnId} readOnly />;
  }
  return <ExceptionQueue returnId={returnId} />;
}

/* ------------------------------------------------------------------ *
 * The full form.
 * ------------------------------------------------------------------ */

function FormView({ returnId }: { returnId: string }) {
  const { get, set, push } = useUrlState();
  const { user } = useSession();
  const { fields: workFields, exceptions, correct, accept, recomputeLine, undo, work } = useWork();

  /** Who signed this figure off, from the record rather than the session. */
  const verifierOf = (fieldId: string) => {
    const r = work.resolutions[fieldId];
    const v = work.reviews[fieldId];
    if (v?.kind === 'approved') return getUser(v.by)?.initials;
    if (r?.kind === 'accepted' || r?.kind === 'corrected') return getUser(r.by)?.initials;
    return undefined;
  };


  const fields = workFields(returnId);
  const summary = exceptions(returnId);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [exceptionsOnly, setExceptionsOnly] = useState(false);

  const selectedId = get('field');

  const derivedSource = useMemo(() => {
    if (!selectedId) return null;
    const step = traceField(returnId, selectedId)?.steps.find(
      (s) => s.input.kind === 'extraction' && s.region,
    );
    return step && step.input.kind === 'extraction'
      ? { doc: step.input.documentId, page: step.input.page, region: step.input.regionId }
      : null;
  }, [returnId, selectedId]);

  const docId = get('doc') ?? derivedSource?.doc ?? null;
  const regionId = get('region') ?? (get('doc') ? null : derivedSource?.region ?? null);
  const page = Number(get('page') ?? derivedSource?.page ?? 1);
  const doc = docId ? getDocument(docId) : null;

  const openCount = summary.open.length;
  const openKey = summary.open.map((e) => e.field.id).join(',');

  const bySection = useMemo(() => {
    const openIds = new Set(openKey ? openKey.split(',') : []);
    return SECTIONS.map((s) => {
      const all = fields.filter((f) => f.sectionKey === s.key);
      const flagged = all.filter((f) => openIds.has(f.id));
      return { ...s, fields: exceptionsOnly ? flagged : all, total: all.length, exceptions: flagged.length };
    }).filter((s) => s.fields.length > 0 || !exceptionsOnly);
  }, [fields, exceptionsOnly, openKey]);

  function selectField(f: ReturnField) {
    const trace = traceField(returnId, f.id);
    const first = trace?.steps.find((s) => s.input.kind === 'extraction' && s.region);
    set({
      field: f.id,
      ...(first && first.input.kind === 'extraction'
        ? { doc: first.input.documentId, page: String(first.input.page), region: first.input.regionId }
        : {}),
    }, { replace: true });
    if (typeof window !== 'undefined' && window.innerWidth < 1280) push({ type: 'field', id: f.id });
  }

  return (
    <div className="flex h-full min-h-0">
      <aside className="hidden w-48 shrink-0 flex-col border-r border-line bg-raised lg:flex">
        <div className="border-b border-line px-2.5 py-2">
          <Button variant="ghost" icon="arrowLeft" onClick={() => set({ mode: null, field: null })}>
            Back to queue
          </Button>
        </div>
        <nav className="flex-1 overflow-y-auto p-1.5">
          {bySection.map((s) => (
            <a key={s.key} href={`#section-${s.key}`}
              className="flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-xs text-ink-muted hover:bg-sunken hover:text-ink">
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              {s.exceptions > 0 && (
                <span className="tnum rounded-xs bg-brand-soft px-1 text-[10px] font-medium text-brand">{s.exceptions}</span>
              )}
            </a>
          ))}
        </nav>
        <div className="border-t border-line px-2.5 py-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs">
            <input type="checkbox" checked={exceptionsOnly}
              onChange={(e) => setExceptionsOnly(e.target.checked)}
              className="size-3 accent-[var(--color-brand)]" />
            <span className={exceptionsOnly ? 'font-medium text-ink' : 'text-ink-muted'}>
              Exceptions only ({openCount})
            </span>
          </label>
          <Meta className="mt-1 block leading-tight">Collapses the return to the lines that still need a person.</Meta>
        </div>
      </aside>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-4">
          {bySection.map((s) => {
            const isCollapsed = collapsed.has(s.key);
            return (
              <section key={s.key} id={`section-${s.key}`} className="mb-3">
                <button
                  onClick={() => setCollapsed((c) => {
                    const n = new Set(c);
                    if (n.has(s.key)) n.delete(s.key); else n.add(s.key);
                    return n;
                  })}
                  className="flex w-full items-center gap-2 rounded-t-md border border-line bg-raised px-3 py-2 text-left hover:bg-sunken"
                >
                  <Icon name={isCollapsed ? 'chevronRight' : 'chevronDown'} size={14} className="text-ink-subtle" />
                  <h2 className="text-xs font-semibold tracking-wide text-ink uppercase">{s.title}</h2>
                  <Meta className="ml-auto">
                    {s.total} line{s.total === 1 ? '' : 's'}
                    {s.exceptions > 0 && <span className="ml-1.5 font-medium text-brand">· {s.exceptions} need you</span>}
                  </Meta>
                </button>

                {!isCollapsed && (
                  <div className="rounded-b-md border border-t-0 border-line bg-surface">
                    {s.fields.map((f) => {
                      const selected = f.id === selectedId;
                      const trace = traceField(returnId, f.id);
                      const derivation = f.derivationId ? derivationsFor(returnId).find((d) => d.id === f.derivationId) : null;
                      const resolution = work.resolutions[f.id];
                      const original = f.state === 'overridden' && resolution?.kind === 'corrected'
                        ? resolution.from
                        : derivation?.supersededValue ?? null;
                      return (
                        <div key={f.id} className={cx(
                          'flex items-center gap-3 border-b border-line px-3 py-1 last:border-0',
                          selected && 'bg-brand-soft/50',
                        )}>
                          <span className="ident tnum w-9 shrink-0 text-xs text-ink-subtle">{f.line}</span>
                          <span className="min-w-0 flex-1 truncate text-xs text-ink" title={f.label}>{f.label}</span>
                          {f.needsRecompute && <Button variant="ghost" icon="refresh" onClick={() => recomputeLine(returnId, f.id)}>Recompute</Button>}
                          {resolution && <Button variant="ghost" icon="undo" onClick={() => undo(returnId, f.id)}>Undo</Button>}
                          <span className="w-44 shrink-0">
                            <Value
                              state={f.state} value={f.value} provenance={f.provenance}
                              confidence={f.insightId ? getInsight(returnId, f.insightId)?.confidence : undefined}
                              // Whoever actually verified it — not whoever is
                              // looking at it. Reading the session user here made
                              // every checked figure claim the current viewer's
                              // initials, which is a false audit trail on the one
                              // screen whose whole job is to be the audit trail.
                              verifiedBy={f.state === 'ai-verified' ? verifierOf(f.id) : undefined}
                              overriddenBy={f.state === 'overridden' ? user.initials : undefined}
                              overriddenFrom={f.state === 'overridden' ? original : undefined}
                              lockedReason={f.lockedReason}
                              conflictCount={f.state === 'conflict' ? trace?.steps.length : undefined}
                              needsRecompute={f.needsRecompute}
                              stale={!!derivation?.staleSince}
                              selected={selected}
                              onSelect={() => selectField(f)}
                              onCommit={(n) => correct(returnId, f.id, n)}
                            />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          <Meta className="block pb-6">Double-click any editable value to correct it in place. Nothing is persisted beyond this tab.</Meta>
        </div>
      </div>

      <aside className="hidden w-[520px] shrink-0 flex-col border-l border-line bg-raised xl:flex">
        {!selectedId ? (
          <Empty icon="list" title="Select a line to trace it"
            hint="Every number opens its full chain: the source document, the exact box, and any transformation applied along the way." />
        ) : (
          <>
            {doc && (
              <div className="shrink-0 border-b border-line bg-sunken px-3 py-2.5">
                <div className="mb-1.5 flex items-center gap-2">
                  <Meta className="font-semibold tracking-wide uppercase">Source</Meta>
                  <span className="truncate text-xs text-ink">{doc.title}</span>
                  <Button variant="ghost" iconRight="external" className="ml-auto"
                    onClick={() => push({ type: 'document', id: doc.id })}>Full document</Button>
                </div>
                <div className="max-h-[360px] overflow-y-auto rounded-sm">
                  <DocumentRender doc={doc} page={page} highlightRegionId={regionId}
                    onRegionClick={(r) => set({ region: r.id }, { replace: true })}
                    className="max-w-[400px]" />
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1">
              <TracePanel
                returnId={returnId} fieldId={selectedId}
                onJumpToSource={(d, p, r) => set({ doc: d, page: String(p), region: r })}
                onOpenRef={(r: Ref) => push(r)}
                onCorrect={() => {
                  const f = fields.find((x) => x.id === selectedId);
                  if (f) correct(returnId, f.id, f.value ?? 0);
                }}
                onVerify={() => accept(returnId, selectedId)}
              />
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
