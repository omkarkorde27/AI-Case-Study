'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { cx } from './primitives';

/**
 * A small anchored popover. Hand-rolled rather than pulled from a library:
 * the app needs exactly one behaviour here, and a dependency would cost more
 * in bundle and API surface than it saves.
 */
export function Popover({
  trigger, children, align = 'right', width = 300,
}: { trigger: (open: boolean) => ReactNode; children: ReactNode; align?: 'left' | 'right'; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}>
        {trigger(open)}
      </button>
      {open && (
        <div
          style={{ width }}
          className={cx(
            'absolute top-full z-40 mt-1 rounded-md border border-line-strong bg-surface p-2.5 shadow-xl',
            align === 'right' ? 'right-0' : 'left-0',
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      )}
    </div>
  );
}
