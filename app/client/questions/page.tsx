'use client';

import { useState } from 'react';
import { questionsFor, returnForClientUser } from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { Button, Chip, cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { useSession } from '@/components/shell/session';

/**
 * Progressive disclosure on the client side: one section expanded at a time,
 * each collapsed section still reporting how much is left. Same mechanism as
 * the firm's return outline, tuned to a lower tolerance for density.
 */
export default function ClientQuestions() {
  const { user } = useSession();
  const rtn = returnForClientUser(user.id);
  const [openSection, setOpenSection] = useState<string | null>(SECTIONS[0].key);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;
  const questions = questionsFor(rtn.id);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-3 px-6 py-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-ink">A few questions</h1>
          <p className="mt-1 text-sm text-ink-muted">
            These help your preparer catch deductions you might otherwise miss. Answer what you can.
          </p>
        </header>

        {SECTIONS.map((s) => {
          const items = questions.filter((q) => q.sectionKey === s.key);
          if (!items.length) return null;
          const answered = items.filter((q) => q.state === 'answered' || answers[q.id]).length;
          const isOpen = openSection === s.key;
          return (
            <Panel key={s.key}>
              <button
                onClick={() => setOpenSection(isOpen ? null : s.key)}
                className="flex w-full items-center gap-2 px-4 py-3 text-left"
              >
                <Icon name={isOpen ? 'chevronDown' : 'chevronRight'} size={14} className="text-ink-subtle" />
                <span className="flex-1 text-sm font-medium text-ink">{s.title}</span>
                <Chip tone={answered === items.length ? 'ok' : 'neutral'} icon={answered === items.length ? 'check' : undefined}>
                  {answered} of {items.length}
                </Chip>
              </button>
              {isOpen && (
                <ul className="border-t border-line">
                  {items.map((q) => {
                    const value = answers[q.id] ?? q.answer ?? '';
                    return (
                      <li key={q.id} className="border-b border-line px-4 py-3 last:border-0">
                        <p className="text-sm text-ink">{q.prompt}</p>
                        {q.helpText && <p className="mt-1 text-xs text-ink-muted">{q.helpText}</p>}
                        <div className="mt-2 flex gap-1.5">
                          {['Yes', 'No', 'Not sure'].map((opt) => (
                            <button
                              key={opt}
                              onClick={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                              className={cx(
                                'rounded-sm border px-3 py-1.5 text-xs transition-colors',
                                value.startsWith(opt)
                                  ? 'border-brand bg-brand text-white'
                                  : 'border-line bg-surface text-ink-muted hover:border-brand-line',
                              )}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          );
        })}
        <Meta className="block">Answers are held in memory only — reloading restores the seeded state.</Meta>
      </div>
    </div>
  );
}
