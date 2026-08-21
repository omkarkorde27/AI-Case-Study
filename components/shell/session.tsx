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

const STORAGE_KEY = 'meridian.session.v1';
const DEFAULT_USER = 'u_priya';

export type Workspace = 'firm' | 'personal';

type SessionState = {
  userId: string;
  workspace: Workspace;
  /** A firm user previewing exactly what the client sees — challenge 02. */
  viewAsClient: boolean;
  /** Objects touched this session. A working set, not a history log. */
  workingSet: string[];
  pinned: string[];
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
  workingSet: [],
  pinned: [],
  replayFirstRun: false,
};

type SessionContextValue = SessionState & {
  user: User;
  /** The effective viewer: "view as client" swaps in the client contact. */
  effectiveSide: 'firm' | 'client';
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

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const search = useSearchParams();

  // Hydrate from storage after mount so server and client first paint agree.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) setState((s) => ({ ...s, ...JSON.parse(raw) }));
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
    setState((s) => {
      // A client persona never wears the personal-return hat. The amber band is
      // a signal for firm staff who also have a return of their own; left over
      // from a previous persona it greets a brand-new client with "welcome back
      // to your personal return", which is two wrong things at once.
      const workspace = overrideUser.side === 'client' ? 'firm' : s.workspace;
      if (s.userId === overrideUser.id && s.workspace === workspace) return s;
      return { ...s, userId: overrideUser.id, workspace };
    });
  }, [overrideUser, hydrated]);

  const user = overrideUser ?? getUser(state.userId) ?? getUser(DEFAULT_USER)!;

  // The personal workspace belongs to people who actually have a return of
  // their own. Carried over from another persona it put a review manager behind
  // an amber "your personal return" band with a client's navigation — so it is
  // derived from the user rather than trusted from stored state.
  const workspace: Workspace = state.workspace === 'personal' && user.personalReturnId ? 'personal' : 'firm';
  const effectiveSide: 'firm' | 'client' =
    state.viewAsClient || user.side === 'client' || workspace === 'personal' ? 'client' : 'firm';

  const value = useMemo<SessionContextValue>(() => ({
    ...state,
    workspace,
    userId: user.id,
    user,
    effectiveSide,
    density: effectiveSide === 'client' ? 'comfortable' : 'dense',
    setUserId: (id) => setState((s) => ({
      ...s, userId: id, viewAsClient: false, workspace: 'firm',
    })),
    setWorkspace: (workspace) => setState((s) => ({ ...s, workspace })),
    setViewAsClient: (viewAsClient) => setState((s) => ({ ...s, viewAsClient })),
    touch: (r) => setState((s) => {
      const key = refKey(r);
      const next = [key, ...s.workingSet.filter((k) => k !== key)].slice(0, 12);
      return { ...s, workingSet: next };
    }),
    pin: (r) => setState((s) => ({ ...s, pinned: [...new Set([refKey(r), ...s.pinned])].slice(0, 8) })),
    unpin: (r) => setState((s) => ({ ...s, pinned: s.pinned.filter((k) => k !== refKey(r)) })),
    clearWorkingSet: () => setState((s) => ({ ...s, workingSet: [] })),
    setReplayFirstRun: (replayFirstRun) => setState((s) => ({ ...s, replayFirstRun })),
    resetSession: () => setState(initialState),
    allows: (action, target) => can(user, action, target).allowed,
    why: (action, target) => can(user, action, target).reason,
  }), [state, user, workspace, effectiveSide]);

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
