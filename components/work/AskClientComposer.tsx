'use client';

import { useMemo, useState } from 'react';
import { User } from '@/lib/types';
import { formatMoney, formatDate } from '@/lib/format';
import { daysFromToday } from '@/lib/seed/rng';
import { Exception } from '@/lib/work/model';
import { useWork } from '@/lib/work/store';
import { Button, Meta, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';

/* ==================================================================
   Ask the client — the structural fix for challenge 02.

   You are stuck on a number. The question you need to ask is *about* that
   number, so you ask it from there, and sending mints the objects that track
   it: a thread anchored to the source document, an open request owned by the
   client with a due date, and a blocking task.

   Nobody visits an inbox to start this. Collaboration is what happens when a
   piece of work cannot be finished alone.
   ================================================================== */

function draftFor(exception: Exception, client: User): string {
  const { field, trace, kind } = exception;
  const first = client.name.split(' ')[0];
  const sources = trace?.steps.filter((s) => s.input.kind === 'extraction') ?? [];

  if (kind === 'conflict' && sources.length >= 2) {
    const [a, b] = sources;
    const issuer = a.document?.issuer ?? 'the payer';
    return `Hi ${first} — we have two statements from ${issuer} reporting different amounts for ${field.label.toLowerCase()}: ${formatMoney(a.input.value)} and ${formatMoney(b.input.value)}. Neither is marked as a correction.\n\nCould you check with them which one is final? I have left the line empty rather than guess.`;
  }
  if (sources.length === 1) {
    return `Hi ${first} — could you confirm ${field.label.toLowerCase()}? We read ${formatMoney(field.value)} from your ${sources[0].document?.title ?? 'document'}, and I would like a second confirmation before it goes to review.`;
  }
  return `Hi ${first} — could you confirm the amount for ${field.label.toLowerCase()}? We currently have ${formatMoney(field.value)} on file and there is no supporting document for it yet.`;
}

const DUE_OPTIONS = [
  { days: 3, label: '3 days' },
  { days: 5, label: '5 days' },
  { days: 10, label: '10 days' },
];

export function AskClientComposer({
  returnId, exception, client, onCancel, onSent,
}: {
  returnId: string;
  exception: Exception;
  client: User;
  onCancel: () => void;
  onSent: () => void;
}) {
  const { ask } = useWork();
  const [body, setBody] = useState(() => draftFor(exception, client));
  const [due, setDue] = useState(5);
  const first = client.name.split(' ')[0];

  const anchorLabel = useMemo(() => {
    const doc = exception.trace?.steps.find((s) => s.document)?.document;
    return doc ? doc.title : `Line ${exception.field.line}`;
  }, [exception]);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Icon name="message" size={14} className="text-brand" />
        <span className="text-xs font-semibold text-ink">Ask {first} about line {exception.field.line}</span>
        <span className="inline-flex items-center gap-1 rounded-xs border border-line bg-sunken px-1.5 py-px text-2xs text-ink-muted">
          <Icon name="link" size={10} />{anchorLabel}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <Meta>Due in</Meta>
          {DUE_OPTIONS.map((o) => (
            <button
              key={o.days}
              onClick={() => setDue(o.days)}
              className={cx('rounded-xs border px-1.5 py-px text-2xs transition-colors',
                due === o.days ? 'border-brand bg-brand text-white' : 'border-line text-ink-muted hover:bg-sunken')}
            >
              {o.label}
            </button>
          ))}
        </span>
      </div>

      <textarea
        autoFocus value={body} onChange={(e) => setBody(e.target.value)}
        rows={4}
        className="w-full resize-none rounded-sm border border-line bg-surface px-2.5 py-2 text-xs leading-relaxed outline-none focus:border-brand"
      />

      <div className="flex items-center gap-2">
        {/* Say plainly what sending does. Three objects appear in three places;
            a user should not have to discover that by accident. */}
        <Meta className="flex-1">
          {first} gets this as a request due {formatDate(daysFromToday(due))}. It appears on their
          home page and in their messages, the return shows as waiting on them, and this exception
          leaves your queue.
        </Meta>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button
          variant="primary" icon="arrowRight" disabled={!body.trim()}
          onClick={() => { ask(returnId, exception.field.id, body.trim(), due); onSent(); }}
        >
          Send request
        </Button>
      </div>
    </div>
  );
}
