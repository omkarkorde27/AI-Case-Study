'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  deriveStatus, documentsFor, getClient, questionsFor, returnForClientUser, tasksFor, threadsFor,
} from '@/lib/graph';
import { relativeDays } from '@/lib/format';
import { daysBetween } from '@/lib/seed/rng';
import { Button, Chip, cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StageRail } from '@/components/ds/StatusTriplet';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenge 03 — where to start.

   Two states of the same screen, driven by one flag.

   FIRST RUN: exactly one card, one action, one accent colour on the page, and
   the largest type on the page is the action itself. Nothing competes above the
   fold. The ten-second claim is engineered rather than asserted — there is
   literally nothing else to read.

   AFTER ONBOARDING: the shell morphs. Deferred navigation unlocks, the hero is
   replaced by the standing home, and the progress rail moves to a compact strip.
   Same shell, different phase — never a second product.
   ================================================================== */

/** The call to action says what the task is, not a generic verb. */
const CTA: Record<string, { label: string; icon: 'plus' | 'check' | 'pencil' | 'task' }> = {
  Upload: { label: 'Upload document', icon: 'plus' },
  Sign: { label: 'Review and sign', icon: 'check' },
  Confirm: { label: 'Confirm details', icon: 'check' },
  Answer: { label: 'Answer questions', icon: 'task' },
  Provide: { label: 'Send documents', icon: 'plus' },
  Verify: { label: 'Verify details', icon: 'check' },
};

export default function ClientHome() {
  const { user, onboarded, setOnboarded, workspace } = useSession();
  const router = useRouter();
  const rtn = returnForClientUser(user.id);

  if (!rtn) {
    return (
      <Empty
        icon="info"
        title="This persona has no personal return"
        hint="Firm staff without a return of their own land here with nothing to show. Switch to Carla Ramirez, Owen Hollis or Priya Raman in the persona menu."
      />
    );
  }

  const status = deriveStatus(rtn.id)!;
  const tasks = tasksFor(rtn.id).filter((t) => t.ownerSide === 'client' && t.status === 'open');
  const next = tasks[0];
  const docs = documentsFor(rtn.id);
  const questions = questionsFor(rtn.id);
  const threads = threadsFor(rtn.id).filter((t) => t.visibility === 'shared');
  const client = getClient(rtn.clientId);

  const cta = CTA[(next?.title ?? 'Upload').split(' ')[0]] ?? { label: 'Get started', icon: 'plus' as const };

  if (!onboarded) {
    return (
      <div className="h-full overflow-y-auto bg-canvas">
        <div className="mx-auto max-w-xl px-6 py-14">
          <p className="text-sm text-ink-muted">
            Welcome{workspace === 'personal' ? ' back' : ''}, {user.name.split(' ')[0]}.
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Let’s get your {rtn.taxYear} return started.
          </h1>

          {/* The one card. */}
          <Panel className="mt-6 border-brand-line">
            <div className="px-5 py-5">
              <Meta className="font-semibold tracking-wide text-brand uppercase">Your next step</Meta>
              <h2 className="mt-1.5 text-xl font-semibold text-ink">
                {next?.title ?? 'Upload your 2025 W-2'}
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Takes about two minutes. We will tell you what is needed next as soon as this is in.
              </p>
              <Button
                variant="primary" size="md" className="mt-4"
                icon={cta.icon}
                onClick={() => setOnboarded(true)}
              >
                {cta.label}
              </Button>
              <Meta className="mt-2 block">
                Simulated — this marks onboarding complete so you can see the shell change.
              </Meta>
            </div>
          </Panel>

          {/* Progress, and nothing else. */}
          <div className="mt-8">
            <StageRail status={status} audience="client" />
          </div>

          <p className="mt-8 text-xs text-ink-subtle">
            Everything else in the menu unlocks as it becomes relevant. Nothing is
            hidden from you — items you cannot use yet say why.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{status.clientHeadline}</h1>
          <p className="mt-1 text-sm text-ink-muted">{status.clientSubhead}</p>
          <div className="mt-4 rounded-md border border-line bg-surface px-4 py-3">
            <StageRail status={status} audience="client" />
          </div>
        </header>

        {tasks.length > 0 ? (
          <Panel className="border-warn-line">
            <PanelHeader
              icon="task" title="Your turn"
              subtitle="These are the only things we need from you."
              actions={<Chip tone="warn">{tasks.length}</Chip>}
            />
            <ul>
              {tasks.map((t) => {
                const overdue = daysBetween(t.dueDate) < 0;
                return (
                  <li key={t.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                    <Icon name="dot" size={14} className={overdue ? 'text-danger' : 'text-warn'} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-ink">{t.title}</span>
                      <Meta className={overdue ? 'text-danger' : ''}>Due {relativeDays(t.dueDate)}</Meta>
                    </span>
                    <Button variant="primary">Do this</Button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ) : (
          <Panel className="border-ok-line">
            <div className="flex items-center gap-2 px-4 py-4">
              <Icon name="check" size={16} className="text-ok" />
              <p className="text-sm text-ink">Nothing needed from you right now. We will message you when there is.</p>
            </div>
          </Panel>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Documents', value: docs.length, href: '/client/documents', icon: 'doc' as const },
            { label: 'Questions answered', value: `${questions.filter((q) => q.state === 'answered').length}/${questions.length}`, href: '/client/questions', icon: 'task' as const },
            { label: 'Conversations', value: threads.length, href: '/client/messages', icon: 'message' as const },
          ].map((s) => (
            <button
              key={s.label}
              onClick={() => router.push(s.href)}
              className="rounded-md border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-brand-line"
            >
              <Icon name={s.icon} size={14} className="text-ink-subtle" />
              <p className="tnum mt-1.5 text-lg font-semibold text-ink">{s.value}</p>
              <Meta>{s.label}</Meta>
            </button>
          ))}
        </div>

        <Panel>
          <PanelHeader icon="info" title="Your return" />
          <dl className="grid grid-cols-2 gap-3 px-4 py-3 text-sm">
            <div><dt className="text-xs text-ink-subtle">Filing for</dt><dd className="text-ink">{client?.name}</dd></div>
            <div><dt className="text-xs text-ink-subtle">Tax year</dt><dd className="text-ink">{rtn.taxYear}</dd></div>
            <div><dt className="text-xs text-ink-subtle">Form</dt><dd className="text-ink">{rtn.formType}</dd></div>
            <div><dt className="text-xs text-ink-subtle">Filing deadline</dt><dd className="text-ink">{relativeDays(rtn.deadline)}</dd></div>
          </dl>
        </Panel>

        <button onClick={() => setOnboarded(false)} className="text-2xs text-ink-subtle underline hover:text-ink">
          Replay the first-run experience
        </button>
      </div>
    </div>
  );
}
