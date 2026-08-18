import { daysBetween } from '@/lib/seed/rng';

/** One place for money, so a figure never renders two ways on two screens. */
export function formatMoney(n: number | null, opts: { sign?: boolean; dash?: string } = {}): string {
  if (n === null || n === undefined) return opts.dash ?? '—';
  const s = Math.abs(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  return `${n < 0 ? '−$' : opts.sign ? '+$' : '$'}${s}`;
}

// Rendered in UTC: deadlines are stored at midnight UTC, and letting the
// viewer's timezone shift them turns 15 April into 14 April west of Greenwich.
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
export function relativeDays(iso: string): string {
  const d = daysBetween(iso);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}
export function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}
