'use client';

import { useRouter } from 'next/navigation';
import { getClient, getUser, returnForClientUser, relativeDays } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { Button, Chip, cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { StageRail } from '@/components/ds/StatusTriplet';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenge 03 · the client's landing.

   Two sittings of the same role converge here. A brand-new client gets one
   card and one action. A returning client gets whatever they owe us — and when
   they owe us nothing, they get told so plainly, because the correct end of a
   client's session is having nothing to do.

   Never a dashboard. A client does not have the question a dashboard answers.
   ================================================================== */

const CTA: Record<string, { label: string; icon: 'plus' | 'check' | 'pencil' | 'task' | 'message' }> = {
  'choose-document': { label: 'Take a look', icon: 'check' },
  upload: { label: 'Upload it', icon: 'plus' },
  approve: { label: 'Review and sign', icon: 'check' },
  text: { label: 'Answer it', icon: 'message' },
};

export default function ClientHome() {
  const { user, replayFirstRun, setReplayFirstRun, workspace } = useSession();
  const { clientItems, status: workStatus, threads, stageOf } = useWork();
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

  const status = workStatus(rtn.id)!;
  const items = clientItems(rtn.id, user.id);
  const next = items[0];
  const client = getClient(rtn.clientId);
  const preparer = getUser(rtn.preparerId);
  const welcome = threads(rtn.id).find((t) => t.visibility === 'shared');
  const cta = next ? CTA[next.answerKind] : null;

  // A client is new while their return has not left Intake. One definition,
  // derived from the work, with an explicit override for replaying the demo.
  const firstRun = replayFirstRun || stageOf(rtn.id) === 'intake';

  /* ---------------------------------------------- first sitting */
  if (firstRun) {
    return (
      <div className="h-full overflow-y-auto bg-canvas">
        <div className="mx-auto max-w-xl px-6 py-14">
          <p className="text-sm text-ink-muted">
            Welcome{workspace === 'personal' ? ' back' : ''}, {user.name.split(' ')[0]}.
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Let’s get your {rtn.taxYear} return started.
          </h1>

          {welcome && (
            <p className="mt-4 rounded-md border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-ink-muted">
              {welcome.messages[0]?.body}
              <span className="mt-1.5 block text-2xs text-ink-subtle">
                — {preparer?.name}, your preparer
              </span>
            </p>
          )}

          {/* The one card. */}
          <Panel className="mt-4 border-brand-line">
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
                icon={cta?.icon ?? 'plus'}
                onClick={() => next && router.push(`/client/item/${next.id}`)}
              >
                {cta?.label ?? 'Get started'}
              </Button>
            </div>
          </Panel>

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

  /* ---------------------------------------------- returning */
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-6 py-8">
        <header>
          {items.length > 0 ? (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">
                {preparer?.name.split(' ')[0]} is waiting on{' '}
                {items.length === 1 ? 'one answer' : `${items.length} answers`} from you.
              </h1>
              <p className="mt-1.5 text-sm text-ink-muted">
                Everything else on your {rtn.taxYear} return is moving along without you.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-semibold tracking-tight text-ink">{status.clientHeadline}</h1>
              <p className="mt-1.5 text-sm text-ink-muted">{status.clientSubhead}</p>
            </>
          )}
        </header>

        {items.length > 0 ? (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => router.push(`/client/item/${item.id}`)}
                className={cx(
                  'flex w-full cursor-pointer items-center gap-4 rounded-md border bg-surface px-4 py-4 text-left transition-colors',
                  item.overdue ? 'border-warn-line hover:border-warn' : 'border-brand-line hover:border-brand',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-ink">{item.title}</span>
                  {item.fieldLabel && <Meta className="mt-0.5 block">{item.fieldLabel}</Meta>}
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <Chip tone="neutral" icon="user">
                      Asked by {getUser(item.askedBy)?.name.split(' ')[0] ?? 'your preparer'}
                    </Chip>
                    {/* Overdue is stated, not scolded. */}
                    <Chip tone={item.overdue ? 'warn' : 'neutral'} icon="clock">
                      {item.overdue ? `Was due ${relativeDays(item.due)}` : `Due ${relativeDays(item.due)}`}
                    </Chip>
                  </span>
                </span>
                <Button variant="primary" size="md" iconRight="arrowRight">
                  {CTA[item.answerKind].label}
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <Panel className="border-ok-line">
            <div className="flex items-center gap-3 px-4 py-4">
              <Icon name="check" size={18} className="shrink-0 text-ok" />
              <p className="text-sm text-ink">
                Nothing needed from you right now. {preparer?.name.split(' ')[0]} will message you
                when there is.
              </p>
            </div>
          </Panel>
        )}

        <Panel>
          <PanelHeader icon="clock" title="Where your return is" />
          <div className="px-4 py-5"><StageRail status={status} audience="client" /></div>
          <div className="border-t border-line px-4 py-3">
            <Meta className="block">
              Filing deadline {relativeDays(rtn.deadline)} · prepared by {preparer?.name} for {client?.name}
            </Meta>
          </div>
        </Panel>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Your documents', href: '/client/documents', icon: 'doc' as const },
            { label: 'Your return', href: '/client/return', icon: 'list' as const },
            { label: 'Messages', href: '/client/messages', icon: 'message' as const },
          ].map((s) => (
            <button
              key={s.label}
              onClick={() => router.push(s.href)}
              className="flex items-center gap-2 rounded-md border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-brand-line"
            >
              <Icon name={s.icon} size={15} className="text-ink-subtle" />
              <span className="text-sm text-ink">{s.label}</span>
            </button>
          ))}
        </div>

        <button onClick={() => setReplayFirstRun(true)} className="text-2xs text-ink-subtle underline hover:text-ink">
          Replay the first-run experience
        </button>
      </div>
    </div>
  );
}
