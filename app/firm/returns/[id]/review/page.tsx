'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Ref, ReturnField } from '@/lib/types';
import { derivationsFor, getDocument, getInsight, getUser, traceField } from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { useWork } from '@/lib/work/store';
import { Button, Count, Empty, Meta, Panel, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { SplitPane } from '@/components/ds/SplitPane';
import { StateCode, STATE_META, Value } from '@/components/ds/Value';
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
 *
 * A table, at the density a professional actually wants: 32px rows, hairline
 * dividers, four columns that line up down the page. The centred 768px
 * column it replaced was the shape of an article, and reading forty-seven
 * form lines is not reading an article.
 *
 * The contrast is the point. Rows are as tight as legibility allows; the
 * section headings above them get a whole line of air. Uniform medium
 * spacing is what makes a dense tool read as a bland one.
 * ------------------------------------------------------------------ */

type FilterKey = 'all' | 'open' | 'ai' | 'changed';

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

  // In the URL, so a filtered reading of a return is a link you can send.
  const filter = (get('f') as FilterKey | null) ?? 'all';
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

  const openKey = summary.open.map((e) => e.field.id).join(',');

  /* Four readings of the same forty-seven lines. Every count is computed from
     the work store, so a filter never promises rows it cannot show. */
  const counts = useMemo(() => {
    const openIds = new Set(openKey ? openKey.split(',') : []);
    return {
      all: fields.length,
      open: fields.filter((f) => openIds.has(f.id)).length,
      ai: fields.filter((f) => f.state === 'ai-unverified').length,
      changed: fields.filter((f) => work.resolutions[f.id] || work.reviews[f.id]).length,
    };
  }, [fields, openKey, work.resolutions, work.reviews]);

  const bySection = useMemo(() => {
    const openIds = new Set(openKey ? openKey.split(',') : []);
    const keep = (f: ReturnField) =>
      filter === 'all' ? true
      : filter === 'open' ? openIds.has(f.id)
      : filter === 'ai' ? f.state === 'ai-unverified'
      : !!(work.resolutions[f.id] || work.reviews[f.id]);
    return SECTIONS.map((s) => {
      const all = fields.filter((f) => f.sectionKey === s.key);
      return {
        ...s,
        fields: all.filter(keep),
        total: all.length,
        exceptions: all.filter((f) => openIds.has(f.id)).length,
      };
    }).filter((s) => s.fields.length > 0);
  }, [fields, filter, openKey, work.resolutions, work.reviews]);

  const shown = bySection.reduce((n, s) => n + s.fields.length, 0);

  function selectField(f: ReturnField) {
    const trace = traceField(returnId, f.id);
    const first = trace?.steps.find((s) => s.input.kind === 'extraction' && s.region);
    set({
      field: f.id,
      ...(first && first.input.kind === 'extraction'
        ? { doc: first.input.documentId, page: String(first.input.page), region: first.input.regionId }
        : {}),
    }, { replace: true });
    // No room for the trace rail below xl, so it opens over the top instead.
    if (typeof window !== 'undefined' && window.innerWidth < 1280) push({ type: 'field', id: f.id });
  }

  const FILTERS: { key: FilterKey; label: string; n: number; tone: string }[] = [
    { key: 'all', label: 'All lines', n: counts.all, tone: 'text-ink' },
    { key: 'open', label: 'Needs a person', n: counts.open, tone: 'text-danger' },
    { key: 'ai', label: 'Unverified AI', n: counts.ai, tone: 'text-ai' },
    { key: 'changed', label: 'Touched', n: counts.changed, tone: 'text-ok' },
  ];

  return (
    <SplitPane
      storageKey="trace"
      initial={520}
      min={400}
      max={880}
      right={
        !selectedId ? (
          <div className="grid h-full place-items-center">
            <Empty icon="list" title="Select a line to trace it"
              hint="Every number opens its full chain: the source document, the exact box, and any transformation applied along the way." />
          </div>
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
        )
      }
    >
      <div className="h-full min-h-0 overflow-y-auto">
        <div className="px-5 py-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <h2 className="text-lg font-semibold tracking-tight text-ink">Return lines</h2>
            <Meta className="ident tnum">{shown} of {counts.all} shown</Meta>

            {/* Faceted, and in the URL. "Needs a person" is the view a preparer
                actually lives in; the other three exist so that choosing it is
                visibly a choice rather than the only thing on offer. */}
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              {FILTERS.map((f) => {
                const on = filter === f.key;
                return (
                  <button
                    key={f.key}
                    onClick={() => set({ f: f.key === 'all' ? null : f.key }, { replace: true })}
                    className={cx(
                      'inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-xs font-medium transition-colors',
                      on ? 'bg-brand-soft text-brand-ink ring-1 ring-brand-line'
                         : 'text-ink-muted ring-1 ring-line hover:bg-sunken hover:text-ink',
                    )}
                  >
                    {f.label}
                    <span className={cx('tnum ident', on ? '' : f.n > 0 ? f.tone : 'text-ink-subtle')}>{f.n}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Panel className="mt-3 overflow-hidden">
            <table className="w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-14" />
                <col />
                <col className="w-44" />
                <col className="w-24" />
              </colgroup>
              <thead>
                <tr className="border-b border-line bg-raised">
                  {['Line', 'Description', 'Amount', 'State'].map((h, i) => (
                    <th
                      key={h}
                      scope="col"
                      className={cx(
                        'px-3 py-1.5 text-2xs font-semibold tracking-widest text-ink-subtle uppercase',
                        i === 2 ? 'text-right' : 'text-left',
                      )}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>

              {bySection.map((s) => {
                const isCollapsed = collapsed.has(s.key);
                return (
                  <tbody key={s.key} id={`section-${s.key}`}>
                    {/* The air. A section heading gets a full line of space
                        above it precisely because the rows below are tight —
                        the jump between the two is what makes the density
                        read as a decision instead of an accident. */}
                    <tr>
                      <td colSpan={4} className="p-0">
                        <button
                          onClick={() => setCollapsed((c) => {
                            const n = new Set(c);
                            if (n.has(s.key)) n.delete(s.key); else n.add(s.key);
                            return n;
                          })}
                          className="flex w-full items-center gap-2 px-3 pb-1.5 text-left"
                          style={{ paddingTop: 'var(--section-air)' }}
                        >
                          <Icon name={isCollapsed ? 'chevronRight' : 'chevronDown'} size={14} className="text-ink-subtle" />
                          <h3 className="text-sm font-semibold tracking-tight text-ink">{s.title}</h3>
                          <Meta className="tnum">
                            {s.fields.length === s.total ? s.total : `${s.fields.length} of ${s.total}`} lines
                          </Meta>
                          {s.exceptions > 0 && (
                            <Count value={s.exceptions} tone="danger" label="need a person" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {!isCollapsed && s.fields.map((f) => {
                      const selected = f.id === selectedId;
                      const trace = traceField(returnId, f.id);
                      const derivation = f.derivationId ? derivationsFor(returnId).find((d) => d.id === f.derivationId) : null;
                      const resolution = work.resolutions[f.id];
                      const original = f.state === 'overridden' && resolution?.kind === 'corrected'
                        ? resolution.from
                        : derivation?.supersededValue ?? null;
                      return (
                        <tr
                          key={f.id}
                          onClick={() => selectField(f)}
                          style={{ height: 'var(--row-h)' }}
                          className={cx(
                            'cursor-pointer border-b border-line/70 border-l-2 transition-colors',
                            // The state rule, moved from the value to the row.
                            // Always 2px and always present, so nothing shifts
                            // as a line changes state — only now it is a stripe
                            // you can read down the table.
                            STATE_META[f.state].rule,
                            selected ? 'bg-brand-soft' : 'hover:bg-sunken',
                          )}
                        >
                          <td className="ident tnum px-3 text-xs text-ink-subtle">{f.line}</td>
                          <td className="truncate px-3 text-sm text-ink" title={f.label}>
                            {f.label}
                            {f.needsRecompute && (
                              <Button variant="ghost" icon="refresh" className="ml-2 h-6"
                                onClick={(e) => { e.stopPropagation(); recomputeLine(returnId, f.id); }}>
                                Recompute
                              </Button>
                            )}
                            {resolution && (
                              <Button variant="ghost" icon="undo" className="ml-2 h-6"
                                onClick={(e) => { e.stopPropagation(); undo(returnId, f.id); }}>
                                Undo
                              </Button>
                            )}
                          </td>
                          <td className="px-3 font-mono">
                            <Value
                              bare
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
                          </td>
                          <td className="px-3">
                            <StateCode
                              state={f.state}
                              verifiedBy={f.state === 'ai-verified' ? verifierOf(f.id) : undefined}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          </Panel>

          {shown === 0 && (
            <Empty icon="check" title="No lines match this filter"
              hint="Every line on this return falls outside the reading you have chosen." />
          )}

          <Meta className="mt-3 block pb-6">
            Double-click any editable value to correct it in place. Nothing is persisted beyond this tab.
          </Meta>
        </div>
      </div>
    </SplitPane>
  );
}
