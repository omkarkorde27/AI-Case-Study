'use client';

import { useState } from 'react';
import { documentsFor, returnForClientUser } from '@/lib/graph';
import { formatDate } from '@/lib/format';
import { Button, Chip, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { useSession } from '@/components/shell/session';

/** The client's own documents — same data, comfortable density, no internal signals. */
export default function ClientDocuments() {
  const { user } = useSession();
  const rtn = returnForClientUser(user.id);
  const [open, setOpen] = useState<string | null>(null);
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;
  const docs = documentsFor(rtn.id);
  const current = docs.find((d) => d.id === open);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        <header className="flex items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">Your documents</h1>
            <p className="mt-1 text-sm text-ink-muted">
              Everything you have sent us for {rtn.taxYear}. We will ask if anything is missing.
            </p>
          </div>
          <Button variant="primary" icon="plus" size="md">Upload</Button>
        </header>

        {current && (
          <Panel>
            <PanelHeader
              title={current.title}
              actions={<Button variant="ghost" icon="x" onClick={() => setOpen(null)}>Close</Button>}
            />
            <div className="bg-sunken p-4">
              <DocumentRender doc={current} />
            </div>
          </Panel>
        )}

        <Panel>
          <PanelHeader title={`${docs.length} document${docs.length === 1 ? '' : 's'}`} icon="doc" />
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
                  {/* Clients see "received", never confidence scores or review flags —
                      internal signal that would only create anxiety without an action. */}
                  <Chip tone="ok" icon="check">Received</Chip>
                </button>
              </li>
            ))}
          </ul>
          {docs.length > 60 && (
            <p className="px-4 py-2 text-xs text-ink-subtle">Showing the 60 most recent of {docs.length}.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
