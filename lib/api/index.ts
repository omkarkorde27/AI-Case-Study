/**
 * SIMULATED API SURFACE.
 *
 * This is the seam where a real backend would attach. Everything below reads
 * from the in-memory seeded graph and resolves on a timer, so the screens that
 * use it are written against async data with loading states — which is what
 * they would face against a real service — without any of it existing.
 *
 * Nothing here persists. Reloading the page restores the seeded world.
 */

import { RankedReturn, allReturns, rankQueue, returnsForUser } from '@/lib/graph';

export const SIMULATED_LATENCY_MS = { fast: 120, normal: 280, slow: 700 };

function delay<T>(value: T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const api = {
  /**
   * The dashboard queue. Ranking runs over the whole book, then buckets.
   *
   * `mine` is capacity-aware: a preparer's returns, a reviewer's returns, or
   * both for someone who is both.
   */
  async queue(opts: { userId?: string; scope: 'mine' | 'firm' }): Promise<RankedReturn[]> {
    const returns = opts.scope === 'firm' || !opts.userId
      ? allReturns()
      : returnsForUser(opts.userId);
    return delay(rankQueue(returns), SIMULATED_LATENCY_MS.fast);
  },
};
