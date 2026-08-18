'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Ref, ReturnField, ValueState } from '@/lib/types';
import {
  dependentsOf, derivationsFor, fieldsFor, getDocument, getInsight, traceField,
} from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { formatMoney } from '@/lib/format';
import { Button, Chip, cx, Empty, Meta, Panel } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Value, STATE_META } from '@/components/ds/Value';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { TracePanel } from '@/components/trace/TracePanel';
import { useSession, useUrlState } from '@/components/shell/session';

/* ==================================================================
   Challenges 01, 08 and 10 meet on this screen.

   Side-by-side is the whole point: the return on the left, the document that
   produced the selected number on the right, and the derivation between them.
   Clicking a source jumps the viewer to the exact box — not the page, the box.
   ================================================================== */

type Override = { value: number | null; state: ValueState; by: string };

export default function ReviewPage() {
  const { id: returnId } = useParams<{ id: string }>();
  const { get, set, push } = useUrlState();
  const { user } = useSession();

  const baseFields = fieldsFor(returnId);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [recompute, setRecompute] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [exceptionsOnly, setExceptionsOnly] = useState(false);

  const selectedId = get('field');
  // A link carrying only `?field=` should still land side-by-side, so the first
  // source is derived when the URL does not name one. Every deep link into a
  // traced value therefore arrives fully formed.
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

  /** Applied overrides layered over the seeded fields — no persistence. */
  const fields = useMemo(
    () => baseFields.map((f) => {
      const o = overrides[f.id];
      return {
        ...f,
        ...(o ? { value: o.value, state: o.state } : {}),
        needsRecompute: recompute.has(f.id),
      };
    }),
    [baseFields, overrides, recompute],
  );

  const isException = (f: ReturnField) =>
    f.state === 'conflict' || f.state === 'ai-unverified' || f.state === 'needs-approval' || f.needsRecompute;

  const bySection = useMemo(() => {
    return SECTIONS.map((s) => {
      const all = fields.filter((f) => f.sectionKey === s.key);
      const exceptions = all.filter(isException);
      return { ...s, fields: exceptionsOnly ? exceptions : all, total: all.length, exceptions: exceptions.length };
    }).filter((s) => s.fields.length > 0 || !exceptionsOnly);
  }, [fields, exceptionsOnly]);

  const totalExceptions = fields.filter(isException).length;

  function selectField(f: ReturnField) {
    const trace = traceField(returnId, f.id);
    const firstSource = trace?.steps.find((s) => s.input.kind === 'extraction' && s.region);
    // Selecting a line also positions the source viewer — side-by-side should
    // not require a second click.
    set({
      field: f.id,
      ...(firstSource && firstSource.input.kind === 'extraction'
        ? { doc: firstSource.input.documentId, page: String(firstSource.input.page), region: firstSource.input.regionId }
        : {}),
    }, { replace: true });

    // Below the breakpoint where the side-by-side rail fits, the trace opens in
    // the overlay stack instead. The information is never simply unreachable.
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      push({ type: 'field', id: f.id });
    }
  }

  function jumpToSource(documentId: string, p: number, region: string) {
    set({ doc: documentId, page: String(p), region });
  }

  /** Challenge 10 — correction happens in place. No modal, no mode change. */
  function correct(fieldId: string, next: number) {
    setOverrides((o) => ({ ...o, [fieldId]: { value: next, state: 'overridden', by: user.initials } }));
    setRecompute((r) => {
      const nextSet = new Set(r);
      dependentsOf(returnId, fieldId).forEach((d) => nextSet.add(d.id));
      return nextSet;
    });
  }

  function verify(fieldId: string) {
    const f = fields.find((x) => x.id === fieldId);
    if (!f) return;
    setOverrides((o) => ({ ...o, [fieldId]: { value: f.value, state: 'ai-verified', by: user.initials } }));
  }

  function undo(fieldId: string) {
    setOverrides((o) => {
      const next = { ...o };
      delete next[fieldId];
      return next;
    });
    setRecompute((r) => {
      const nextSet = new Set(r);
      dependentsOf(returnId, fieldId).forEach((d) => nextSet.delete(d.id));
      return nextSet;
    });
  }

  function doRecompute(fieldId: string) {
    setRecompute((r) => { const n = new Set(r); n.delete(fieldId); return n; });
  }

  return (
    <div className="flex h-full min-h-0">
      {/* ---------------------------------------------- outline rail */}
      <aside className="hidden w-48 shrink-0 flex-col border-r border-line bg-raised lg:flex">
        <div className="border-b border-line px-2.5 py-2">
          <Meta className="font-semibold tracking-wide uppercase">Form 1040</Meta>
        </div>
        <nav className="flex-1 overflow-y-auto p-1.5">
          {bySection.map((s) => (
            <a
              key={s.key}
              href={`#section-${s.key}`}
              className="flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-xs text-ink-muted hover:bg-sunken hover:text-ink"
            >
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              {s.exceptions > 0 && (
                <span className="tnum rounded-xs bg-danger-soft px-1 text-[10px] font-medium text-danger">{s.exceptions}</span>
              )}
            </a>
          ))}
        </nav>
        <div className="border-t border-line px-2.5 py-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-2xs">
            <input
              type="checkbox" checked={exceptionsOnly}
              onChange={(e) => setExceptionsOnly(e.target.checked)}
              className="size-3 accent-[var(--color-brand)]"
            />
            <span className={exceptionsOnly ? 'font-medium text-ink' : 'text-ink-muted'}>
              Exceptions only ({totalExceptions})
            </span>
          </label>
          <Meta className="mt-1 block leading-tight">
            Collapses the return to the lines that still need a person.
          </Meta>
        </div>
      </aside>

      {/* ---------------------------------------------- the return */}
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-4">
          {bySection.map((s) => {
            const isCollapsed = collapsed.has(s.key);
            return (
              <section key={s.key} id={`section-${s.key}`} className="mb-3">
                <button
                  onClick={() => setCollapsed((c) => {
                    const n = new Set(c);
                    n.has(s.key) ? n.delete(s.key) : n.add(s.key);
                    return n;
                  })}
                  className="flex w-full items-center gap-2 rounded-t-md border border-line bg-raised px-3 py-2 text-left hover:bg-sunken"
                >
                  <Icon name={isCollapsed ? 'chevronRight' : 'chevronDown'} size={13} className="text-ink-subtle" />
                  <h2 className="text-xs font-semibold tracking-wide text-ink uppercase">{s.title}</h2>
                  {/* Collapsing must not lose signal — the summary line carries it. */}
                  <Meta className="ml-auto">
                    {s.total} line{s.total === 1 ? '' : 's'}
                    {s.exceptions > 0 && <span className="ml-1.5 font-medium text-danger">· {s.exceptions} need review</span>}
                  </Meta>
                </button>

                {!isCollapsed && (
                  <div className="rounded-b-md border border-t-0 border-line bg-surface">
                    {s.fields.map((f) => {
                      const selected = f.id === selectedId;
                      const trace = traceField(returnId, f.id);
                      const conflictCount = f.state === 'conflict' ? trace?.steps.length : undefined;
                      const derivation = f.derivationId ? derivationsFor(returnId).find((d) => d.id === f.derivationId) : null;
                      const override = overrides[f.id];
                      return (
                        <div
                          key={f.id}
                          className={cx(
                            'flex items-center gap-3 border-b border-line px-3 py-1 last:border-0',
                            selected && 'bg-brand-soft/50',
                          )}
                        >
                          <span className="tnum w-9 shrink-0 text-2xs text-ink-subtle">{f.line}</span>
                          <span className="min-w-0 flex-1 truncate text-xs text-ink" title={f.label}>{f.label}</span>
                          {f.needsRecompute && (
                            <Button variant="ghost" icon="refresh" onClick={() => doRecompute(f.id)}>Recompute</Button>
                          )}
                          {override && (
                            <Button variant="ghost" icon="undo" onClick={() => undo(f.id)}>Undo</Button>
                          )}
                          <span className="w-44 shrink-0">
                            <Value
                              state={f.state}
                              value={f.value}
                              provenance={f.provenance}
                              confidence={f.insightId ? getInsight(returnId, f.insightId)?.confidence : undefined}
                              verifiedBy={f.state === 'ai-verified' ? (override?.by ?? 'PR') : undefined}
                              overriddenBy={f.state === 'overridden' ? (override?.by ?? 'PR') : undefined}
                              overriddenFrom={f.state === 'overridden' ? (override ? baseFields.find((b) => b.id === f.id)?.value ?? null : derivation?.supersededValue ?? null) : undefined}
                              lockedReason={f.lockedReason}
                              conflictCount={conflictCount}
                              needsRecompute={f.needsRecompute}
                              stale={!!derivation?.staleSince}
                              selected={selected}
                              onSelect={() => selectField(f)}
                              onCommit={(n) => correct(f.id, n)}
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
          <Meta className="block pb-6">
            Double-click any editable value to correct it in place. Nothing is persisted —
            reloading restores the seeded return.
          </Meta>
        </div>
      </div>

      {/* ---------------------------------------------- side-by-side */}
      <aside className="hidden w-[520px] shrink-0 flex-col border-l border-line bg-raised xl:flex">
        {!selectedId ? (
          <Empty
            icon="list"
            title="Select a line to trace it"
            hint="Every number opens its full chain: the source document, the exact box, and any transformation applied along the way."
          />
        ) : (
          <>
            {doc && (
              <div className="shrink-0 border-b border-line bg-sunken px-3 py-2.5">
                <div className="mb-1.5 flex items-center gap-2">
                  <Meta className="font-semibold tracking-wide uppercase">Source</Meta>
                  <span className="truncate text-2xs text-ink">{doc.title}</span>
                  <Button
                    variant="ghost" iconRight="external" className="ml-auto"
                    onClick={() => push({ type: 'document', id: doc.id })}
                  >
                    Full document
                  </Button>
                </div>
                <div className="max-h-[320px] overflow-y-auto rounded-sm">
                  <DocumentRender
                    doc={doc} page={page} highlightRegionId={regionId}
                    onRegionClick={(r) => set({ region: r.id }, { replace: true })}
                    className="max-w-[400px]"
                  />
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1">
              <TracePanel
                returnId={returnId}
                fieldId={selectedId}
                onJumpToSource={jumpToSource}
                onOpenRef={(r: Ref) => push(r)}
                onCorrect={() => {
                  const f = fields.find((x) => x.id === selectedId);
                  if (f) correct(f.id, (f.value ?? 0));
                }}
                onVerify={() => verify(selectedId)}
              />
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
