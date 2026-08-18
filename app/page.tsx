'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/components/shell/session';

/** Role-aware entry. Where you land is a function of who you are. */
export default function Home() {
  const { user, workspace } = useSession();
  const router = useRouter();

  useEffect(() => {
    router.replace(user.side === 'firm' && workspace === 'firm' ? '/firm' : '/client');
  }, [user.side, workspace, router]);

  return (
    <div className="grid h-screen place-items-center">
      <p className="text-sm text-ink-subtle">Opening Meridian…</p>
    </div>
  );
}
