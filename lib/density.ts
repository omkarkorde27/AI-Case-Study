/**
 * Row heights in pixels, per density.
 *
 * These MUST match `--row-h` in globals.css. A virtual list positions its rows
 * by arithmetic — `index * rowHeight` — so if the CSS floor is taller than the
 * number the list was given, every row overflows its slot and the list quietly
 * overlaps itself. Declaring the numbers once is what stops the two drifting.
 */
export const ROW_H = {
  dense: 36,        /* 9 × 4px  — firm surfaces */
  comfortable: 44,  /* 11 × 4px — client surfaces, the touch-target floor */
} as const;

/** A two-line row: a title plus its metadata line. */
export const ROW_H_TWO_LINE = 52;
