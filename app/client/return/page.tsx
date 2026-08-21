'use client';

import { returnForClientUser, getUser, formatMoney, relativeDays } from '@/lib/graph';
import { useWork } from '@/lib/work/store';
import { cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { Value, CLIENT_STATE_META } from '@/components/ds/Value';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenges 08 and 10, client side.

   The same nine states and the same `<Value>` component the preparer uses —
   identical treatments, different words. A client cannot act on a confidence
   score, so she is not shown one; she is shown whether a person has checked it.

   And nothing here is editable, so the interface says WHY rather than greying
   out and leaving her to guess whether she has done something wrong.
   ================================================================== */

const HEADLINE_LINES = ['11', '15', '24', '33', '35a'];

export default function ClientReturnPage() {
  const { user } = useSession();
  const { fields, status: workStatus, exceptions } = useWork();
  const rtn = returnForClientUser(user.id);
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;

  const all = fields(rtn.id);
  const status = workStatus(rtn.id)!;
  const summary = exceptions(rtn.id);
  const preparer = getUser(rtn.preparerId);
  const refund = all.find((f) => f.line === '35a')?.value ?? 0;
  const headline = all.filter((f) => HEADLINE_LINES.includes(f.line));

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 px-6 py-8">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Your {rtn.taxYear} return</h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Still being prepared, so these figures can move. {preparer?.name.split(' ')[0]} will walk
            you through the final version before anything is filed.
          </p>
        </header>

        <Panel className="border-ok-line">
          <div className="px-5 py-5">
            <Meta className="font-semibold tracking-wide uppercase">
              {refund >= 0 ? 'Expected refund' : 'Expected to owe'}
            </Meta>
            <p className="tnum mt-1 text-3xl font-semibold text-ink">{formatMoney(Math.abs(refund))}</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              Based on what we have so far.
              {summary.pending.length > 0
                ? ` ${summary.pending.length} figure${summary.pending.length === 1 ? ' is' : 's are'} still being confirmed, so this may change.`
                : ' Everything has been checked.'}
            </p>
          </div>
        </Panel>

        <Panel>
          <PanelHeader icon="list" title="The headline figures" subtitle="The rest of the return sits behind these." />
          <ul>
            {headline.map((f) => (
              <li key={f.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink">{plainLabel(f.line, f.label)}</span>
                  <Meta className="block">{CLIENT_STATE_META[f.state].label}</Meta>
                </span>
                <span className="w-36 shrink-0">
                  <Value state={f.state} value={f.value} audience="client" />
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <PanelHeader icon="info" title="Why can’t I change these?" />
          <div className="space-y-2.5 px-4 py-3.5">
            <p className="text-sm text-ink-muted">
              Almost nothing on a return is yours to type. Most figures come from documents you
              have sent us, and the rest follow from the tax rules. Where we need something from
              you, we ask — you will find it on your home page rather than buried in here.
            </p>
            {/* The example for each state is a real line off THIS return, not an
                invented number. A legend showing $96,600 on a return whose
                largest figure is $71,400 teaches the vocabulary and undermines
                the page in the same breath. States this return does not use are
                left out rather than illustrated with a figure that is not here. */}
            <ul className="space-y-1.5">
              {(['ai-verified', 'derived', 'locked', 'editable'] as const).map((state) => {
                const example = all.find((f) => f.state === state && f.value !== null && f.value !== 0);
                if (!example) return null;
                return (
                  <li key={state} className="flex items-start gap-2.5 rounded-sm border border-line bg-raised px-2.5 py-2">
                    <span className="w-28 shrink-0">
                      <Value state={state} value={example.value} audience="client" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-ink">{CLIENT_STATE_META[state].label}</span>
                      <Meta className="block">{CLIENT_STATE_META[state].meaning}</Meta>
                      <Meta className="block">e.g. {plainLabel(example.line, example.label)}</Meta>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </Panel>

        <Panel>
          <PanelHeader icon="clock" title="What happens next" />
          <ol className="px-4 py-3">
            {[
              { label: status.clientHeadline, detail: status.clientSubhead, now: true },
              { label: 'Your approval', detail: 'We will send you a summary to read and sign.', now: false },
              { label: 'Filed', detail: `The deadline is ${relativeDays(rtn.deadline)}.`, now: false },
            ].map((step, i) => (
              <li key={i} className="flex gap-3 py-2">
                <span className={cx('mt-1 size-2.5 shrink-0 rounded-full', step.now ? 'bg-brand ring-2 ring-brand-line' : 'bg-line-strong')} />
                <span className="min-w-0 flex-1">
                  <span className={cx('block text-sm', step.now ? 'font-medium text-ink' : 'text-ink-muted')}>{step.label}</span>
                  <Meta className="block">{step.detail}</Meta>
                </span>
              </li>
            ))}
          </ol>
        </Panel>

        <p className="flex items-start gap-1.5 text-2xs text-ink-subtle">
          <Icon name="info" size={12} className="mt-px shrink-0" />
          Every figure here traces back to a document you sent us. Ask {preparer?.name.split(' ')[0]}
          {' '}about any of them and she can show you exactly where it came from.
        </p>
      </div>
    </div>
  );
}

/** A 1040 line label is written for a preparer. This is the same thing, said once. */
function plainLabel(line: string, label: string): string {
  const plain: Record<string, string> = {
    '11': 'Your total income, after adjustments',
    '15': 'The part of it that gets taxed',
    '24': 'Tax owed for the year',
    '33': 'What you have already paid in',
    '35a': 'Your refund',
  };
  return plain[line] ?? label;
}
