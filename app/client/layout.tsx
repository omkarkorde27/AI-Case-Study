'use client';

import { useEffect } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { CLIENT_NAV } from '@/components/shell/nav';
import { useSession } from '@/components/shell/session';
import { useWork } from '@/lib/work/store';
import { returnForClientUser } from '@/lib/graph';

/**
 * Challenge 03 — navigation is deferred, not hidden.
 *
 * Before onboarding completes, most of the product is present but locked with a
 * stated reason. Hiding it entirely makes people hunt for something they
 * half-remember; showing it with a reason teaches the shape of the product
 * while keeping exactly one thing to do.
 *
 * The reasons are derived from the same spine the home screen renders, so a tab
 * unlocks at the moment the step that unlocks it closes — rather than at a
 * separately maintained guess about when that is. Messages is never deferred:
 * the preparer has already written, and locking a tab that holds unread words
 * is indefensible whatever it does for first-run clarity.
 *
 * Challenge 05 — a firm user who lands here is, by definition, wearing their
 * taxpayer hat. Switching workspace on entry is what makes the chrome band,
 * the density and the capability set all agree with each other.
 */
export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const { replayFirstRun, user, workspace, setWorkspace } = useSession();
  const { stageOf, onboarding } = useWork();

  useEffect(() => {
    if (user.side === 'firm' && user.personalReturnId && workspace !== 'personal') {
      setWorkspace('personal');
    }
  }, [user.side, user.personalReturnId, workspace, setWorkspace]);

  const rtn = returnForClientUser(user.id);
  const ob = rtn ? onboarding(rtn.id) : null;

  let deferred: Record<string, string> | undefined;
  if (ob) {
    const done = (key: string) => ob.steps.find((s) => s.key === key)?.state === 'done';
    deferred = {};
    if (!done('w2')) {
      deferred['/client/documents'] = 'Unlocks once your W-2 is in';
      deferred['/client/questions'] = 'We ask these once your W-2 is in';
    }
    if (!ob.complete) {
      deferred['/client/return'] = 'Opens when Priya starts preparing';
    }
    if (Object.keys(deferred).length === 0) deferred = undefined;
  } else if (replayFirstRun || (rtn ? stageOf(rtn.id) === 'intake' : false)) {
    // Derived, not flagged: any other client is new while still in Intake.
    deferred = {
      '/client/return': 'Appears once we have enough to start preparing',
      '/client/documents': 'Unlocks once you have uploaded your first document',
      '/client/questions': 'We will ask these after your documents are in',
    };
  }

  return <AppShell nav={CLIENT_NAV} deferred={deferred}>{children}</AppShell>;
}
