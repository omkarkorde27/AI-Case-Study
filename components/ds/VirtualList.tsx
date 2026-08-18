'use client';

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';

/**
 * A minimal fixed-height virtual list.
 *
 * Challenge 09 asks for scale to be handled, not asserted. Hundreds of rows in
 * the DOM is what makes a filter feel slow and a scrollbar feel wrong, so the
 * lists that carry real volume render a window plus an overscan margin.
 * ~45 lines, no dependency.
 */
export function VirtualList<T>({
  items, rowHeight, renderRow, overscan = 8, className, empty,
}: {
  items: T[];
  rowHeight: number;
  renderRow: (item: T, index: number) => ReactNode;
  overscan?: number;
  className?: string;
  empty?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(600);

  const measure = useCallback(() => {
    if (ref.current) setHeight(ref.current.clientHeight);
  }, []);

  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [measure]);

  const total = items.length * rowHeight;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(items.length, Math.ceil((scrollTop + height) / rowHeight) + overscan);
  const slice = items.slice(start, end);

  if (items.length === 0 && empty) {
    return <div className={className}>{empty}</div>;
  }

  return (
    <div
      ref={ref}
      onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)}
      className={className}
      style={{ overflowY: 'auto' }}
    >
      <div style={{ height: total, position: 'relative' }}>
        <div style={{ transform: `translateY(${start * rowHeight}px)` }}>
          {slice.map((item, i) => (
            <div key={start + i} style={{ height: rowHeight }}>
              {renderRow(item, start + i)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
