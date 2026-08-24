'use client';

import { useRouter } from 'next/navigation';
import { questionsFor, returnForClientUser, getUser } from '@/lib/graph';
import { SECTIONS } from '@/lib/seed/fixtures';
import { questionSettled } from '@/lib/work/onboarding';
import { useWork } from '@/lib/work/store';
import { Button, Chip, cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { useSession } from '@/components/shell/session';

/**
 * The questionnaire, and a way out of it.
 *
 * Progressive disclosure on the client side: one section at a time, each
 * collapsed section still reporting how much is left. Same mechanism as the
 * firm's return outline, tuned to a lower tolerance for density.
 *
 * The part that was missing was the ending. A questionnaire that records
 * answers and then says nothing leaves the client with no idea whether they are
 * finished, and the preparer with no idea whether to wait. So the answers are
 * *sent*, once, deliberately — and sending is what raises the next thing.
 */
/**
 * Single choice, chosen exactly.
 *
 * A seeded answer can be richer than the option ("Yes — Harbourline Savings"),
 * so the match is on the leading word — but "Not sure" must never count as
 * "No", which a prefix test cannot express.
 */
function isChosen(answer: string, option: string): boolean {
  if (!answer) return false;
  if (answer === option) return true;
  const lead = answer.split(/[\s—–-]+/)[0].toLowerCase();
  return lead === option.split(' ')[0].toLowerCase() && option.split(' ').length === 1;
}

export default function ClientQuestions() {
  const { user } = useSession();
  const router = useRouter();
  const { work, answerQuestion, sendQuestionnaire, onboarding, questionnaireSent } = useWork();
  const rtn = returnForClientUser(user.id);
  if (!rtn) return <Empty icon="info" title="No return for this persona" />;

  const questions = questionsFor(rtn.id);
  const given = work.questionAnswers;
  const settled = questions.filter((q) => questionSettled(q, given));
  const outstanding = questions.filter((q) => !questionSettled(q, given));
  const ob = onboarding(rtn.id);
  const step = ob?.steps.find((s) => s.key === 'questions') ?? null;
  const preparer = getUser(rtn.preparerId);
  const sent = questionnaireSent(rtn.id);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-3 px-6 py-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight text-ink">A few questions</h1>
          <p className="mt-1 text-sm text-ink-muted">
            These help {preparer?.name.split(' ')[0]} catch deductions you might otherwise miss.
            {!sent && ` Answer what you can and send them over — it is one trip, not ${questions.length}.`}
          </p>
        </header>

        {/* Every questionnaire gets the bar, not only a new client's. A form
            that records answers and then says nothing leaves you unsure whether
            you are done.

            While there is still something to send, the bar follows you down the
            page. The last question is the one that completes the set, and it is
            the furthest possible point from a button pinned to the top — so the
            moment you finish is the moment the action is off screen. */}
        <div className={cx(!sent && 'sticky top-0 z-10 bg-canvas pb-2')}>
        <Panel className={cx('w-full', sent ? 'ring-ok-line' : 'shadow-sm ring-brand-line')}>
            <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
              <Icon
                name={sent ? 'check' : 'task'}
                size={16}
                className={cx('shrink-0', sent ? 'text-ok' : 'text-brand')}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {sent
                    ? `All answered and sent to ${preparer?.name.split(' ')[0]}.`
                    : `${settled.length} of ${questions.length} answered`}
                </p>
                <Meta className="mt-0.5 block">
                  {sent
                    ? 'She has read these. Anything she needs to follow up on will come back as its own request.'
                    : outstanding.length > 0
                      ? `Still to do: ${outstanding[0].prompt}`
                      : 'All answered — send them over.'}
                </Meta>
              </div>
              {!sent && (
                <Button
                  variant="primary"
                  size="md"
                  icon="arrowRight"
                  disabled={outstanding.length > 0}
                  onClick={() => { sendQuestionnaire(rtn.id); if (step) router.push('/client'); }}
                >
                  Send to {preparer?.name.split(' ')[0]}
                </Button>
              )}
            </div>
          </Panel>
        </div>

        {SECTIONS.map((s) => {
          const items = questions.filter((q) => q.sectionKey === s.key);
          if (!items.length) return null;
          const answered = items.filter((q) => questionSettled(q, given)).length;
          const complete = answered === items.length;
          return (
            <Panel key={s.key}>
              <PanelHeader
                title={s.title}
                actions={
                  <Chip tone={complete ? 'ok' : 'neutral'} icon={complete ? 'check' : undefined}>
                    {answered} of {items.length}
                  </Chip>
                }
              />
              <ul>
                {items.map((q) => {
                  const answer = given[q.id] ?? q.answer ?? '';
                  const followUp = q.state === 'needs-followup';
                  const fromSignup = q.state === 'answered' && !given[q.id];
                  const isSettled = questionSettled(q, given);
                  return (
                    <li key={q.id} className="border-b border-line px-4 py-3.5 last:border-0">
                      <div className="flex items-start gap-2">
                        <Icon
                          name={isSettled ? 'check' : 'dot'}
                          size={14}
                          className={cx('mt-0.5 shrink-0', isSettled ? 'text-ok' : 'text-ink-subtle')}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-ink">{q.prompt}</p>

                          {/* An answer that came from somewhere else says so.
                              A pre-filled field with no explanation reads as the
                              product having decided something on your behalf. */}
                          {fromSignup && (
                            <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <Chip tone="ok" icon="check">{q.answer}</Chip>
                              <Meta>from your signup form</Meta>
                            </p>
                          )}

                          {followUp ? (
                            <div className="mt-2 rounded-sm border border-warn-line bg-warn-soft px-3 py-2.5">
                              <p className="text-xs text-ink">
                                <span className="font-semibold">You told us:</span> {q.answer}
                              </p>
                              {/* The state is "answered, and still not
                                  finished". Showing the generic help here read
                                  as advice rather than as a request, so the ask
                                  is stated first and the help sits under it. */}
                              <p className="mt-1.5 text-xs font-medium text-warn">
                                {preparer?.name.split(' ')[0]} needs a little more detail before this
                                can go on your return.
                              </p>
                              {q.helpText && <p className="mt-1 text-xs text-ink-muted">{q.helpText}</p>}
                              <input
                                value={given[q.id] ?? ''}
                                onChange={(e) => answerQuestion(q.id, e.target.value)}
                                disabled={sent}
                                placeholder="Type the detail here…"
                                className="mt-2 w-full rounded-sm border border-line bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-brand disabled:opacity-60"
                              />
                            </div>
                          ) : (
                            <>
                              {q.helpText && !fromSignup && (
                                <p className="mt-1 text-xs text-ink-muted">{q.helpText}</p>
                              )}
                              <div className="mt-2 flex flex-wrap gap-2">
                                {['Yes', 'No', 'Not sure'].map((opt) => (
                                  <button
                                    key={opt}
                                    disabled={sent}
                                    onClick={() => answerQuestion(q.id, opt)}
                                    className={cx(
                                      'min-h-11 min-w-16 rounded-sm border px-4 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                                      // Exact, or the answer's own leading word.
                                      // `startsWith` lit up both No and Not
                                      // sure, because "Not sure" starts with
                                      // "No" — two options selected at once on
                                      // a single-choice control.
                                      isChosen(answer, opt)
                                        ? 'border-brand bg-brand text-white'
                                        : 'border-line bg-surface text-ink-muted hover:border-brand-line',
                                    )}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
        <Meta className="block">
          Answers are held in memory only — reloading the tab restores the seeded state.
        </Meta>
      </div>
    </div>
  );
}
