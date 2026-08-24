'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getUser, returnForClientUser, formatDate, formatMoney, relativeDays } from '@/lib/graph';
import { ClientItem, documentLabel } from '@/lib/work/client';
import { pendingDoc } from '@/lib/seed/onboarding';
import { stepForTask } from '@/lib/work/onboarding';
import { useWork } from '@/lib/work/store';
import { Avatar, Button, Chip, cx, Empty, Meta, Panel, PanelHeader } from '@/components/ds/primitives';
import { Icon } from '@/components/ds/Icon';
import { DocumentRender } from '@/components/docs/DocumentRender';
import { useSession } from '@/components/shell/session';

/* ==================================================================
   Challenge 04 · one place to answer.

   Answering used to mean: messages → find the thread → open the document →
   questionnaire → task list → back. Four surfaces to settle one question, and
   the exact "getting lost" the brief describes.

   This is one view holding the question, the evidence, the answer, and the
   conversation. She never navigates to answer — which is the only version of
   "preserving context" that a client will ever notice.
   ================================================================== */

export default function ClientItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, setReplayFirstRun } = useSession();
  const { clientItems, answerRequest, deferRequest, completeStep, onboarding, stageOf } = useWork();
  const rtn = returnForClientUser(user.id);

  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState(false);
  const [deferring, setDeferring] = useState(false);
  const [done, setDone] = useState(false);

  if (!rtn) return <Empty icon="info" title="No return for this persona" />;
  const items = clientItems(rtn.id, user.id);
  const item = items.find((i) => i.id === id);
  const preparer = getUser(rtn.preparerId);

  // A missing item used to render the "thanks, that's sent" screen, which told
  // the client they had done something they had not.
  if (!item && !done) {
    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-sm text-center">
          <Icon name="check" size={20} className="mx-auto text-ink-subtle" />
          <h2 className="mt-2 text-lg font-semibold text-ink">Nothing needed here</h2>
          <p className="mt-1 text-sm text-ink-muted">
            This has already been dealt with, or it was never yours to answer.
          </p>
          <Button size="md" className="mt-4" icon="arrowLeft" onClick={() => router.push('/client')}>
            Back to your return
          </Button>
        </div>
      </div>
    );
  }

  if (done || !item) {
    // What happens next is the only thing worth saying here, and it is a fact
    // about the account rather than a message we compose: the spine already
    // knows which beat is now current.
    const ob = onboarding(rtn.id);
    const upNext = ob?.current ?? null;
    const signed = stageOf(rtn.id) === 'e-file' || stageOf(rtn.id) === 'filed';
    return (
      <div className="grid h-full place-items-center px-6">
        <div className="max-w-sm text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-ok-soft text-ok">
            <Icon name="check" size={22} />
          </span>
          <h2 className="mt-3 text-xl font-semibold text-ink">
            {signed ? 'Signed. Thank you.' : 'Thanks — that’s sent.'}
          </h2>
          <p className="mt-1.5 text-sm text-ink-muted">
            {signed
              ? `${preparer?.name.split(' ')[0]} will file your return with the IRS and confirm as soon as it is accepted. Nothing else is needed from you.`
              : ob && ob.complete
              ? `That is everything ${preparer?.name.split(' ')[0]} needs. She is starting on your return now.`
              : upNext
                ? `${preparer?.name.split(' ')[0]} has it. Next: ${upNext.title.toLowerCase()}.`
                : `${preparer?.name.split(' ')[0]} has it. You will hear from us if anything else comes up.`}
          </p>
          <Button
            variant="primary" size="md" className="mt-5"
            icon={upNext ? undefined : 'arrowLeft'}
            iconRight={upNext ? 'arrowRight' : undefined}
            onClick={() => router.push(upNext?.href ?? '/client')}
          >
            {upNext ? upNext.cta : 'Back to your return'}
          </Button>
          {upNext && (
            <button onClick={() => router.push('/client')} className="mt-3 block w-full text-xs text-ink-subtle underline hover:text-ink">
              Back to your return
            </button>
          )}
        </div>
      </div>
    );
  }

  // The beat of the onboarding spine this item is, if it is one. An upload is
  // finished by the file arriving, not by anything typed — so the send button
  // waits on the file, and the note stays optional.
  const step = stepForTask(item.id);
  const filed = step?.documentId ? pendingDoc(step.documentId) : null;
  const canSend = item.answerKind === 'choose-document'
    ? !!chosen
    : item.answerKind === 'upload'
      ? uploaded
      // A signature is the action itself; nothing needs typing first.
      : item.answerKind === 'approve'
        ? true
        : text.trim().length > 0;

  function send() {
    if (step) {
      completeStep(rtn!.id, step.key, text);
      setReplayFirstRun(false);
      setDone(true);
      return;
    }
    if (item!.answerKind === 'approve') {
      answerRequest(rtn!.id, item!, { text: text.trim() || 'Signed Form 8879 — authorised for filing.' });
      setReplayFirstRun(false);
      setDone(true);
      return;
    }
    const answer = item!.answerKind === 'choose-document' && chosen
      ? {
          text: text.trim()
            || `I checked with them — ${documentLabel(item!.candidates.find((c) => c.id === chosen)!).toLowerCase()} is the final one.`,
          documentId: chosen,
        }
      : { text: text.trim() };
    answerRequest(rtn!.id, item!, answer);
    setReplayFirstRun(false);
    setDone(true);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        <button onClick={() => router.push('/client')} className="flex items-center gap-1.5 text-xs text-ink-subtle hover:text-brand">
          <Icon name="arrowLeft" size={14} /> Back to your return
        </button>

        {/* ---------------------------------------------- the question */}
        <header>
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tone={item.overdue ? 'warn' : 'neutral'} icon="clock">
              {item.overdue ? `Was due ${relativeDays(item.due)}` : `Due ${relativeDays(item.due)}`}
            </Chip>
            {item.fieldLabel && <Chip tone="neutral" icon="link">{item.fieldLabel}</Chip>}
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink">{item.title}</h1>
        </header>

        {item.detail && (
          <Panel>
            <div className="flex gap-3 px-4 py-3.5">
              <Avatar initials={getUser(item.askedBy)?.initials ?? 'PR'} size={26} tone="brand" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink">
                  {getUser(item.askedBy)?.name}
                  <Meta className="ml-1.5 font-normal">{formatDate(item.askedAt)}</Meta>
                </p>
                <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink">{item.detail}</p>
              </div>
            </div>
          </Panel>
        )}

        {/* ------------------------------------- the answer, in her terms */}
        {item.answerKind === 'choose-document' ? (
          <section>
            <h2 className="text-sm font-semibold text-ink">Which of these is the final one?</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Both came from the same payer. The highlighted figure is the one that differs.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {item.candidates.map((doc) => {
                const picked = chosen === doc.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setChosen(doc.id)}
                    className={cx(
                      'rounded-md border-2 p-3 text-left transition-colors',
                      picked ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-brand-line',
                    )}
                  >
                    <span className="mb-2 flex items-center gap-2">
                      <span className={cx(
                        'grid size-4 place-items-center rounded-full border-2',
                        picked ? 'border-brand bg-brand text-white' : 'border-line-strong',
                      )}>
                        {picked && <Icon name="check" size={14} />}
                      </span>
                      <span className="text-xs font-semibold text-ink">{documentLabel(doc)}</span>
                      <Meta className="ml-auto">Received {formatDate(doc.uploadedAt)}</Meta>
                    </span>
                    <DocumentRender
                      doc={doc}
                      page={1}
                      highlightRegionId={item.candidateRegions[doc.id]}
                      interactive={false}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        ) : item.answerKind === 'approve' ? (
          /* Signing is not answering a question, so it does not get a question's
             controls. What she needs before signing is the figure she is signing
             for — asking someone to authorise a filing without showing them the
             number is how a signature stops meaning anything. */
          <ReturnSummary returnId={rtn.id} />
        ) : item.answerKind === 'upload' ? (
          uploaded && filed ? (
            /* Showing the form back, not a filename.
               A client cannot tell whether "w2-final(2).pdf" was the right file;
               they can tell instantly whether the page in front of them is
               their W-2. This is also the first time the product demonstrates
               it can read — before anybody claims it. */
            <Panel className="ring-ok-line">
              <PanelHeader
                icon="check"
                title="This is what we have"
                subtitle={filed.title}
                actions={
                  <Button variant="ghost" icon="undo" onClick={() => { setUploaded(false); setText(''); }}>
                    Choose a different file
                  </Button>
                }
              />
              <div className="bg-sunken p-4">
                <DocumentRender doc={filed} page={1} interactive={false} />
              </div>
              <div className="border-t border-line px-4 py-2.5">
                <Meta className="block">
                  Simulated — no file leaves your machine, and the form above is rendered from
                  mock data rather than read from an upload.
                </Meta>
              </div>
            </Panel>
          ) : (
            <Panel className="border border-dashed border-line-strong ring-0">
              <div className="px-4 py-8 text-center">
                <Icon name="plus" size={22} className="mx-auto text-ink-subtle" />
                <p className="mt-2 text-sm font-medium text-ink">Drop the document here</p>
                <p className="mt-1 text-xs text-ink-subtle">PDF or a photo is fine — we will read it either way.</p>
                <Button
                  variant="primary" size="md" className="mt-4" icon="plus"
                  onClick={() => { setUploaded(true); setText('Uploaded just now.'); }}
                >
                  Choose a file
                </Button>
                {/* Not every request has a pinned document behind it to show
                    back, so the plain case still has to confirm the file landed. */}
                {uploaded && <p className="mt-2 text-xs text-ok">Ready to send.</p>}
                <Meta className="mt-3 block">Simulated — no file actually leaves your machine.</Meta>
              </div>
            </Panel>
          )
        ) : null}

        {/* ------------------------------------- their words
            An upload is not a question, so it does not get answer controls.
            Offering "Yes / No / I'm not sure" against a document request is the
            interface asking something it does not want to know. */}
        <section>
          <label className="block">
            <span className="text-sm font-semibold text-ink">
              {item.answerKind === 'text' ? 'Your answer'
                : item.answerKind === 'approve' ? 'Anything you want to raise before signing?'
                : 'Anything to add?'}
            </span>
            {/* Yes / No / I'm not sure only where the thing being asked is
                actually a yes-or-no question. "Confirm your mailing address"
                offered them, which is the interface asking something it cannot
                use — and leaves the client wondering what "No" would mean. */}
            {item.answerKind === 'text' && isPolar(item.title) && (
              <span className="mt-1.5 mb-2 flex gap-1.5">
                {['Yes', 'No', 'I’m not sure'].map((quick) => (
                  <button
                    key={quick}
                    onClick={() => setText(quick)}
                    className={cx(
                      'rounded-sm border px-3 py-1.5 text-xs transition-colors',
                      text === quick ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink-muted hover:border-brand-line',
                    )}
                  >
                    {quick}
                  </button>
                ))}
              </span>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={item.answerKind === 'text' ? 3 : 2}
              placeholder={item.answerKind !== 'text' ? 'Optional'
                : isPolar(item.title) ? 'Type your answer…'
                : `Type your ${item.title.toLowerCase().replace(/^(confirm|verify|provide|check)\s+(your\s+)?/, '')}…`}
              className="mt-1.5 w-full resize-none rounded-sm border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand"
            />
          </label>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              variant="primary" size="md"
              icon={item.answerKind === 'approve' ? 'check' : 'arrowRight'}
              disabled={!canSend}
              onClick={send}
            >
              {item.answerKind === 'approve'
                ? 'Sign and authorise filing'
                : `Send to ${preparer?.name.split(' ')[0]}`}
            </Button>
            {/* The honest alternative to silence — which is what actually
                produces overdue requests. */}
            <Button size="md" icon="clock" onClick={() => setDeferring((v) => !v)}>
              I need to check
            </Button>
          </div>

          {deferring && (
            <Panel className="mt-3 ring-warn-line">
              <div className="px-4 py-3">
                <p className="text-xs text-ink">
                  We will tell {preparer?.name.split(' ')[0]} you are on it and move the date, so this
                  stops showing as late.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[3, 7].map((d) => (
                    <Button
                      key={d}
                      onClick={() => {
                        deferRequest(rtn.id, item, `I need to check on this — can I come back to you within ${d} days?`, d);
                        setReplayFirstRun(false);
                        setDone(true);
                      }}
                    >
                      Give me {d} days
                    </Button>
                  ))}
                  <Button variant="ghost" onClick={() => setDeferring(false)}>Cancel</Button>
                </div>
              </div>
            </Panel>
          )}
        </section>

        <ItemConversation item={item} returnId={rtn.id} />
      </div>
    </div>
  );
}

/**
 * Is this a yes-or-no question?
 *
 * Polar questions in English start with an auxiliary or a form of "to be".
 * Everything else — "confirm your address", "provide the receipts" — is a
 * request for a thing, and the answer is that thing.
 */
const POLAR_OPENERS = /^(did|do|does|have|has|had|is|are|was|were|will|would|can|could|should|any)\b/i;
const isPolar = (title: string) => POLAR_OPENERS.test(title.trim());

/**
 * What she is signing for.
 *
 * The same figures her return page shows, on the screen where the signature
 * happens — because "go and read the other tab first" is how people sign things
 * they have not read.
 */
function ReturnSummary({ returnId }: { returnId: string }) {
  const { fields } = useWork();
  const all = fields(returnId);
  const refund = all.find((f) => f.line === '35a')?.value ?? 0;
  const HEADLINE: Record<string, string> = {
    '11': 'Your total income, after adjustments',
    '15': 'The part of it that gets taxed',
    '24': 'Tax owed for the year',
    '33': 'What you have already paid in',
  };

  return (
    <Panel className="ring-ok-line">
      <div className="border-b border-line px-5 py-5">
        <Meta className="font-semibold tracking-wide uppercase">
          {refund >= 0 ? 'Your refund' : 'Amount you owe'}
        </Meta>
        <p className="tnum mt-1 text-3xl font-semibold text-ink">
          {formatMoney(Math.abs(refund))}
        </p>
        <p className="mt-1.5 text-xs text-ink-muted">
          Checked by your preparer and signed off by a second reviewer. These are final figures.
        </p>
      </div>
      <ul>
        {Object.entries(HEADLINE).map(([line, label]) => {
          const f = all.find((x) => x.line === line);
          if (!f) return null;
          return (
            <li key={line} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
              <span className="min-w-0 flex-1 text-sm text-ink">{label}</span>
              <span className="tnum shrink-0 text-sm font-medium text-ink">{formatMoney(f.value ?? 0)}</span>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-line px-4 py-3">
        <Meta className="block">
          Signing authorises us to file this return with the IRS on your behalf. Only you can do
          this — nobody at the firm can sign for you.
        </Meta>
      </div>
    </Panel>
  );
}

/** The history, on the same screen. Not a tab, not a different place. */
function ItemConversation({ item, returnId }: { item: ClientItem; returnId: string }) {
  const { threads } = useWork();
  if (!item.threadId) return null;
  const thread = threads(returnId).find((t) => t.id === item.threadId);
  if (!thread || thread.messages.length <= 1) return null;

  return (
    <Panel>
      <PanelHeader icon="message" title="Everything said about this" subtitle={thread.subject} />
      <div className="space-y-2 px-4 py-3">
        {thread.messages.map((m) => {
          const author = getUser(m.authorId);
          return (
            <div key={m.id} className="flex gap-2.5">
              <Avatar initials={author?.initials ?? '??'} size={22} tone={author?.side === 'client' ? 'client' : 'brand'} />
              <div className="min-w-0 flex-1 rounded-sm border border-line bg-raised px-2.5 py-2">
                <p className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-ink">{author?.name}</span>
                  <Meta className="ml-auto">{formatDate(m.createdAt)}</Meta>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink">{m.body}</p>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
