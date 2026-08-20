'use client';

import { Ref } from '@/lib/types';
import { getUser } from '@/lib/graph';
import { formatDay, relativeDays } from '@/lib/format';
import { daysBetween } from '@/lib/seed/rng';
import { Exception } from '@/lib/work/model';
import { useWork } from '@/lib/work/store';
import { Avatar, Button, Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';

/**
 * The conversation about this number, on the screen where you are deciding it.
 *
 * It used to be reachable only by opening the source document and finding the
 * thread attached to it — which is exactly the "getting lost" problem, and it
 * hid the one piece of information that resolves the exception: the client has
 * already replied.
 */
export function ExceptionConversation({
  returnId, exception, onOpen,
}: {
  returnId: string;
  exception: Exception;
  onOpen: (r: Ref) => void;
}) {
  const { threads } = useWork();
  const docIds = new Set(
    (exception.trace?.steps ?? []).map((s) => s.document?.id).filter(Boolean) as string[],
  );
  const related = threads(returnId).filter((t) =>
    (t.anchor.type === 'field' && t.anchor.id === exception.field.id)
    || (t.anchor.type === 'document' && docIds.has(t.anchor.id)),
  );
  if (related.length === 0) return null;

  return (
    <div className="mt-3 space-y-2">
      {related.map((thread) => {
        const openRequest = thread.requests.find((r) => r.status === 'open');
        const overdue = openRequest && daysBetween(openRequest.dueDate) < 0;
        const last = thread.messages.slice(-2);
        return (
          <Panel key={thread.id} className={overdue ? 'border-warn-line' : undefined}>
            <PanelHeader
              icon="message"
              title="Conversation about this"
              subtitle={thread.subject}
              actions={
                openRequest
                  ? <Chip tone={overdue ? 'danger' : 'warn'} icon="clock">
                      Waiting on {getUser(openRequest.ownerId)?.name.split(' ')[0]} · {relativeDays(openRequest.dueDate)}
                    </Chip>
                  : <Chip tone="ok" icon="check">Answered</Chip>
              }
            />
            <div className="space-y-1.5 px-3 py-2.5">
              {last.map((m) => {
                const author = getUser(m.authorId);
                return (
                  <div key={m.id} className={cx(
                    'rounded-sm border px-2 py-1.5',
                    m.visibility === 'internal' ? 'hatch-internal border-warn-line' : 'border-line bg-raised',
                  )}>
                    <div className="flex items-center gap-1.5">
                      <Avatar initials={author?.initials ?? '??'} size={16} tone={author?.side === 'client' ? 'client' : 'brand'} />
                      <span className="text-2xs font-semibold text-ink">{author?.name}</span>
                      <Meta className="ml-auto">{formatDay(m.createdAt)}</Meta>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink">{m.body}</p>
                  </div>
                );
              })}
              {thread.messages.length > 2 && (
                <Meta className="block">
                  {thread.messages.length - 2} earlier message{thread.messages.length - 2 === 1 ? '' : 's'}
                </Meta>
              )}
              <Button
                variant="ghost" icon="message"
                onClick={() => onOpen({ type: 'thread', id: thread.id })}
              >
                Open the full conversation
              </Button>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
