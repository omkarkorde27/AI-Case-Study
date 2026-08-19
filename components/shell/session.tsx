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
  /** Challenge 03 — resettable so the first-run flow can be replayed. */
  onboarded: boolean;
};

const initialState: SessionState = {
  userId: DEFAULT_USER,
  workspace: 'firm',
  viewAsClient: false,
  workingSet: [],
  pinned: [],
  onboarded: false,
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
  setOnboarded: (v: boolean) => void;
  resetSession: () => void;
  allows: (action: Action, target?: Ref) => boolean;
  why: (action: Action, target?: Ref) => string;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(initialState);
  const search = useSearchParams();

  // Hydrate from storage after mount so server and client first paint agree.
  // Deferred a tick so it is a follow-up update rather than a synchronous
  // cascade out of the first effect pass.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) setState((s) => ({ ...s, ...JSON.parse(raw) }));
      } catch { /* storage unavailable — defaults are fine */ }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);

  // `?as=u_carla` lets a deep link carry its own viewer, which is what makes
  // "here is exactly what the client sees" shareable rather than describable.
  // Derived rather than synced into state: the URL is already the source of
  // truth, and copying it into state only creates a second one to keep aligned.
  const asParam = search.get('as');
  const overrideUser = asParam ? getUser(asParam) : null;
  const user = overrideUser ?? getUser(state.userId) ?? getUser(DEFAULT_USER)!;
  const effectiveSide: 'firm' | 'client' =
    state.viewAsClient || user.side === 'client' || state.workspace === 'personal' ? 'client' : 'firm';

  const value = useMemo<SessionContextValue>(() => ({
    ...state,
    userId: user.id,
    user,
    effectiveSide,
    density: effectiveSide === 'client' ? 'comfortable' : 'dense',
    setUserId: (id) => setState((s) => ({
      ...s, userId: id, viewAsClient: false,
      workspace: getUser(id)?.side === 'firm' ? 'firm' : 'firm',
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
    setOnboarded: (onboarded) => setState((s) => ({ ...s, onboarded })),
    resetSession: () => setState(initialState),
    allows: (action, target) => can(user, action, target).allowed,
    why: (action, target) => can(user, action, target).reason,
  }), [state, user, effectiveSide]);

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
