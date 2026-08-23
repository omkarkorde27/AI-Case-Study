'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { getUser, resolveRef } from '@/lib/graph';
import { parseRefKey } from '@/lib/types';
import { Avatar, Button, Chip, cx, Meta } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { CommandPalette } from './CommandPalette';
import { CLIENT_NAV, FIRM_NAV, NavSpec, UTILITY_NAV } from './nav';
import { canPreviewAsClient, useSession } from './session';

/**
 * One shell. It is re-skinned by role and density — never forked.
 *
 * `density` is a CSS variable swap on a single attribute, so client surfaces
 * breathe and firm surfaces pack tight while running the exact same components.
 * That is the whole answer to "feels built for them without splintering into
 * six separate products".
 */

export function AppShell({
  children, nav, deferred,
}: {
  children: React.ReactNode;
  /** Override the nav (challenge 03 defers items during onboarding). */
  nav?: NavSpec[];
  deferred?: Record<string, string>;
}) {
  const session = useSession();
  const { workspace, viewAsClient, navSide, density } = session;
  const pathname = usePathname();
  const personal = workspace === 'personal';
  // Navigation follows the persona and the route, never the preview toggle.
  const items = nav ?? (navSide === 'firm' ? FIRM_NAV : CLIENT_NAV);

  return (
    <div data-density={density} className="flex h-screen flex-col overflow-hidden bg-canvas">
      {/* A coloured band is the ambient cue for which hat you are wearing.
          Challenge 05's named edge case — a preparer who also has a personal
          return — depends on this never being ambiguous. */}
      {(personal || viewAsClient) && (
        <div className={cx(
          'flex h-6 shrink-0 items-center justify-center gap-2 text-2xs font-medium',
          personal ? 'bg-warn text-white' : 'bg-ai text-white',
        )}>
          <Icon name={personal ? 'user' : 'eye'} size={12} />
          {personal
            ? 'Your personal return — you are acting as a taxpayer, not as firm staff'
            : 'Client view — internal notes and firm-only controls are hidden'}
          <button
            onClick={() => personal ? session.setWorkspace('firm') : session.setViewAsClient(false)}
            className="ml-1 rounded-xs bg-white/20 px-1.5 py-px hover:bg-white/30"
          >
            Exit
          </button>
        </div>
      )}

      <TopBar />

      <div className="flex min-h-0 flex-1">
        <nav className="flex w-52 shrink-0 flex-col border-r border-line bg-raised">
          <div className="flex-1 overflow-y-auto p-2">
            <ul className="space-y-px">
              {items.map((item) => {
                const reason = deferred?.[item.href];
                // Longest match wins. `startsWith` alone lit up both Home
                // (`/client`) and Your return (`/client/return`), because one is
                // a prefix of the other — two things selected at once, which
                // tells you nothing about where you are.
                const match = items
                  .filter((i) => pathname === i.href || pathname.startsWith(i.href + '/'))
                  .sort((a, b) => b.href.length - a.href.length)[0];
                const active = match?.href === item.href;
                if (reason) {
                  return (
                    <li key={item.href}>
                      <span
                        title={reason}
                        className="flex cursor-not-allowed items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-ink-subtle"
                      >
                        <Icon name={item.icon} size={14} />
                        <span className="flex-1">{item.label}</span>
                        <Icon name="lock" size={11} />
                      </span>
                      {/* The reason is shown, not merely implied by greying. */}
                      <span className="block px-2 pb-1 text-[10px] leading-tight text-ink-subtle">{reason}</span>
                    </li>
                  );
                }
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cx(
                        'flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs transition-colors',
                        active ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink-muted hover:bg-sunken hover:text-ink',
                      )}
                    >
                      <Icon name={item.icon} size={14} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <ContextRail />
          </div>

          <div className="shrink-0 border-t border-line p-2">
            <ul className="space-y-px">
              {UTILITY_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cx(
                      'flex items-center gap-2 rounded-sm px-2 py-1 text-2xs transition-colors',
                      pathname === item.href ? 'bg-sunken text-ink' : 'text-ink-subtle hover:bg-sunken hover:text-ink-muted',
                    )}
                  >
                    <Icon name={item.icon} size={12} />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <main className="min-w-0 flex-1 overflow-hidden">{children}</main>
      </div>

      <CommandPalette />
    </div>
  );
}

function TopBar() {
  const session = useSession();
  const { user, workspace, viewAsClient } = session;
  const router = useRouter();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  // One definition, shared with the session that enforces it — two copies of a
  // rule like this drift the moment either one is edited.
  const previewable = canPreviewAsClient(pathname);

  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <Link href="/" className="flex items-center gap-1.5 font-semibold text-ink">
        <span className="grid size-5 place-items-center rounded-xs bg-brand text-[11px] text-white">M</span>
        <span className="text-sm tracking-tight">Meridian</span>
      </Link>

      <span className="rounded-xs border border-line bg-sunken px-1.5 py-px text-2xs text-ink-subtle">
        Prototype · simulated data
      </span>

      <button
        onClick={() => {
          const ev = new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true });
          window.dispatchEvent(ev);
        }}
        className="ml-auto flex h-7 w-56 items-center gap-2 rounded-sm border border-line bg-raised px-2 text-2xs text-ink-subtle hover:border-line-strong"
      >
        <Icon name="search" size={13} />
        <span className="flex-1 text-left">Search everything</span>
        <kbd className="rounded-xs border border-line px-1 font-sans">⌘K</kbd>
      </button>

      {/* Only where there is a client to view as. On Today or the returns list
          there is no single client whose view this could be, and offering it
          there is what let a reviewer preview himself into a return he does not
          have. */}
      {user.side === 'firm' && previewable && (
        <Button
          variant={viewAsClient ? 'primary' : 'ghost'}
          icon="eye"
          onClick={() => session.setViewAsClient(!viewAsClient)}
          title="Render this screen exactly as the client sees it"
        >
          View as client
        </Button>
      )}

      {/* Challenge 05's named case: a firm employee with a personal return. */}
      {user.personalReturnId && (
        <Button
          variant={workspace === 'personal' ? 'primary' : 'ghost'}
          icon="swap"
          onClick={() => {
            const next = workspace === 'personal' ? 'firm' : 'personal';
            session.setWorkspace(next);
            router.push(next === 'personal' ? '/client' : '/firm');
          }}
        >
          {workspace === 'personal' ? 'Firm workspace' : 'My return'}
        </Button>
      )}

      <div className="relative">
        <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-1.5 rounded-sm px-1 py-1 hover:bg-sunken">
          <Avatar initials={user.initials} tone={user.side === 'client' ? 'client' : 'brand'} />
          <span className="text-2xs text-ink-muted">{user.name.split(' ')[0]}</span>
          <Icon name="chevronDown" size={11} className="text-ink-subtle" />
        </button>
        {menu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
            <div className="absolute top-full right-0 z-50 mt-1 w-64 rounded-md border border-line-strong bg-surface p-1.5 shadow-xl">
              <Meta className="block px-1.5 py-1 font-semibold tracking-wide uppercase">Switch persona</Meta>
              {['u_priya', 'u_marcus', 'u_owen', 'u_carla'].map((id) => {
                const u = getUser(id)!;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      session.setUserId(id);
                      setMenu(false);
                      router.push(u.side === 'firm' ? '/firm' : '/client');
                    }}
                    className={cx(
                      'flex w-full items-center gap-2 rounded-sm px-1.5 py-1.5 text-left hover:bg-sunken',
                      id === user.id && 'bg-brand-soft',
                    )}
                  >
                    <Avatar initials={u.initials} size={20} tone={u.side === 'client' ? 'client' : 'brand'} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-ink">{u.name}</span>
                      <span className="block truncate text-2xs text-ink-subtle">{u.title}</span>
                    </span>
                    {u.personalReturnId && <Chip tone="warn">2 hats</Chip>}
                  </button>
                );
              })}
              <p className="mt-1 border-t border-line px-1.5 pt-1.5 text-[10px] leading-tight text-ink-subtle">
                Standing in for authentication. Everything downstream — navigation,
                permissions, density, copy — is the real role architecture.
              </p>
            </div>
          </>
        )}
      </div>
    </header>
  );
}

/**
 * Challenge 04 — the working set.
 *
 * Not a history log: it is what you currently have open in your head. Objects
 * arrive by being touched, can be pinned to stay, and survive navigation
 * between workspaces.
 */
function ContextRail() {
  const { workingSet, pinned, pin, unpin, clearWorkingSet } = useSession();
  const router = useRouter();
  const keys = [...new Set([...pinned, ...workingSet])].slice(0, 12);
  if (keys.length === 0) return null;

  return (
    <div className="mt-4 border-t border-line pt-2">
      <div className="flex items-center justify-between px-2 pb-1">
        <Meta className="font-semibold tracking-wide uppercase">Working set</Meta>
        <button onClick={clearWorkingSet} className="text-[10px] text-ink-subtle hover:text-ink">clear</button>
      </div>
      <ul className="space-y-px">
        {keys.map((key) => {
          const r = parseRefKey(key);
          const res = resolveRef(r);
          const isPinned = pinned.includes(key);
          const href =
            r.type === 'document' && res.returnId ? `/firm/returns/${res.returnId}/documents?stack=${key}`
            : r.type === 'thread' && res.returnId ? `/firm/returns/${res.returnId}/review?stack=${key}`
            : res.returnId ? `/firm/returns/${res.returnId}/review?stack=${key}` : '#';
          return (
            <li key={key} className="group flex items-center gap-1 rounded-sm px-2 py-1 hover:bg-sunken">
              <Icon
                name={r.type === 'document' ? 'doc' : r.type === 'thread' ? 'message' : r.type === 'task' ? 'task' : 'list'}
                size={11} className="shrink-0 text-ink-subtle"
              />
              <button onClick={() => router.push(href)} className="min-w-0 flex-1 truncate text-left text-[11px] text-ink-muted hover:text-ink">
                {res.title}
              </button>
              <button
                onClick={() => (isPinned ? unpin(r) : pin(r))}
                className={cx('shrink-0 opacity-0 transition-opacity group-hover:opacity-100', isPinned && 'opacity-100')}
                title={isPinned ? 'Unpin' : 'Pin to keep'}
              >
                <Icon name="pin" size={11} className={isPinned ? 'text-brand' : 'text-ink-subtle'} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
