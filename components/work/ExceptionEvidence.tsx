'use client';

import { Ref } from '@/lib/types';
import { getDocument, questionsFor } from '@/lib/graph';
import { Exception } from '@/lib/work/model';
import { Button, Chip, cx, Meta } from '@/components/ds/primitives';
import { DocumentRender } from '@/components/docs/DocumentRender';

/* ==================================================================
   Evidence — the same pane for every exception, without exception.

   A preparer cannot accept a figure they have not seen the basis for, so
   "here is the source" cannot be something that appears for some lines and
   not others. But not every figure comes from a document: the child tax
   credit rests on the client's own answer, and inventing a document for it
   would be worse than showing the answer.

   So the pane is a pattern rather than a document viewer. It always answers
   "what am I looking at" — with a form, a questionnaire response, or the
   lines a figure was computed from.
   ================================================================== */

export function ExceptionEvidence({
  exception, returnId, onOpenRef, amendedDocumentId, sourceIdx = 0, onSourceChange,
}: {
  exception: Exception;
  returnId: string;
  onOpenRef: (r: Ref) => void;
  /** After a re-run, the evidence should be the document that replaced the old one. */
  amendedDocumentId?: string;
  sourceIdx?: number;
  onSourceChange?: (i: number) => void;
}) {
  const { trace } = exception;
  const sources = trace?.steps.filter((s) => s.input.kind === 'extraction' && s.region) ?? [];
  const idx = sourceIdx;
  const setIdx = (i: number) => onSourceChange?.(i);

  const amended = amendedDocumentId ? getDocument(amendedDocumentId) : null;

  /* -------------------------------------------------- amended document */
  if (amended) {
    return (
      <Frame
        label="Evidence · amended"
        title={amended.title}
        onOpen={() => onOpenRef({ type: 'document', id: amended.id })}
        badge={<Chip tone="ok" icon="check">Re-extracted</Chip>}
      >
        <DocumentRender doc={amended} page={1} />
      </Frame>
    );
  }

  /* -------------------------------------------------- source documents */
  if (sources.length > 0) {
    const active = sources[Math.min(idx, sources.length - 1)];
    const doc = active.document!;
    return (
      <Frame
        label="Evidence"
        title={doc.title}
        onOpen={() => onOpenRef({ type: 'document', id: doc.id })}
        badge={sources.length > 1 ? (
          <span className="flex items-center gap-0.5">
            {sources.map((s, i) => (
              <button
                key={i} onClick={() => setIdx(i)}
                className={cx('rounded-xs border px-1.5 py-px text-2xs transition-colors',
                  i === Math.min(idx, sources.length - 1)
                    ? 'border-brand bg-brand text-white' : 'border-line text-ink-muted hover:bg-sunken')}
              >
                {i + 1}
              </button>
            ))}
          </span>
        ) : undefined}
      >
        <DocumentRender
          doc={doc}
          page={active.input.kind === 'extraction' ? active.input.page : 1}
          highlightRegionId={active.region?.id}
        />
      </Frame>
    );
  }

  /* -------------------------------------------------- questionnaire */
  const qRef = trace?.derivation?.evidence;
  if (qRef?.kind === 'questionnaire') {
    const q = questionsFor(returnId).find((x) => x.id === qRef.questionId);
    if (q) {
      return (
        <Frame
          label="Evidence"
          title="Client questionnaire"
          onOpen={() => onOpenRef({ type: 'question', id: q.id })}
          badge={<Chip tone="warn" icon="user">No document</Chip>}
        >
          <div className="mx-auto w-full max-w-[420px] rounded-sm border border-line-strong bg-white p-5 shadow-sm">
            <p className="text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">
              2025 client questionnaire
            </p>
            <p className="mt-3 text-[13px] leading-snug font-medium text-neutral-900">{q.prompt}</p>
            {q.helpText && <p className="mt-1 text-[11px] text-neutral-500">{q.helpText}</p>}
            <div className="mt-4 rounded-sm border-2 border-brand bg-brand-soft px-3 py-2.5">
              <p className="text-[10px] tracking-wide text-brand-ink uppercase">Client answered</p>
              <p className="mt-0.5 text-[13px] font-semibold text-neutral-900">
                {q.answer ?? 'Not yet answered'}
              </p>
            </div>
            <p className="mt-4 border-t border-neutral-200 pt-2 text-[10px] text-neutral-500">
              This figure rests on the client’s attestation. No supporting document was requested,
              which is normal for this credit.
            </p>
          </div>
        </Frame>
      );
    }
  }

  /* -------------------------------------------------- computed */
  const fieldInputs = trace?.derivation?.inputs ?? [];
  return (
    <Frame label="Evidence" title="Computed from this return">
      <div className="mx-auto w-full max-w-[420px] rounded-sm border border-line-strong bg-white p-5 shadow-sm">
        <p className="text-[10px] font-semibold tracking-wide text-neutral-500 uppercase">
          Calculation
        </p>
        {trace?.derivation?.formula && (
          <p className="mt-2 rounded-sm bg-neutral-100 px-2 py-1.5 font-mono text-[11px] text-neutral-700">
            {trace.derivation.formula}
          </p>
        )}
        <ul className="mt-3 space-y-1.5">
          {fieldInputs.map((i, n) => (
            <li key={n} className="flex items-baseline justify-between gap-3 border-b border-neutral-100 pb-1 text-[12px]">
              <span className="text-neutral-600">{i.label}</span>
              <span className="tnum shrink-0 font-medium text-neutral-900">
                {i.value.toLocaleString('en-US')}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[10px] text-neutral-500">
          No external document backs this line — it follows arithmetically from figures
          already on the return.
        </p>
      </div>
    </Frame>
  );
}

function Frame({
  label, title, badge, onOpen, children,
}: {
  label: string; title: string; badge?: React.ReactNode;
  onOpen?: () => void; children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <Meta className="font-semibold tracking-wide uppercase">{label}</Meta>
        <span className="min-w-0 flex-1 truncate text-2xs text-ink">{title}</span>
        {badge}
        {onOpen && <Button variant="ghost" iconRight="external" onClick={onOpen}>Open</Button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </>
  );
}
