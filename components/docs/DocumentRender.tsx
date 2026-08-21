'use client';

import { useEffect, useRef } from 'react';
import { Region, SourceDocument } from '@/lib/types';
import { getDocumentPages } from '@/lib/seed/documents';
import { formatDate } from '@/lib/format';
import { cx } from '@/components/ds/primitives';

/**
 * Documents are RENDERED, never parsed.
 *
 * Each form is laid out in the DOM with its boxes positioned as percentages of
 * the page, so highlighting a source region is a CSS class rather than image
 * maths: pixel-exact at any zoom, zero asset weight, and it scales to the 412
 * documents on the flagship return for free.
 *
 * Nothing here reads a file. The values come from the seeded graph.
 */

const FORM_META: Record<string, { form: string; blurb: string; year: string }> = {
  'W-2': { form: 'Form W-2', blurb: 'Wage and Tax Statement', year: '2025' },
  '1099-INT': { form: 'Form 1099-INT', blurb: 'Interest Income', year: '2025' },
  '1099-DIV': { form: 'Form 1099-DIV', blurb: 'Dividends and Distributions', year: '2025' },
  '1099-NEC': { form: 'Form 1099-NEC', blurb: 'Nonemployee Compensation', year: '2025' },
  '1099-B': { form: 'Form 1099-B', blurb: 'Proceeds From Broker Transactions', year: '2025' },
  '1098': { form: 'Form 1098', blurb: 'Mortgage Interest Statement', year: '2025' },
  'K-1': { form: 'Schedule K-1', blurb: "Partner's Share of Income, Deductions, Credits", year: '2025' },
  receipt: { form: 'Receipt', blurb: 'Vendor receipt', year: '2025' },
  statement: { form: 'Statement', blurb: 'Account statement', year: '2025' },
  letter: { form: 'Correspondence', blurb: 'Letter', year: '2025' },
};

export function DocumentRender({
  doc, page = 1, highlightRegionId, onRegionClick, className, interactive = true,
}: {
  doc: SourceDocument;
  page?: number;
  highlightRegionId?: string | null;
  onRegionClick?: (r: Region) => void;
  className?: string;
  /** Regions render as plain marks when the whole document is itself a control. */
  interactive?: boolean;
}) {
  const pages = getDocumentPages(doc);
  const current = pages.find((p) => p.page === page) ?? pages[0];
  const meta = FORM_META[doc.kind] ?? FORM_META.statement;
  const highlightRef = useRef<HTMLButtonElement>(null);

  // Jumping to a field should land you on the box, not near it — but 'nearest'
  // rather than 'center', so a box already in view does not scroll the form's
  // own header out of the frame for no reason.
  useEffect(() => {
    if (highlightRegionId) {
      highlightRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth', inline: 'nearest' });
    }
  }, [highlightRegionId]);

  return (
    <div className={cx('mx-auto w-full max-w-[640px]', className)}>
      <div
        className="relative aspect-[8.5/11] w-full overflow-hidden rounded-sm border border-line-strong bg-white shadow-sm"
        role="img"
        aria-label={`${meta.form} from ${doc.issuer}, page ${current.page}`}
      >
        {/* Form header */}
        <div className="absolute inset-x-0 top-0 border-b-2 border-neutral-800 px-[4%] pt-[3%] pb-[2%]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-bold tracking-tight text-neutral-900">{meta.form}</p>
              <p className="text-[9px] text-neutral-600">{meta.blurb}</p>
            </div>
            <div className="text-right">
              <p className="text-[16px] font-bold text-neutral-900">{meta.year}</p>
              <p className="text-[8px] text-neutral-500">OMB No. 1545-0008</p>
            </div>
          </div>
          <p className="mt-[1.5%] text-[9px] text-neutral-700">
            <span className="text-neutral-500">Payer / employer: </span>
            <span className="font-medium">{doc.issuer}</span>
          </p>
        </div>

        {/* Boxes */}
        {current.regions.map((r) => {
          const isHit = r.id === highlightRegionId;
          const Box = interactive ? 'button' : 'span';
          return (
            <Box
              key={r.id}
              ref={isHit ? (highlightRef as never) : undefined}
              {...(interactive ? { type: 'button' as const, onClick: () => onRegionClick?.(r) } : {})}
              style={{ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` }}
              className={cx(
                'absolute flex flex-col justify-between rounded-[2px] border px-[6px] py-[3px] text-left transition-all',
                isHit
                  ? 'z-10 border-brand bg-brand-soft ring-2 ring-brand ring-offset-1'
                  : cx('border-neutral-300 bg-white', interactive && 'hover:border-brand-line hover:bg-brand-soft/40'),
              )}
              aria-current={isHit ? 'true' : undefined}
            >
              <span className="truncate text-[7.5px] leading-tight text-neutral-500">
                {r.box} — {r.label}
              </span>
              <span className="tnum truncate text-[11px] font-semibold text-neutral-900">
                {r.rawValue}
              </span>
            </Box>
          );
        })}

        {/* Footer */}
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between border-t border-neutral-300 px-[4%] py-[1.5%] text-[8px] text-neutral-500">
          <span>{doc.title}</span>
          <span>
            Page {current.page} of {doc.pageCount} · uploaded {formatDate(doc.uploadedAt)}
          </span>
        </div>

        {doc.supersededByDocumentId && (
          <span className="absolute top-[38%] left-1/2 -translate-x-1/2 -rotate-12 rounded border-2 border-danger px-4 py-1 text-[15px] font-bold tracking-widest text-danger opacity-40">
            SUPERSEDED
          </span>
        )}
      </div>
    </div>
  );
}
