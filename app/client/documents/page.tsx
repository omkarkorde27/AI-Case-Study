'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { derivationsFor, returnForClientUser, relativeDays } from '@/lib/graph';
import { formatDate } from '@/lib/format';
import { Button, Chip, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { useWork } from '@/lib/work/store';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   The client's own documents.

   Two lists, not one: what we hold, and what we are still waiting for. A
   document list that only shows what arrived answers the question the client
   never asks. "Am I done?" is the question, and it can only be answered by
   showing the gap.

   Same data as the firm's document list, comfortable density, and none of the
   internal signal — a client cannot act on a confidence band, so they are shown
   whether we have read the thing instead.
   ================================================================== */

export default function ClientDocuments() {
  const { user } = useSession();
  const router = useRouter();
  const { documents, clientItems } = useWork();
  const [open, setOpen] = useState<string | null>(null);
  const rtn = returnForClientUser(user.id);
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;

  const docs = documents(rtn.id);
  const wanted = clientItems(rtn.id, user.id).filter((i) => i.answerKind === 'upload');
  const current = docs.find((d) => d.id === open);

  // "Read" is not a flag we set — it is whether the return actually cites the
  // document. A badge that says read while no line points at it is the kind of
  // small lie a client eventually catches.
  const cited = new Set(
    derivationsFor(rtn.id).flatMap((d) =>
      d.inputs.map((i) => (i.kind === 'extraction' ? i.documentId : null)).filter(Boolean) as string[],
    ),
  );

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Your documents</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Everything you have sent us for {rtn.taxYear}, and anything we are still waiting on.
          </p>
        </header>

        {wanted.length > 0 && (
          <Panel className="border-brand-line">
            <PanelHeader
              icon="clock"
              title={`Still needed — ${wanted.length}`}
              subtitle="Nothing moves on this return until these are in."
            />
            <ul>
              {wanted.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0"
                >
                  <Icon name="doc" size={16} className="shrink-0 text-ink-subtle" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{item.title}</span>
                    <Meta>
                      {item.overdue ? `Was due ${relativeDays(item.due)}` : `Due ${relativeDays(item.due)}`}
                    </Meta>
                  </span>
                  <Button
                    variant="primary"
                    icon="plus"
                    onClick={() => router.push(`/client/item/${item.id}`)}
                  >
                    Upload
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {current && (
          <Panel>
            <PanelHeader
              title={current.title}
              subtitle={cited.has(current.id) ? 'We have pulled the figures from this' : undefined}
              actions={<Button variant="ghost" icon="x" onClick={() => setOpen(null)}>Close</Button>}
            />
            <div className="bg-sunken p-4">
              <DocumentRender doc={current} />
            </div>
          </Panel>
        )}

        <Panel>
          <PanelHeader
            title={docs.length === 0 ? 'Nothing on file yet' : `On file — ${docs.length}`}
            icon="doc"
          />
          {docs.length === 0 ? (
            <p className="px-4 py-5 text-sm text-ink-muted">
              As soon as you send us something it appears here, and you can open it to check we
              have the right one.
            </p>
          ) : (
            <ul>
              {docs.slice(0, 60).map((d) => (
                <li key={d.id}>
                  <button
                    onClick={() => setOpen(d.id === open ? null : d.id)}
                    className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-sunken"
                  >
                    <Icon name="doc" size={16} className="shrink-0 text-ink-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{d.title}</span>
                      <Meta>Received {formatDate(d.uploadedAt)}</Meta>
                    </span>
                    {cited.has(d.id)
                      ? <Chip tone="ok" icon="check">Read</Chip>
                      : <Chip tone="neutral" icon="check">On file</Chip>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {docs.length > 60 && (
            <p className="px-4 py-2 text-xs text-ink-subtle">Showing the 60 most recent of {docs.length}.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
