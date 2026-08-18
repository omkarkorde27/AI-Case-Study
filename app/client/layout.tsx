'use client';

import { useEffect } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { CLIENT_NAV } from '@/components/shell/nav';
import { useSession } from '@/components/shell/session';

/**
 * Challenge 03 — navigation is deferred, not hidden.
 *
 * Before onboarding completes, most of the product is present but locked with a
 * stated reason. Hiding it entirely makes people hunt for something they
 * half-remember; showing it with a reason teaches the shape of the product
 * while keeping exactly one thing to do.
 *
 * Challenge 05 — a firm user who lands here is, by definition, wearing their
 * taxpayer hat. Switching workspace on entry is what makes the chrome band,
 * the density and the capability set all agree with each other.
 */
export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { onboarded, user, workspace, setWorkspace } = useSession();

  useEffect(() => {
    if (user.side === 'firm' && user.personalReturnId && workspace !== 'personal') {
      setWorkspace('personal');
    }
  }, [user.side, user.personalReturnId, workspace, setWorkspace]);

  const deferred = onboarded ? undefined : {
    '/client/documents': 'Unlocks once you have uploaded your first document',
    '/client/questions': 'We will ask these after your documents are in',
    '/client/messages': 'Your preparer will start the conversation here',
  };
  return <AppShell nav={CLIENT_NAV} deferred={deferred}>{children}</AppShell>;
}
