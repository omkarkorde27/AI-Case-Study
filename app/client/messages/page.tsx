'use client';

import { useState } from 'react';
import { resolveRef, returnForClientUser } from '@/lib/graph';
import { formatDay } from '@/lib/format';
import { useWork } from '@/lib/work/store';
import { Chip, cx, Empty, Meta } from '@/components/ds/primitives';
import { ThreadView } from '@/components/collab/Thread';
import { useSession } from '@/components/shell/session';

/**
 * The client's side of challenge 02. Same `ThreadView` component the firm uses.
 * Internal notes are absent from the data the client's session can reach — not
 * hidden with CSS, genuinely filtered.
 *
 * Threads come from the work layer, never from the seeded world directly. Read
 * straight from the seed and this page shows the welcome message forever while
 * the home screen quotes a reply that arrived an hour ago — the two surfaces
 * disagreeing about a conversation they are both supposed to be showing.
 */
export default function ClientMessages() {
  const { user } = useSession();
  const { threads: workThreads } = useWork();
  const rtn = returnForClientUser(user.id);
  const [selected, setSelected] = useState<string | null>(null);
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;

  const threads = workThreads(rtn.id).filter((t) => t.visibility === 'shared');
  const current = threads.find((t) => t.id === selected) ?? threads[0];

  if (threads.length === 0) {
    return <Empty icon="message" title="No messages yet" hint="Your preparer will start the conversation when they need something." />;
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="w-80 shrink-0 overflow-y-auto border-r border-line">
        {threads.map((t) => {
          const anchor = resolveRef(t.anchor, rtn.id);
          return (
            <button
              key={t.id}
              onClick={() => setSelected(t.id)}
              className={cx('flex w-full flex-col gap-1 border-b border-line px-4 py-3 text-left',
                current?.id === t.id ? 'bg-brand-soft' : 'hover:bg-sunken')}
            >
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{t.subject}</span>
                <Meta>{formatDay(t.updatedAt)}</Meta>
              </span>
              <Chip tone="neutral" icon="link"><span className="max-w-[180px] truncate">{anchor.title}</span></Chip>
            </button>
          );
        })}
      </div>
      <div className="min-w-0 flex-1">
        {current && <ThreadView key={current.id} thread={current} />}
      </div>
    </div>
  );
}
