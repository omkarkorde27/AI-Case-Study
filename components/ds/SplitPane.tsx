'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cx } from './primitives';

/**
 * Widths, remembered for the session.
 *
 * In memory rather than in localStorage on purpose. The server has no
 * localStorage, so a width read during the first render would differ between
 * the HTML and the hydration — and this map is empty on the first client
 * render for exactly the same reason it is empty on the server, so the two
 * agree. Everything else in this prototype resets on reload; so does this.
 */
const WIDTHS = new Map<string, number>();

/* ==================================================================
   The split.

   The best screens in this product are inherently two-up: a value and the
   document it came from, a decision and the evidence for it. A centred
   column with a fixed rail bolted to the side is the shape of a website;
   two panes with a grip between them is the shape of a tool, and it says
   — before anyone reads a word — that both halves are the work.

   The handle is not decoration. A reviewer comparing two figures widens the
   document; a preparer scanning thirty lines widens the list. The width is
   theirs, so it is remembered per surface rather than reset on every
   navigation.

   Below the breakpoint there is no room for two panes and the right one is
   not rendered at all — every surface that uses this keeps a route to the
   same content through the overlay stack, so nothing becomes unreachable.
   ================================================================== */

export function SplitPane({
  children, right, storageKey, initial = 520, min = 380, max = 860, from = 'xl', className,
}: {
  children: React.ReactNode;
  right: React.ReactNode;
  /** Remembered per surface — the review split and the evidence split are different jobs. */
  storageKey: string;
  initial?: number;
  min?: number;
  max?: number;
  /** Narrowest viewport that still has room for two panes. Literal classes: Tailwind reads source, not values. */
  from?: 'lg' | 'xl';
  className?: string;
}) {
  const showHandle = from === 'lg' ? 'lg:block' : 'xl:block';
  const showPane = from === 'lg' ? 'lg:flex' : 'xl:flex';
  const [width, setWidth] = useState(() => WIDTHS.get(storageKey) ?? initial);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef({ x: 0, w: 0 });

  const commit = useCallback((w: number) => {
    const clamped = Math.min(max, Math.max(min, w));
    setWidth(clamped);
    WIDTHS.set(storageKey, clamped);
  }, [storageKey, min, max]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      // The handle is on the LEFT of the right pane, so dragging left widens it.
      setWidth(Math.min(max, Math.max(min, startRef.current.w - (e.clientX - startRef.current.x))));
    };
    const onUp = () => { setDragging(false); commit(width); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [dragging, min, max, width, commit]);

  return (
    <div className={cx('flex h-full min-h-0', className)}>
      <div className="min-w-0 flex-1">{children}</div>

      {/* Separator. A real one: focusable, arrow-driven, and double-click
          restores the default so a width dragged into uselessness is one
          gesture from being fixed. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the source panel"
        aria-valuenow={width}
        aria-valuemin={min}
        aria-valuemax={max}
        tabIndex={0}
        onPointerDown={(e) => {
          startRef.current = { x: e.clientX, w: width };
          setDragging(true);
        }}
        onDoubleClick={() => commit(initial)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); commit(width + 24); }
          if (e.key === 'ArrowRight') { e.preventDefault(); commit(width - 24); }
        }}
        className={cx(
          'group relative hidden w-1.5 shrink-0 cursor-col-resize touch-none bg-line/60 transition-colors',
          showHandle,
          dragging ? 'bg-brand' : 'hover:bg-brand-line',
        )}
      >
        {/* The grip. Visible at rest, because a handle nobody can see is a
            handle nobody uses. */}
        <span
          aria-hidden="true"
          className={cx(
            'pointer-events-none absolute top-1/2 left-1/2 h-8 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors',
            dragging ? 'bg-white' : 'bg-line-strong group-hover:bg-brand',
          )}
        />
      </div>

      <aside
        style={{ width }}
        className={cx('hidden shrink-0 flex-col overflow-hidden bg-raised', showPane)}
      >
        {right}
      </aside>
    </div>
  );
}
