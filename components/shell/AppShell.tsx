'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { getUser, resolveRef } from '@/lib/graph';
import { parseRefKey } from '@/lib/types';
import { Avatar, cx, Meta, Tag } from '@/components/ds/primitives';
import { Icon, IconName } from '@/components/ds/Icon';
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
          'flex h-6 shrink-0 items-center justify-center gap-2 text-xs font-medium text-white',
          // Two chrome hues of their own. This band used to render `warn` and
          // `ai` — "someone is late" and "a machine made this" — about which
          // hat a person is wearing, which is neither.
          personal ? 'bg-mode-personal' : 'bg-mode-preview',
        )}>
          <Icon name={personal ? 'user' : 'eye'} size={14} />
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
        {/* The rail is chrome. Near-black so it stops competing with the
            return for attention: the work is the only lit thing on screen. */}
        <nav className="chrome flex w-52 shrink-0 flex-col border-r border-chrome-line">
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
                        className="flex cursor-not-allowed items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-chrome-subtle"
                      >
                        <Icon name={item.icon} size={14} />
                        <span className="flex-1">{item.label}</span>
                        <Icon name="lock" size={14} />
                      </span>
                      {/* The reason is shown, not merely implied by greying. */}
                      <span className="block px-2 pb-1 text-2xs leading-tight text-chrome-subtle">{reason}</span>
                    </li>
                  );
                }
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cx(
                        'flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm transition-colors',
                        active
                          ? 'bg-chrome-active font-medium text-chrome-ink'
                          : 'text-chrome-muted hover:bg-chrome-raised hover:text-chrome-ink',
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

          <div className="shrink-0 border-t border-chrome-line p-2">
            <ul className="space-y-px">
              {UTILITY_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cx(
                      'flex items-center gap-2 rounded-sm px-2 py-1 text-xs transition-colors',
                      pathname === item.href
                        ? 'bg-chrome-raised text-chrome-ink'
                        : 'text-chrome-subtle hover:bg-chrome-raised hover:text-chrome-muted',
                    )}
                  >
                    <Icon name={item.icon} size={14} />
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

/* A button that lives on near-black. The work-surface Button's `ghost` and
   `primary` are tuned for paper; dropping them onto the chrome gave an
   invisible label and a floating blue box. */
function ChromeButton({
  on, icon, children, ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean; icon: IconName }) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap transition-colors',
        on
          ? 'bg-brand text-white hover:bg-brand-hover'
          : 'text-chrome-muted hover:bg-chrome-raised hover:text-chrome-ink',
      )}
    >
      <Icon name={icon} size={14} />
      {children}
    </button>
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
    <header className="chrome flex h-12 shrink-0 items-center gap-3 border-b border-chrome-line px-3">
      <Link href="/" className="flex shrink-0 items-center gap-1.5 font-semibold text-chrome-ink">
        <span className="grid size-5 place-items-center rounded-xs bg-brand text-2xs text-white">M</span>
        <span className="text-base tracking-tight">Meridian</span>
      </Link>

      <span className="hidden shrink-0 rounded-xs bg-chrome-raised px-1.5 py-px text-xs text-chrome-subtle md:inline">
        Prototype · simulated data
      </span>

      {/* ⌘K is the primary way to move around this product, so it is the
          largest thing in the bar and it sits in the middle where a browser
          puts its address field. Burying it behind a 56px search box on the
          right said "this is a page with a filter on it". */}
      <button
        onClick={() => window.dispatchEvent(new CustomEvent('meridian:palette'))}
        className="mx-auto flex h-8 w-full max-w-lg items-center gap-2 rounded-sm bg-chrome-raised px-2.5 text-sm text-chrome-subtle ring-1 ring-transparent transition-colors hover:text-chrome-muted hover:ring-chrome-line"
      >
        <Icon name="search" size={14} />
        <span className="flex-1 truncate text-left">Jump to a return, document, line or thread</span>
        <kbd className="rounded-xs bg-chrome px-1 py-px font-sans text-xs text-chrome-muted">⌘K</kbd>
      </button>

      <span className="hidden h-5 w-px shrink-0 bg-chrome-line lg:block" />

      {/* Only where there is a client to view as. On Today or the returns list
          there is no single client whose view this could be, and offering it
          there is what let a reviewer preview himself into a return he does not
          have. */}
      {user.side === 'firm' && previewable && (
        <ChromeButton
          on={viewAsClient}
          icon="eye"
          onClick={() => session.setViewAsClient(!viewAsClient)}
          title="Render this screen exactly as the client sees it"
        >
          View as client
        </ChromeButton>
      )}

      {/* Challenge 05's named case: a firm employee with a personal return. */}
      {user.personalReturnId && (
        <ChromeButton
          on={workspace === 'personal'}
          icon="swap"
          onClick={() => {
            const next = workspace === 'personal' ? 'firm' : 'personal';
            session.setWorkspace(next);
            router.push(next === 'personal' ? '/client' : '/firm');
          }}
        >
          {workspace === 'personal' ? 'Firm workspace' : 'My return'}
        </ChromeButton>
      )}

      <div className="relative">
        <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-1.5 rounded-sm px-1 py-1 hover:bg-chrome-raised">
          <Avatar initials={user.initials} tone={user.side === 'client' ? 'client' : 'brand'} />
          <span className="text-sm text-chrome-muted">{user.name.split(' ')[0]}</span>
          <Icon name="chevronDown" size={14} className="text-chrome-subtle" />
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
                      <span className="block truncate text-xs text-ink-subtle">{u.title}</span>
                    </span>
                    {u.personalReturnId && <Tag tone="neutral">2 hats</Tag>}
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
const TYPE_CODE: Record<string, string> = {
  return: 'rtn', document: 'doc', thread: 'thr', task: 'tsk',
  field: 'fld', question: 'qst', client: 'cli',
};

function ContextRail() {
  const { workingSet, pinned, pin, unpin, clearWorkingSet } = useSession();
  const router = useRouter();
  const keys = [...new Set([...pinned, ...workingSet])].slice(0, 12);
  if (keys.length === 0) return null;

  return (
    <div className="mt-5 border-t border-chrome-line pt-2.5">
      <div className="flex items-center justify-between px-2 pb-1.5">
        <span className="text-2xs font-semibold tracking-widest text-chrome-subtle uppercase">Working set</span>
        <button onClick={clearWorkingSet} className="text-2xs text-chrome-subtle hover:text-chrome-ink">clear</button>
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
            <li key={key} className="group flex items-center gap-2 rounded-sm px-2 py-1 hover:bg-chrome-raised">
              {/* A three-letter type code rather than an icon. It names the
                  kind in words, and because every code is the same width the
                  titles beside them form a column instead of a ragged edge. */}
              <span className="ident w-7 shrink-0 text-2xs tracking-wider text-chrome-subtle uppercase">
                {TYPE_CODE[r.type] ?? 'OBJ'}
              </span>
              <button onClick={() => router.push(href)} className="min-w-0 flex-1 truncate text-left text-xs text-chrome-muted hover:text-chrome-ink">
                {res.title}
              </button>
              <button
                onClick={() => (isPinned ? unpin(r) : pin(r))}
                className={cx('shrink-0 opacity-0 transition-opacity group-hover:opacity-100', isPinned && 'opacity-100')}
                title={isPinned ? 'Unpin' : 'Pin to keep'}
              >
                <Icon name="pin" size={14} className={isPinned ? 'text-brand-bright' : 'text-chrome-subtle'} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
