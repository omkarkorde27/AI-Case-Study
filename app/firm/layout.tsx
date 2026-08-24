'use client';

import { AppShell } from '@/components/shell/AppShell';
import { Panel } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { useSession } from '@/components/shell/session';

/**
 * The firm workspace is staff-only, and that has to be enforced here rather
 * than assumed from navigation.
 *
 * Every client-facing route was correctly scoped to the viewer's own return,
 * but nothing stopped a client typing a firm URL — which rendered another
 * client's return, their 412 documents and their conversations, inside the
 * client's own navigation. Hiding a door is not locking it.
 *
 * `can('view-firm-workspace')` already existed and already carried the reason.
 * It just had nobody asking it at the boundary.
 */
export default function FirmLayout({ children }: { children: React.ReactNode }) {
  const { allows, why } = useSession();

  if (!allows('view-firm-workspace')) {
    return (
      <AppShell>
        <div className="grid h-full place-items-center p-6">
          <Panel className="max-w-sm px-5 py-6 text-center">
            <Icon name="lock" size={20} className="mx-auto text-ink-subtle" />
            <p className="mt-2 text-base font-semibold text-ink">Not your workspace</p>
            <p className="mt-1 text-sm text-ink-muted">{why('view-firm-workspace')}</p>
          </Panel>
        </div>
      </AppShell>
    );
  }

  return <AppShell>{children}</AppShell>;
}
