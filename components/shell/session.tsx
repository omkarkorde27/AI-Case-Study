'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Ref, User, refKey, parseRefKey } from '@/lib/types';
import { getUser } from '@/lib/graph';
import { can, Action } from '@/lib/capabilities/can';

/* ==================================================================
   Session — persona, workspace, working set.

   The persona switcher is a demo affordance standing in for auth. What is NOT
   a demo affordance is everything downstream of it: nav, capabilities, density
   and copy all derive from the current user, so switching persona exercises the
   real role architecture rather than swapping a stylesheet.
   ================================================================== */

const STORAGE_KEY = 'meridian.session.v3';
const DEFAULT_USER = 'u_priya';

export type Workspace = 'firm' | 'personal';

/**
 * A day's work, planned once — and then honest about what turns up.
 *
 * `list` never refills. Clearing something takes it off the list and leaves it
 * off, because a list that replaces what you finish as fast as you finish it is
 * a treadmill rather than a day: the headline could never move.
 *
 * `known` is everything that was already on your plate when the day was
 * planned, and it is what makes the difference between refilling and arriving.
 * A return that was NOT yours to act on this morning and IS now did not move up
 * a ranking — it landed. Marcus's day genuinely gets longer when Priya sends
 * him a return, and a dashboard that says "4 left today" while ranking a fifth
 * above all four is contradicting itself on the one screen whose whole job is
 * to say what to do next.
 */
export type TodayPlan = {
  list: string[];
  known: string[];
};

type SessionState = {
  userId: string;
  workspace: Workspace;
  /** A firm user previewing exactly what the client sees — challenge 02. */
  viewAsClient: boolean;
  /**
   * Objects touched this session, per persona. A working set, not a history log
   * — and one person's is not another's, so it is keyed by who was working.
   */
  workingSets: Record<string, string[]>;
  pinnedSets: Record<string, string[]>;
  /**
   * Today's plan, per persona and scope. See `TodayPlan`.
   */
  todayPlans: Record<string, TodayPlan>;
  /**
   * Challenge 03 — an override only. Whether a client is new is normally
   * derived from their return still sitting in Intake; this exists so the
   * first-run flow can be replayed on demand.
   */
  replayFirstRun: boolean;
};

const initialState: SessionState = {
  userId: DEFAULT_USER,
  workspace: 'firm',
  viewAsClient: false,
  workingSets: {},
  pinnedSets: {},
  todayPlans: {},
  replayFirstRun: false,
};

type SessionContextValue = Omit<SessionState, 'workingSets' | 'pinnedSets'> & {
  /** Today's plan for a given scope key, planned once and added to since. */
  todayPlan: (key: string) => TodayPlan | null;
  planToday: (key: string, plan: TodayPlan) => void;
  /** Something landed on your plate after the day was planned. */
  addToToday: (key: string, id: string) => void;
  user: User;
  /** This persona's working set. */
  workingSet: string[];
  pinned: string[];
  /** The effective viewer: "view as client" swaps in the client contact. */
  effectiveSide: 'firm' | 'client';
  /** Which product you are in — unaffected by the client-view preview. */
  navSide: 'firm' | 'client';
  density: 'dense' | 'comfortable';
  setUserId: (id: string) => void;
  setWorkspace: (w: Workspace) => void;
  setViewAsClient: (v: boolean) => void;
  touch: (r: Ref) => void;
  pin: (r: Ref) => void;
  unpin: (r: Ref) => void;
  clearWorkingSet: () => void;
  setReplayFirstRun: (v: boolean) => void;
  resetSession: () => void;
  allows: (action: Action, target?: Ref) => boolean;
  why: (action: Action, target?: Ref) => string;
};

/** Fresh entries first, stored history behind them, per key. */
function mergeLists(
  stored: Record<string, string[]> = {},
  fresh: Record<string, string[]> = {},
): Record<string, string[]> {
  const out: Record<string, string[]> = { ...stored };
  for (const [key, list] of Object.entries(fresh)) {
    out[key] = [...new Set([...list, ...(stored[key] ?? [])])].slice(0, 12);
  }
  return out;
}

/**
 * Where "view as client" means something.
 *
 * Inside a return there is exactly one client, so "this is what Carla sees" is a
 * claim you can check. `/messages` spans the whole book, and hiding internal
 * threads there leaves a list of shared conversations across forty different
 * clients — a view no client has, because no client has an inbox containing
 * other people's returns. It *did* something, which is not the same as meaning
 * something, and that was the mistake: the test is whether there is a single
 * client whose eyes these are, not whether the toggle changes pixels.
 */
export const canPreviewAsClient = (pathname: string) => pathname.startsWith('/firm/returns/');

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  // Hydrate from storage after mount so server and client first paint agree.
  //
  // Storage merges UNDER anything already written this tick, never over it. A
  // plain spread meant a deep link to a return recorded itself in the working
  // set on mount and then had that write erased by the hydration read a
  // millisecond later — the same race as the work store's, in a third place, and
  // invisible on client-side navigation because the provider only mounts once
  // per full page load.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const stored = JSON.parse(raw) as Partial<SessionState>;
          setState((s) => ({
            ...s,
            ...stored,
            workingSets: mergeLists(stored.workingSets, s.workingSets),
            pinnedSets: mergeLists(stored.pinnedSets, s.pinnedSets),
            todayPlans: { ...stored.todayPlans, ...s.todayPlans },
          }));
        }
      } catch { /* storage unavailable — defaults are fine */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Gated on `hydrated` — without it the save fires on mount with the default
  // state, the deferred read then loads that default back, and anything applied
  // in between is lost. The same race bit the work store; fixing it there and
  // not here is why a `?as=` persona reverted on the first click.
  useEffect(() => {
    if (!hydrated) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state, hydrated]);

  // `?as=u_carla` lets a deep link carry its own viewer, which is what makes
  // "here is exactly what the client sees" shareable rather than describable.
  //
  // It has to stick, not just apply to the page it arrived on: landing as Carla
  // and then clicking anything used to silently revert to the stored persona,
  // which made every client deep link a one-screen trip. Syncing an external
  // system (the URL) into state is what effects are for.
  const asParam = search.get('as');
  const overrideUser = asParam ? getUser(asParam) : null;
  useEffect(() => {
    if (!hydrated || !overrideUser) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((s) => (s.userId === overrideUser.id ? s : { ...s, userId: overrideUser.id, viewAsClient: false }));
  }, [overrideUser, hydrated]);

  const user = overrideUser ?? getUser(state.userId) ?? getUser(DEFAULT_USER)!;

  /**
   * Which hat you are wearing is a fact about where you are, not a setting.
   *
   * Stored, it had to be kept in step with the route by an effect on one side
   * and a click handler on the other, and they fought: pressing "Firm
   * workspace" set the flag, the client layout's effect set it straight back,
   * and the amber band only cleared on the second press. It also survived a
   * persona switch, so arriving as Priya landed on her personal return instead
   * of her queue.
   *
   * Derived from the path, all of that stops being possible. You are wearing
   * the taxpayer hat when you are on a client screen and you are firm staff
   * with a return of your own. Nothing to set, nothing to keep in step.
   */
  const onClientRoute = pathname.startsWith('/client');
  const workspace: Workspace =
    user.side === 'firm' && user.personalReturnId && onClientRoute ? 'personal' : 'firm';
  /**
   * Two different questions, which used to share one answer.
   *
   *  effectiveSide — whose eyes is this CONTENT rendered for? "View as client"
   *                  belongs here: it hides internal notes and firm-only
   *                  controls.
   *  navSide       — whose product am I IN? That is a fact about the persona
   *                  and the route, and a preview toggle must not change it.
   *
   * Conflating them meant pressing "View as client" on the firm's messages
   * screen swapped the sidebar for a client's, so the next press of "Messages"
   * navigated a preparer into her own personal return — and did the same to a
   * reviewer who has no personal return at all, stranding him on "no return for
   * this persona" with no way back but re-picking himself in the menu.
   */
  const navSide: 'firm' | 'client' =
    user.side === 'client' || workspace === 'personal' ? 'client' : 'firm';
  const viewAsClient = state.viewAsClient && canPreviewAsClient(pathname);
  const effectiveSide: 'firm' | 'client' =
    viewAsClient || navSide === 'client' ? 'client' : 'firm';

  const workingSets = state.workingSets;
  const pinnedSets = state.pinnedSets;
  const workingSet = useMemo(() => workingSets[user.id] ?? [], [workingSets, user.id]);
  const pinned = useMemo(() => pinnedSets[user.id] ?? [], [pinnedSets, user.id]);

  const value = useMemo<SessionContextValue>(() => ({
    ...state,
    viewAsClient,
    workspace,
    workingSet,
    pinned,
    userId: user.id,
    user,
    effectiveSide,
    navSide,
    density: navSide === 'client' ? 'comfortable' : 'dense',
    setUserId: (id) => setState((s) => ({ ...s, userId: id, viewAsClient: false })),
    // Switching hats is navigation now. The band and the nav follow the route.
    setWorkspace: (next) => router.push(next === 'personal' ? '/client' : '/firm'),
    setViewAsClient: (viewAsClient) => setState((s) => ({ ...s, viewAsClient })),
    touch: (r) => setState((s) => {
      const key = refKey(r);
      const mine = s.workingSets[user.id] ?? [];
      return {
        ...s,
        workingSets: { ...s.workingSets, [user.id]: [key, ...mine.filter((k) => k !== key)].slice(0, 12) },
      };
    }),
    pin: (r) => setState((s) => ({
      ...s,
      pinnedSets: {
        ...s.pinnedSets,
        [user.id]: [...new Set([refKey(r), ...(s.pinnedSets[user.id] ?? [])])].slice(0, 8),
      },
    })),
    unpin: (r) => setState((s) => ({
      ...s,
      pinnedSets: {
        ...s.pinnedSets,
        [user.id]: (s.pinnedSets[user.id] ?? []).filter((k) => k !== refKey(r)),
      },
    })),
    clearWorkingSet: () => setState((s) => ({ ...s, workingSets: { ...s.workingSets, [user.id]: [] } })),
    todayPlan: (key) => state.todayPlans[key] ?? null,
    planToday: (key, plan) => setState((s) =>
      (s.todayPlans[key] ? s : { ...s, todayPlans: { ...s.todayPlans, [key]: plan } })),
    addToToday: (key, id) => setState((s) => {
      const plan = s.todayPlans[key];
      if (!plan || plan.list.includes(id)) return s;
      // `known` is deliberately left alone: it is the record of what the day
      // looked like when it was planned, and that does not change afterwards.
      // Being on the list is what stops a second add — and it is the gap
      // between the two that lets the page say "this one arrived".
      return {
        ...s,
        todayPlans: { ...s.todayPlans, [key]: { ...plan, list: [...plan.list, id] } },
      };
    }),
    setReplayFirstRun: (replayFirstRun) => setState((s) => ({ ...s, replayFirstRun })),
    resetSession: () => setState(initialState),
    allows: (action, target) => can(user, action, target).allowed,
    why: (action, target) => can(user, action, target).reason,
  }), [state, user, workspace, viewAsClient, workingSet, pinned, effectiveSide, navSide, router]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}

export const workingSetRefs = (keys: string[]): Ref[] => keys.map(parseRefKey);

/* ==================================================================
   URL state — challenge 04.

   Every piece of consequential UI state lives in the query string: selected
   field, open document, highlighted region, expanded panel, and the overlay
   stack. Refresh restores exactly, a pasted link restores exactly, and the
   back button unwinds one overlay rather than the whole workspace.
   ================================================================== */

export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  const set = useCallback((patch: Record<string, string | null>, opts: { replace?: boolean } = {}) => {
    const next = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (opts.replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }, [router, pathname, search]);

  const get = useCallback((key: string) => search.get(key), [search]);

  /** The overlay stack, serialised as `type:id,type:id` with the innermost last. */
  const stack = useMemo<Ref[]>(() => {
    const raw = search.get('stack');
    if (!raw) return [];
    return raw.split(',').filter(Boolean).map(parseRefKey);
  }, [search]);

  const push = useCallback((r: Ref) => {
    const raw = search.get('stack');
    const parts = raw ? raw.split(',').filter(Boolean) : [];
    const key = refKey(r);
    if (parts[parts.length - 1] === key) return;
    set({ stack: [...parts.filter((p) => p !== key), key].join(',') });
  }, [search, set]);

  const pop = useCallback(() => {
    const raw = search.get('stack');
    const parts = raw ? raw.split(',').filter(Boolean) : [];
    parts.pop();
    set({ stack: parts.join(',') || null });
  }, [search, set]);

  const popTo = useCallback((index: number) => {
    const raw = search.get('stack');
    const parts = raw ? raw.split(',').filter(Boolean) : [];
    set({ stack: parts.slice(0, index + 1).join(',') || null });
  }, [search, set]);

  const clearStack = useCallback(() => set({ stack: null }), [set]);

  return { get, set, stack, push, pop, popTo, clearStack, pathname, search };
}
