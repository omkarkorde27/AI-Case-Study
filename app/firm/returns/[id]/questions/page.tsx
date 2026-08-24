'use client';

import { useParams } from 'next/navigation';
import { clientContactFor, getUser, questionsFor } from '@/lib/graph';
import { relativeDays } from '@/lib/format';
import { daysBetween } from '@/lib/seed/rng';
import { useWork } from '@/lib/work/store';
import { SECTIONS } from '@/lib/seed/fixtures';
import { Chip, Count, Meta, Panel, PanelHeader, cx } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Value } from '@/components/ds/Value';
import { useUrlState } from '@/components/shell/session';

/**
 * The questionnaire. Present mostly to prove challenge 08's point: the same
 * affordance vocabulary has to hold on a screen that is not a table of money.
 */
export default function QuestionsPage() {
  const { id: returnId } = useParams<{ id: string }>();
  const { push } = useUrlState();
  const { threads, work } = useWork();
  const contact = clientContactFor(returnId);

  /**
   * The client's own answers count here too.
   *
   * Reading only the seeded state meant a questionnaire the client had just
   * filled in and sent still read "3 outstanding" on the preparer's tab —
   * the two sides of one conversation disagreeing about whether it had
   * happened.
   */
  const questions = questionsFor(returnId).map((q) => {
    const given = work.questionAnswers[q.id];
    if (!given) return q;
    return { ...q, answer: given, state: 'answered' as const };
  });

  // Anything asked from the exception queue lands here too. The questionnaire is
  // what we asked up front; these are what we asked because the work threw them
  // up. Both are "things the client owes us", so both belong on this tab.
  const openRequests = threads(returnId)
    .flatMap((t) => t.requests.filter((r) => r.status === 'open').map((r) => ({ request: r, thread: t })));

  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        {openRequests.length > 0 && (
          <Panel className="border-warn-line">
            <PanelHeader
              icon="clock"
              title="Asked during review"
              subtitle="Raised from a specific line while preparing the return"
              actions={<Count value={openRequests.length} tone="warn" label="outstanding" />}
            />
            <ul>
              {openRequests.map(({ request, thread }) => {
                const overdue = daysBetween(request.dueDate) < 0;
                return (
                  <li key={request.id} className="flex items-start gap-3 border-b border-line px-3 py-2.5 last:border-0">
                    <Icon name="message" size={13} className={cx('mt-0.5 shrink-0', overdue ? 'text-danger' : 'text-warn')} />
                    <span className="min-w-0 flex-1">
                      <button onClick={() => push({ type: 'thread', id: thread.id })}
                        className="block text-left text-xs font-medium text-ink hover:underline">
                        {request.prompt}
                      </button>
                      <Meta className="block">{thread.subject}</Meta>
                    </span>
                    <Chip tone={overdue ? 'danger' : 'warn'} icon="clock">
                      {getUser(request.ownerId)?.name.split(' ')[0]} · {relativeDays(request.dueDate)}
                    </Chip>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
        {SECTIONS.map((s) => {
          const items = questions.filter((q) => q.sectionKey === s.key);
          if (!items.length) return null;
          const outstanding = items.filter((q) => q.state !== 'answered').length;
          return (
            <Panel key={s.key}>
              <PanelHeader
                title={s.title}
                subtitle={`${items.length} question${items.length > 1 ? 's' : ''}`}
                actions={outstanding > 0 ? <Count value={outstanding} tone="warn" label="outstanding" /> : <Chip tone="ok" icon="check">Complete</Chip>}
              />
              <ul>
                {items.map((q) => (
                  <li key={q.id} className="flex items-start gap-3 border-b border-line px-3 py-2 last:border-0">
                    <Icon
                      name={q.state === 'answered' ? 'check' : q.state === 'needs-followup' ? 'alert' : 'dot'}
                      size={13}
                      className={cx('mt-0.5 shrink-0',
                        q.state === 'answered' ? 'text-ok' : q.state === 'needs-followup' ? 'text-warn' : 'text-ink-subtle')}
                    />
                    <span className="min-w-0 flex-1">
                      <button onClick={() => push({ type: 'question', id: q.id })} className="block text-left text-xs text-ink hover:underline">
                        {q.prompt}
                      </button>
                      {q.helpText && <Meta className="mt-0.5 block">{q.helpText}</Meta>}
                    </span>
                    <span className="w-40 shrink-0">
                      <Value
                        state={q.state === 'answered' ? 'ai-verified' : q.state === 'needs-followup' ? 'needs-approval' : 'editable'}
                        value={null}
                        text={q.answer ?? (q.state === 'needs-followup' ? 'Needs follow-up' : 'Not answered')}
                        align="left"
                        verifiedBy={q.state === 'answered' ? contact?.initials : undefined}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
