'use client';

import { useParams } from 'next/navigation';
import { questionsFor } from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { Chip, cx, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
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
  const questions = questionsFor(returnId);

  return (
    <div className="h-full min-h-0 overflow-y-auto px-4 py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        {SECTIONS.map((s) => {
          const items = questions.filter((q) => q.sectionKey === s.key);
          if (!items.length) return null;
          const outstanding = items.filter((q) => q.state !== 'answered').length;
          return (
            <Panel key={s.key}>
              <PanelHeader
                title={s.title}
                subtitle={`${items.length} question${items.length > 1 ? 's' : ''}`}
                actions={outstanding > 0 ? <Chip tone="warn">{outstanding} outstanding</Chip> : <Chip tone="ok" icon="check">Complete</Chip>}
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
                        verifiedBy={q.state === 'answered' ? 'CR' : undefined}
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
