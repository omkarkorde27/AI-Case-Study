'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { allReturns, documentsFor, getClient, returnForClientUser, threadsFor, tasksFor } from '@/lib/graph';
import { allows } from '@/lib/capabilities/can';
import type { User } from '@/lib/types';
import { Icon, IconName } from '@/components/ds/Icon';
import { cx } from '@/components/ds/primitives';
import { useSession } from './session';

/**
 * Challenge 09 — the fastest path from anywhere to anything.
 *
 * Searches across every object type in one index and groups results by type, so
 * the answer to "where was that document" never requires knowing which screen
 * it lives on.
 */

type Hit = { icon: IconName; title: string; subtitle: string; href: string; group: string };

/**
 * What a person can search is what they can reach.
 *
 * The firm index is the book. A client's is their own return, their own
 * documents and their own conversations — searching used to hand Owen a route
 * into `/firm/returns`, which is a capability hole dressed as a convenience.
 */
function buildClientIndex(userId: string): Hit[] {
  const rtn = returnForClientUser(userId);
  if (!rtn) return [];
  const hits: Hit[] = [
    { icon: 'list', group: 'Your return', title: `Your ${rtn.taxYear} return`, subtitle: 'The headline figures', href: '/client/return' },
    { icon: 'doc', group: 'Your return', title: 'Your documents', subtitle: 'What we hold, and what we still need', href: '/client/documents' },
    { icon: 'task', group: 'Your return', title: 'Your questions', subtitle: 'The questionnaire', href: '/client/questions' },
  ];
  for (const d of documentsFor(rtn.id).slice(0, 60)) {
    hits.push({ icon: 'doc', group: 'Documents', title: d.title, subtitle: d.kind, href: '/client/documents' });
  }
  for (const t of threadsFor(rtn.id).filter((x) => x.visibility === 'shared')) {
    hits.push({ icon: 'message', group: 'Messages', title: t.subject, subtitle: 'With your preparer', href: '/client/messages' });
  }
  return hits;
}

/**
 * The firm index, scoped to the viewer.
 *
 * "What a person can search is what they can reach" was already the rule for
 * clients; it was not being applied to staff. A preparer's palette listed all
 * 320 returns while her book holds eighty and the door refuses the rest —
 * three hundred results that are all the same answer, and the answer is no.
 *
 * Built per user rather than once, which is why the cache below is keyed.
 */
function buildIndex(user: User): Hit[] {
  const hits: Hit[] = [];
  const reachable = allReturns().filter((r) => allows(user, 'view-return', { type: 'return', id: r.id }));
  for (const r of reachable) {
    const client = getClient(r.clientId);
    hits.push({
      icon: 'list', group: 'Returns',
      title: client?.name ?? r.id,
      subtitle: `Form ${r.formType} · TY${r.taxYear} · ${r.documentCount} documents`,
      // The overview, not the review screen. Searching for a client is asking
      // "where is this return", and the answer is the brief — not the middle of
      // somebody's exception queue.
      href: `/firm/returns/${r.id}`,
    });
  }
  // Documents from the deep returns only — indexing all 2,600 up front would cost
  // more than it buys, and every return's own document list is fully searchable.
  for (const r of reachable.slice(0, 40)) {
    for (const d of documentsFor(r.id).slice(0, 30)) {
      hits.push({
        icon: 'doc', group: 'Documents', title: d.title,
        subtitle: `${getClient(r.clientId)?.name ?? ''} · ${d.kind}`,
        href: `/firm/returns/${r.id}/documents?stack=document:${d.id}`,
      });
    }
    for (const t of threadsFor(r.id)) {
      hits.push({
        icon: 'message', group: 'Conversations', title: t.subject,
        subtitle: `${getClient(r.clientId)?.name ?? ''} · ${t.visibility === 'internal' ? 'Internal' : 'Shared'}`,
        href: `/firm/returns/${r.id}/review?stack=thread:${t.id}`,
      });
    }
    for (const t of tasksFor(r.id).filter((x) => x.status === 'open')) {
      hits.push({
        icon: 'task', group: 'Tasks', title: t.title,
        subtitle: `${getClient(r.clientId)?.name ?? ''} · owned by ${t.ownerSide}`,
        href: `/firm/returns/${r.id}/status`,
      });
    }
  }
  return hits;
}

const INDEX = new Map<string, Hit[]>();
const index = (user: User) => {
  const cached = INDEX.get(user.id);
  if (cached) return cached;
  const built = buildIndex(user);
  INDEX.set(user.id, built);
  return built;
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cursor, setCursor] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { workingSet, user, effectiveSide } = useSession();

  // Opening resets the query and cursor at the point of opening rather than in
  // an effect watching `open` — one update instead of a render, then a cascade.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => {
          if (v) return false;
          setQ('');
          setCursor(0);
          return true;
        });
      }
      if (e.key === 'Escape') setOpen(false);
    }
    // The bar's ⌘K button used to forge a KeyboardEvent to reach this handler.
    // It worked, which is the problem with it: a synthetic keystroke is a
    // fragile way to say "open the palette" when a named event says it.
    function onRequest() { setQ(''); setCursor(0); setOpen(true); }
    window.addEventListener('keydown', onKey);
    window.addEventListener('meridian:palette', onRequest);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('meridian:palette', onRequest);
    };
  }, []);

  const scoped = useMemo(
    () => (effectiveSide === 'client' ? buildClientIndex(user.id) : index(user)),
    [effectiveSide, user],
  );

  const results = useMemo(() => {
    if (!q.trim()) return scoped.slice(0, 8);
    const needle = q.toLowerCase();
    return scoped
      .filter((h) => h.title.toLowerCase().includes(needle) || h.subtitle.toLowerCase().includes(needle))
      .slice(0, 40);
  }, [q, scoped]);

  const grouped = useMemo(() => {
    const m = new Map<string, Hit[]>();
    results.forEach((h) => m.set(h.group, [...(m.get(h.group) ?? []), h]));
    return [...m.entries()];
  }, [results]);

  const flat = grouped.flatMap(([, hs]) => hs);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-inverse/25 pt-[12vh]" onClick={() => setOpen(false)}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-line-strong bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label="Search everything"
      >
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Icon name="search" size={15} className="text-ink-subtle" />
          <input
            ref={(el) => { inputRef.current = el; el?.focus(); }}
            value={q}
            onChange={(e) => { setQ(e.target.value); setCursor(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(c + 1, flat.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
              if (e.key === 'Enter' && flat[cursor]) { setOpen(false); router.push(flat[cursor].href); }
            }}
            placeholder={effectiveSide === 'client'
              ? 'Jump to a document or a message…'
              : 'Jump to a return, document, line or thread…'}
            className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-subtle"
          />
          <kbd className="rounded-xs border border-line px-1 text-2xs text-ink-subtle">esc</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-1">
          {flat.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-ink-subtle">Nothing matches “{q}”.</p>
          )}
          {grouped.map(([group, hits]) => (
            <div key={group}>
              <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-ink-subtle uppercase">{group}</p>
              {hits.map((h) => {
                const i = flat.indexOf(h);
                return (
                  <button
                    key={h.href + h.title}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => { setOpen(false); router.push(h.href); }}
                    className={cx(
                      'flex w-full items-center gap-2.5 px-3 py-1.5 text-left',
                      i === cursor ? 'bg-brand-soft' : 'hover:bg-sunken',
                    )}
                  >
                    <Icon name={h.icon} size={14} className="shrink-0 text-ink-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-ink">{h.title}</span>
                      <span className="block truncate text-xs text-ink-subtle">{h.subtitle}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {workingSet.length > 0 && !q && (
          <p className="border-t border-line px-3 py-1.5 text-xs text-ink-subtle">
            {workingSet.length} object{workingSet.length > 1 ? 's' : ''} in your working set — see the rail on the left
          </p>
        )}
      </div>
    </div>
  );
}
