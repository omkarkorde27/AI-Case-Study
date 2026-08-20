/**
 * Deterministic PRNG. Same seed => same world, every build, every machine.
 *
 * This matters more than it looks: the video walkthrough references specific
 * returns by name, and a non-deterministic generator would invalidate the script
 * on every reload. It also means SSR and client render agree, so React never
 * hydration-errors on generated content.
 */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable string hash — lets us derive detail lazily from an id alone. */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export class Rng {
  private next: () => number;
  constructor(seed: number | string) {
    this.next = mulberry32(typeof seed === 'string' ? hashString(seed) : seed);
  }
  float(min = 0, max = 1) {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number) {
    return Math.floor(this.float(min, max + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.int(0, arr.length - 1)];
  }
  /** Weighted pick. Weights need not sum to 1. */
  weighted<T>(entries: readonly (readonly [T, number])[]): T {
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = this.float(0, total);
    for (const [v, w] of entries) {
      r -= w;
      if (r <= 0) return v;
    }
    return entries[entries.length - 1][0];
  }
  bool(p = 0.5) {
    return this.next() < p;
  }
  sample<T>(arr: readonly T[], n: number): T[] {
    const copy = [...arr];
    const out: T[] = [];
    for (let i = 0; i < n && copy.length; i++) {
      out.push(copy.splice(this.int(0, copy.length - 1), 1)[0]);
    }
    return out;
  }
  /** Money, rounded to cents-free dollars — tax forms are whole dollars. */
  money(min: number, max: number) {
    return Math.round(this.float(min, max));
  }
}

/**
 * Fixed "today" so relative dates never drift out from under the walkthrough.
 *
 * Early April, deliberately: individual returns are eight days from the 15 April
 * deadline, and pass-through entities have either filed or extended to September.
 * That is what makes a 1040 the thing a preparer actually works on today.
 */
export const TODAY = new Date('2026-04-07T09:00:00Z');

export function daysFromToday(days: number): string {
  const d = new Date(TODAY);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export function daysBetween(a: string | Date, b: string | Date = TODAY): number {
  const da = typeof a === 'string' ? new Date(a) : a;
  const db = typeof b === 'string' ? new Date(b) : b;
  return Math.round((da.getTime() - db.getTime()) / 86400000);
}
