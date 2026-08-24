import { SVGProps } from 'react';

/**
 * A hand-rolled 16px stroke icon set.
 *
 * Deliberately not an icon library: the affordance system leans on a handful of
 * glyphs carrying real meaning (sum, lock, sparkle, check), and those need to be
 * visually consistent with each other far more than they need to be numerous.
 */

const PATHS = {
  sum: 'M12.5 3.5h-9l5 4.5-5 4.5h9',
  pencil: 'M11.5 2.5l2 2-7.5 7.5-2.5.5.5-2.5zM10 4l2 2',
  sparkle: 'M8 2l1.4 3.6L13 7l-3.6 1.4L8 12l-1.4-3.6L3 7l3.6-1.4zM12.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4L10.5 13l1.4-.6z',
  check: 'M3 8.5l3.2 3.2L13 5',
  lock: 'M4.5 7V5.2a3.5 3.5 0 017 0V7M3.5 7h9v6.5h-9z',
  alert: 'M8 2.5L14.5 13.5h-13zM8 6.5v3.2M8 11.6v.1',
  conflict: 'M5.5 3v10M10.5 3v10M2.5 5.5h3M2.5 10.5h3M10.5 5.5h3M10.5 10.5h3',
  arrowRight: 'M3 8h10M9 4l4 4-4 4',
  arrowLeft: 'M13 8H3M7 4L3 8l4 4',
  chevronRight: 'M6 3.5L10.5 8 6 12.5',
  chevronDown: 'M3.5 6L8 10.5 12.5 6',
  search: 'M7.25 12a4.75 4.75 0 100-9.5 4.75 4.75 0 000 9.5zM10.8 10.8L14 14',
  link: 'M6.5 9.5l3-3M7 4.5l1-1a2.8 2.8 0 014 4l-1 1M9 11.5l-1 1a2.8 2.8 0 01-4-4l1-1',
  doc: 'M4 2h5l3 3v9H4zM9 2v3h3',
  message: 'M2.5 3.5h11v7.5h-6L4 13.5V11H2.5z',
  task: 'M3 8.5l2 2 4-4.5M11.5 4.5h2M11.5 8.5h2M11.5 12.5h2',
  user: 'M8 8.2a2.6 2.6 0 100-5.2 2.6 2.6 0 000 5.2zM3 13.5c.6-2.4 2.5-3.6 5-3.6s4.4 1.2 5 3.6',
  filter: 'M2.5 3.5h11l-4.2 5v4.2l-2.6 1.3V8.5z',
  x: 'M4 4l8 8M12 4l-8 8',
  external: 'M9 3.5h3.5V7M12.5 3.5L7.5 8.5M11.5 9.5v3h-9v-9h3',
  info: 'M8 7.2v4.3M8 4.6v.1M8 14A6 6 0 108 2a6 6 0 000 12z',
  undo: 'M3 6.5h6.5a3.25 3.25 0 010 6.5H6M3 6.5L5.5 4M3 6.5L5.5 9',
  clock: 'M8 4.2V8l2.4 1.5M8 14A6 6 0 108 2a6 6 0 000 12z',
  dot: 'M8 10.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  pin: 'M6 2h4l-.6 3.6 2.1 2.1H4.5l2.1-2.1zM8 7.7V14',
  grid: 'M2.5 2.5h5v5h-5zM8.5 2.5h5v5h-5zM2.5 8.5h5v5h-5zM8.5 8.5h5v5h-5z',
  list: 'M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.1M2.5 8h.1M2.5 12h.1',
  plus: 'M8 3v10M3 8h10',
  minus: 'M3 8h10',
  eye: 'M8 3.5c3.2 0 5.6 2.3 6.5 4.5-.9 2.2-3.3 4.5-6.5 4.5S2.4 10.2 1.5 8C2.4 5.8 4.8 3.5 8 3.5zM8 10a2 2 0 100-4 2 2 0 000 4z',
  swap: 'M4 5.5h8L9.5 3M12 10.5H4L6.5 13',
  flag: 'M4 14V2.5h8l-1.6 2.8L12 8H4',
  refresh: 'M13 8a5 5 0 11-1.6-3.7M13 2.5V5.5h-3',
} as const;

export type IconName = keyof typeof PATHS;

/* The set is drawn on a 16px grid, so rendering it below ~14 puts strokes on
   sub-pixel boundaries and the whole UI reads slightly muddy — the two-part
   sparkle path worst of all. Every call site is floored at 14.

   Stroke thins as the icon grows: 1.5 is right at UI sizes, but the same
   weight at 20px+ looks chunky next to the type. */
export function Icon({
  name, size = 16, className, ...rest
}: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 16 16" fill="none"
      stroke="currentColor" strokeWidth={size >= 20 ? 1.35 : 1.5}
      strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" className={className} {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
