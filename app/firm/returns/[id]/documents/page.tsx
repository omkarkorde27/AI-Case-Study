'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { DocumentKind, SourceDocument } from '@/lib/types';
import { getDocument, getUser } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { formatDay } from '@/lib/format';
import { Button, Chip, Count, Empty, Meta, Tag, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { VirtualList } from '@/components/ds/VirtualList';
import { ROW_H, ROW_H_TWO_LINE } from '@/lib/density';
import { useUrlState } from '@/components/shell/session';

/* ==================================================================
   Challenge 09 — complexity made navigable.

   The flagship return carries 412 documents. The challenge is explicit that the
   job is not to reduce that complexity but to make it navigable, so nothing is
   hidden: the full set is always there, virtualised, and every route into it —
   search, facets, exceptions-only — is a filter over the same list rather than
   a different screen.

   "Exceptions only" is the mechanism a professional actually lives in: it
   collapses 412 rows to the dozen that still need a person.
   ================================================================== */

const KINDS: DocumentKind[] = ['W-2', '1099-INT', '1099-DIV', '1099-NEC', '1099-B', '1098', 'K-1', 'receipt', 'statement', 'letter'];

export default function DocumentsPage() {
  const { id: returnId } = useParams<{ id: string }>();
  const { push, get, set } = useUrlState();
  // Work-aware: threads created from the exception queue have to show up here,
  // and a document that has been re-extracted against should say so.
  const { threads: workThreads, documents, work } = useWork();
  const docs = documents(returnId);
  const threads = workThreads(returnId);
  const rerunDocIds = new Set(
    Object.values(work.reruns).map((r) => r.documentId).filter(Boolean) as string[],
  );

  const q = get('q') ?? '';
  const kind = get('kind') ?? 'all';
  const band = get('band') ?? 'all';
  const exceptions = get('exceptions') === '1';
  const density = get('view') ?? 'detail';

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return docs.filter((d) => {
      if (exceptions && !(d.needsReview || d.confidence === 'needs-review' || d.supersededByDocumentId)) return false;
      if (kind !== 'all' && d.kind !== kind) return false;
      if (band !== 'all' && d.confidence !== band) return false;
      if (needle && !d.title.toLowerCase().includes(needle) && !d.issuer.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [docs, q, kind, band, exceptions]);

  const exceptionCount = docs.filter((d) => d.needsReview || d.confidence === 'needs-review' || d.supersededByDocumentId).length;
  const byKind = useMemo(() => {
    const m = new Map<string, number>();
    docs.forEach((d) => m.set(d.kind, (m.get(d.kind) ?? 0) + 1));
    return m;
  }, [docs]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-line bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-7 w-72 items-center gap-1.5 rounded-sm border border-line bg-raised px-2">
            <Icon name="search" size={14} className="text-ink-subtle" />
            <input
              value={q}
              onChange={(e) => set({ q: e.target.value || null }, { replace: true })}
              placeholder={`Search ${docs.length} documents…`}
              className="flex-1 bg-transparent text-xs outline-none placeholder:text-ink-subtle"
            />
            {q && <button onClick={() => set({ q: null }, { replace: true })}><Icon name="x" size={14} className="text-ink-subtle" /></button>}
          </span>

          <select
            value={kind} onChange={(e) => set({ kind: e.target.value === 'all' ? null : e.target.value }, { replace: true })}
            className="h-7 rounded-sm border border-line bg-raised px-1.5 text-xs text-ink-muted"
          >
            <option value="all">All types ({docs.length})</option>
            {KINDS.filter((k) => byKind.get(k)).map((k) => (
              <option key={k} value={k}>{k} ({byKind.get(k)})</option>
            ))}
          </select>

          <select
            value={band} onChange={(e) => set({ band: e.target.value === 'all' ? null : e.target.value }, { replace: true })}
            className="h-7 rounded-sm border border-line bg-raised px-1.5 text-xs text-ink-muted"
          >
            <option value="all">Any confidence</option>
            <option value="high">High confidence</option>
            <option value="medium">Medium</option>
            <option value="needs-review">Needs review</option>
          </select>

          {/* The professional's real default. */}
          <Button
            variant={exceptions ? 'primary' : 'secondary'}
            icon="alert"
            onClick={() => set({ exceptions: exceptions ? null : '1' }, { replace: true })}
          >
            Exceptions only ({exceptionCount})
          </Button>

          <div className="ml-auto flex rounded-sm border border-line p-px">
            {(['summary', 'detail'] as const).map((v) => (
              <button
                key={v}
                onClick={() => set({ view: v === 'detail' ? null : v }, { replace: true })}
                className={cx('rounded-xs px-2 py-1 text-xs font-medium capitalize',
                  density === v ? 'bg-brand text-white' : 'text-ink-muted hover:bg-sunken')}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <Meta className="mt-1.5 block">
          Showing {filtered.length} of {docs.length}
          {(q || kind !== 'all' || band !== 'all' || exceptions) && ' — filters are in the URL, so this view is shareable'}
        </Meta>
      </header>

      <VirtualList
        items={filtered}
        rowHeight={density === 'summary' ? ROW_H.dense : ROW_H_TWO_LINE}
        className="min-h-0 flex-1"
        empty={<Empty icon="search" title="Nothing matches those filters" hint="Clear a facet to widen the search." />}
        renderRow={(doc) => (
          <DocRow
            doc={doc}
            summary={density === 'summary'}
            threadCount={threads.filter((t) => t.anchor.type === 'document' && t.anchor.id === doc.id).length}
            reExtracted={rerunDocIds.has(doc.id)}
            onOpen={() => push({ type: 'document', id: doc.id })}
          />
        )}
      />
    </div>
  );
}

function DocRow({
  doc, summary, threadCount, reExtracted, onOpen,
}: { doc: SourceDocument; summary: boolean; threadCount: number; reExtracted?: boolean; onOpen: () => void }) {
  const flagged = doc.needsReview || doc.confidence === 'needs-review';
  const supersedes = doc.supersededByDocumentId ? getDocument(doc.supersededByDocumentId) : null;
  return (
    <div
      onClick={onOpen}
      className={cx(
        'row cursor-pointer gap-3 border-b border-line hover:bg-sunken',
        summary ? '' : 'min-h-[52px]',
      )}
    >
      <Icon name="doc" size={14} className={cx('shrink-0', flagged ? 'text-danger' : 'text-ink-subtle')} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs text-ink">{doc.title}</span>
        {!summary && (
          <Meta className="block truncate">
            {doc.kind} · {doc.pageCount} page{doc.pageCount > 1 ? 's' : ''} · uploaded {formatDay(doc.uploadedAt)} by {getUser(doc.uploadedById)?.name}
          </Meta>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {reExtracted && <Chip tone="ok" icon="refresh">Re-extracted</Chip>}
        {supersedes && (
          <Chip tone="danger" title={`Replaced by ${supersedes.title}`}>Superseded</Chip>
        )}
        {flagged && <Chip tone="danger" icon="alert">Needs review</Chip>}
        {threadCount > 0 && <Count value={threadCount} icon="message" />}
        {!summary && (
          <Tag dot tone={doc.confidence === 'high' ? 'ok' : doc.confidence === 'medium' ? 'warn' : 'danger'}>
            {doc.confidence === 'needs-review' ? 'Low' : doc.confidence} confidence
          </Tag>
        )}
      </span>
      <Icon name="chevronRight" size={14} className="shrink-0 text-ink-subtle" />
    </div>
  );
}
