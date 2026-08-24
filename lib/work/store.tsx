'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Derivation, DerivationInput, ReturnField, SourceDocument, Stage, STAGES, Task, Thread,
  ValueState, ref,
} from '@/lib/types';
import {
  clientContactFor, dependentsOf, derivationsFor, deriveStatus, documentsFor, fieldsFor,
  approvalCount, getDocument, getInsight, getReturn, getUser, questionsFor, rankQueue,
  returnsForPreparer, tasksFor, threadsFor, traceField,
} from '@/lib/graph';
import { getDocumentPages } from '@/lib/seed/documents';
import {
  OWEN_NOTES, PRIYA_REPLIES, STEPS, STEP_ORDER, StepKey, WELCOME_THREAD_ID,
  pendingDoc, taskForStep,
} from '@/lib/seed/onboarding';
import { daysFromToday, TODAY } from '@/lib/seed/rng';
import {
  Exception, ExceptionSummary, NextAction, Resolution, WorkState,
  ClientAnswer, RerunRecord, ThreadAppend,
  emptyWork, exceptionKind, isCleared, isExceptionField, isWaiting, taxMFJ,
} from './model';
import { ReviewSummary, reviewFor } from './review';
import { ClientItem, clientOpenItems } from './client';
import { Onboarding, onboardingFor } from './onboarding';
import { useSession } from '@/components/shell/session';

const STORAGE_KEY = 'meridian.work.v3';
const parseMoney = (raw: string) => Number(raw.replace(/[^0-9.-]/g, '')) || 0;

type WorkContextValue = {
  work: WorkState;
  /**
   * Whether this session's work has been read back from storage yet.
   *
   * Anything that takes a ONE-TIME reading of the world has to wait for this.
   * Today's plan is the case that made it necessary: captured before the read
   * lands, it records the seeded state as "what was on my plate this morning",
   * and every return the session had already moved then looks like it arrived
   * in the last millisecond.
   */
  ready: boolean;
  accept: (returnId: string, fieldId: string, value?: number | null) => void;
  correct: (returnId: string, fieldId: string, next: number) => void;
  escalate: (returnId: string, fieldId: string, toUserId: string) => void;
  ask: (returnId: string, fieldId: string, question: string, dueInDays: number) => void;
  /** Bump an existing question rather than raising a second one. */
  chase: (returnId: string, fieldId: string, note: string) => void;
  /** Settle a line without the client's answer, withdrawing the question. */
  decideAnyway: (returnId: string, fieldId: string, value: number | null) => void;
  rerun: (returnId: string, fieldId: string) => void;
  recomputeLine: (returnId: string, fieldId: string) => void;
  undo: (returnId: string, fieldId: string) => void;
  advance: (returnId: string, to: Stage) => void;
  resetWork: () => void;

  /* -------- the reviewer's side -------- */
  /** The lines a person touched — the reviewer's unit of work. */
  review: (returnId: string) => ReviewSummary;
  /** Whether the viewer is reviewing this return rather than preparing it. */
  isReviewing: (returnId: string) => boolean;
  /** Sign one line off. A decision — it settles the line. */
  approveLine: (returnId: string, fieldId: string, note?: string) => void;
  /** Send one line back with a reason. A fact — it reopens the line for the preparer. */
  queryLine: (returnId: string, fieldId: string, note: string) => void;
  /** Everything signed off — hand the return to the client for signature. */
  releaseToClient: (returnId: string) => void;
  /** The last gate. Only from e-file, and only for staff who may. */
  transmit: (returnId: string) => void;
  /** Lines on this return escalated to the viewer by name. */
  escalatedToMe: (returnId: string) => number;
  /** Demo control: put a return in front of its reviewer, work already done. */
  handToReviewer: (returnId: string) => void;
  canSendToReview: (returnId: string) => { allowed: boolean; reason: string };
  fields: (returnId: string) => ReturnField[];
  exceptions: (returnId: string) => ExceptionSummary;
  exceptionCounts: (returnId: string) => { open: number; waiting: number; pending: number; cleared: number; total: number };
  openRequestFor: (returnId: string, fieldId: string) => { thread: Thread; requestId: string; due: string } | null;
  /** The single definition of what a client owes us. */
  clientItems: (returnId: string, clientUserId: string) => ClientItem[];
  /** What the client said about this line, once they have said it. */
  clientAnswerFor: (returnId: string, fieldId: string) => { answer: ClientAnswer; thread: Thread } | null;
  /** The client's answer — a fact she contributes, not a decision about the line. */
  answerRequest: (returnId: string, item: ClientItem, answer: { text: string; documentId?: string }) => void;
  /** "I need to check" — an honest move that is not silence. */
  deferRequest: (returnId: string, item: ClientItem, note: string, days: number) => void;
  threads: (returnId: string) => Thread[];
  tasks: (returnId: string) => Task[];
  /** Seeded documents plus anything the client has since put on file. */
  documents: (returnId: string) => SourceDocument[];
  /** Where a new client is up to. Null for everyone else. */
  onboarding: (returnId: string) => Onboarding | null;
  /** Finish an onboarding beat: file the document, reply, raise the next one. */
  completeStep: (returnId: string, key: StepKey, note?: string) => void;
  /** Record one questionnaire answer. */
  answerQuestion: (questionId: string, answer: string) => void;
  /** Put the whole questionnaire in front of the preparer. */
  sendQuestionnaire: (returnId: string) => void;
  /** Whether they have already sent it. */
  questionnaireSent: (returnId: string) => boolean;
  /** Put a new client back at their first login. */
  restartOnboarding: (returnId: string) => void;
  stageOf: (returnId: string) => Stage;
  status: (returnId: string) => ReturnType<typeof deriveStatus>;
  nextAction: (returnId: string) => NextAction;
  upNextFor: (userId: string, excludeReturnId: string) => ReturnType<typeof rankQueue>[number] | null;
};

const WorkContext = createContext<WorkContextValue | null>(null);

export function WorkProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [work, setWork] = useState<WorkState>(emptyWork);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (raw) setWork({ ...emptyWork, ...JSON.parse(raw) });
      } catch { /* fine */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Gated on `hydrated`: without it the save fires on mount with the empty
  // initial state and wipes the stored session before the read happens.
  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(work)); } catch { /* fine */ }
  }, [work, hydrated]);

  const now = TODAY.toISOString();
  const logEvent = useCallback((returnId: string, summary: string) => ({
    id: `ev_${returnId}_${Math.random().toString(36).slice(2, 8)}`,
    returnId, at: TODAY.toISOString(), summary, actorId: user.id,
  }), [user.id]);

  const value = useMemo<WorkContextValue>(() => {
    const stageOf = (returnId: string): Stage =>
      work.stages[returnId] ?? getReturn(returnId)?.stage ?? 'intake';

    /* ============================================================ *
     * Amended sources
     *
     * Once a document has been re-extracted anywhere on the return, every
     * figure drawn from the document it replaced should read the new value —
     * otherwise two lines cite the same box and disagree.
     * ============================================================ */

    const amendedFor = (returnId: string) => {
      const map = new Map<string, string>();
      for (const r of Object.values(work.reruns)) {
        if (r.kind !== 'rerun' || !r.documentId) continue;
        for (const d of documentsFor(returnId)) {
          if (d.supersededByDocumentId === r.documentId) map.set(d.id, r.documentId);
        }
      }
      return map;
    };

    const currentExtractionValue = (input: DerivationInput, amended: Map<string, string>): number => {
      if (input.kind !== 'extraction') return input.value;
      const amendedId = amended.get(input.documentId);
      if (!amendedId) return input.value;
      const doc = getDocument(amendedId);
      if (!doc) return input.value;
      const slug = input.regionId.split('_').slice(3).join('_');
      const region = getDocumentPages(doc).flatMap((p) => p.regions).find((r) => r.id.endsWith(`_${slug}`));
      return region ? parseMoney(region.rawValue) : input.value;
    };

    const recomputeValue = (returnId: string, fieldId: string, valueOf: (id: string) => number): number | null => {
      const d = derivationsFor(returnId).find((x) => x.fieldId === fieldId);
      if (!d?.recomputeRule) return null;
      if (d.recomputeRule.kind === 'taxTable') return taxMFJ(valueOf(d.recomputeRule.fromFieldId));
      const amended = amendedFor(returnId);
      const base = d.inputs
        .filter((i) => i.kind === 'extraction')
        .reduce((sum, i) => sum + currentExtractionValue(i, amended), 0);
      return d.recomputeRule.kind === 'scale'
        ? Math.round(base * d.recomputeRule.factor)
        : Math.round(base);
    };

    /* ============================================================ *
     * Fields — resolutions applied, then derived lines re-totalled.
     *
     * A total that adds up its own inputs needs no human to press a button, so
     * derived lines cascade silently. Anything carrying judgement is flagged
     * instead, never moved: line 13 is held by a reviewer, and it must not
     * change underneath him.
     * ============================================================ */

    const derivedValue = (d: Derivation, valueOf: (id: string) => number): number | null => {
      if (d.recomputeRule?.kind === 'taxTable') return taxMFJ(valueOf(d.recomputeRule.fromFieldId));
      if (!d.inputs.length || !d.inputs.every((i) => i.kind === 'field')) return null;
      return Math.round(d.inputs.reduce((sum, i) => {
        if (i.kind !== 'field') return sum;
        // The authored value carries the sign; the live field carries the magnitude.
        return sum + (i.value < 0 ? -1 : 1) * valueOf(i.fieldId);
      }, 0));
    };

    const fields = (returnId: string): ReturnField[] => {
      const base = fieldsFor(returnId);
      const derivations = derivationsFor(returnId);
      const out = base.map((f) => {
        const needsRecompute = work.recompute.includes(f.id);
        const rr = work.reruns[f.id];
        // The re-extracted figure is the new baseline; a decision then sits on top.
        let value = f.value;
        let state = f.state;
        if (rr) {
          value = rr.to;
          if (rr.kind === 'rerun') state = 'ai-unverified' as ValueState;
        }
        const r = work.resolutions[f.id];
        if (r?.kind === 'accepted') { value = r.value ?? value; state = 'ai-verified' as ValueState; }
        if (r?.kind === 'corrected') { value = r.value; state = 'overridden' as ValueState; }
        return { ...f, value, state, needsRecompute };
      });

      // Single forward pass: FORM_1040 order is topological, so a line's inputs
      // are always settled before it is reached.
      const byId = new Map(out.map((f) => [f.id, f]));
      const valueOf = (id: string) => byId.get(id)?.value ?? 0;
      for (const f of out) {
        if (f.state !== 'derived') continue;
        const d = derivations.find((x) => x.fieldId === f.id);
        if (!d) continue;
        const next = derivedValue(d, valueOf);
        if (next !== null && next !== f.value) byId.set(f.id, { ...f, value: next });
      }
      const settled = out.map((f) => byId.get(f.id) ?? f);

      // Once a return is filed nothing on it is editable, approvable or
      // correctable ever again. `locked` has existed in the affordance system
      // since the first day and was the one state no workflow could reach.
      if (stageOf(returnId) === 'filed') {
        const on = getReturn(returnId)?.filedAt;
        return settled.map((f) => ({
          ...f,
          state: 'locked' as ValueState,
          lockedReason: `Locked — this return was filed${on ? ` on ${new Date(on).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : ''}. Filed figures cannot be changed; an amendment is a new return.`,
        }));
      }
      return settled;
    };

    /* ============================================================ *
     * Threads and tasks — seeded world plus this session's work.
     * ============================================================ */

    const mergeThread = (t: Thread): Thread => {
      const appends = work.threadAppends[t.id] ?? [];
      const touched = t.requests.some((r) =>
        work.withdrawnRequests.includes(r.id) || work.resolvedRequests.includes(r.id)
        || work.clientAnswers[r.id] || work.dueOverrides[r.id]);
      if (!appends.length && !touched) return t;
      return {
        ...t,
        messages: [...t.messages, ...appends.map((a) => ({ ...a, threadId: t.id }))],
        requests: t.requests.map((r) => {
          if (work.withdrawnRequests.includes(r.id)) {
            return { ...r, status: 'rejected' as const, fulfilledNote: 'Withdrawn — the line was decided without an answer' };
          }
          if (work.resolvedRequests.includes(r.id)) {
            return { ...r, status: 'fulfilled' as const, fulfilledNote: 'Done before the return went to review' };
          }
          const answer = work.clientAnswers[r.id];
          if (answer) {
            return { ...r, status: 'fulfilled' as const, fulfilledNote: answer.text.slice(0, 120) };
          }
          const due = work.dueOverrides[r.id];
          return due ? { ...r, dueDate: due } : r;
        }),
        updatedAt: appends.length ? appends[appends.length - 1].createdAt : t.updatedAt,
      };
    };

    const threads = (returnId: string): Thread[] =>
      [...threadsFor(returnId), ...work.threads.filter((t) => t.returnId === returnId)]
        .map(mergeThread)
        .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));

    const tasks = (returnId: string): Task[] =>
      [...tasksFor(returnId), ...work.tasks.filter((t) => t.returnId === returnId)]
        .map((t) => work.completedTasks.includes(t.id) ? { ...t, status: 'done' as const } : t);

    /**
     * A document joins the return when it is uploaded, not before. That is why
     * the client's document list can honestly say "we still need this" about
     * the ones that are not here yet — they genuinely are not in the world.
     */
    const documents = (returnId: string): SourceDocument[] => {
      const uploaded = work.uploads
        .map(pendingDoc)
        .filter((d): d is SourceDocument => !!d && d.returnId === returnId);
      return [...documentsFor(returnId), ...uploaded]
        .sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt));
    };

    /* ============================================================ *
     * An exception can already be out with the client before you arrive.
     *
     * The seeded world has a question about line 3a that went overdue four days
     * ago. Offering "Ask Carla" there would be asking twice; the queue has to
     * read the history it is already showing.
     * ============================================================ */

    const openRequestFor = (returnId: string, fieldId: string) => {
      const trace = traceField(returnId, fieldId);
      const docIds = new Set((trace?.steps ?? []).map((s) => s.document?.id).filter(Boolean) as string[]);
      for (const t of threads(returnId)) {
        const anchored = (t.anchor.type === 'field' && t.anchor.id === fieldId)
          || (t.anchor.type === 'document' && docIds.has(t.anchor.id));
        if (!anchored) continue;
        const req = t.requests.find((r) => r.status === 'open' && getUser(r.ownerId)?.side === 'client');
        if (req) return { thread: t, requestId: req.id, due: req.dueDate };
      }
      return null;
    };

    const exceptions = (returnId: string): ExceptionSummary => {
      const all: Exception[] = [];
      const list = fields(returnId);
      for (const field of list) {
        const base = fieldsFor(returnId).find((f) => f.id === field.id)!;
        let resolution = work.resolutions[field.id] ?? null;
        if (!isExceptionField(base, work) && !resolution) continue;

        // Derived, not stored: a pre-existing client question parks the line.
        if (!resolution) {
          const outstanding = openRequestFor(returnId, field.id);
          if (outstanding) {
            resolution = {
              kind: 'asked',
              threadId: outstanding.thread.id,
              requestId: outstanding.requestId,
              taskId: '',
              question: outstanding.thread.subject,
              due: outstanding.due,
              by: getReturn(returnId)?.preparerId ?? user.id,
              at: outstanding.thread.messages[0]?.createdAt ?? now,
            };
          }
        }

        const trace = traceField(returnId, field.id);
        const rerun = work.reruns[field.id] ?? null;
        const kind = trace?.derivation?.staleSince && !rerun
          ? ('stale' as const)
          : work.recompute.includes(field.id)
            ? ('recompute' as const)
            : exceptionKind(base, work);

        all.push({
          field,
          insight: field.insightId ? getInsight(returnId, field.insightId) : null,
          trace,
          kind,
          resolution,
          rerun,
          open: !resolution,
        });
      }
      const cleared = all.filter((e) => isCleared(e.resolution));
      const waiting = all.filter((e) => isWaiting(e.resolution));
      const open = all.filter((e) => e.open);
      const pending = all.filter((e) => !isCleared(e.resolution));
      return {
        all, open, waiting, pending, cleared,
        total: all.length,
        linesTotal: list.length,
        linesCleared: list.length - open.length,
      };
    };

    const exceptionCounts = (returnId: string) => {
      const s = exceptions(returnId);
      return {
        open: s.open.length, waiting: s.waiting.length,
        pending: s.pending.length, cleared: s.cleared.length, total: s.total,
      };
    };

    const status = (returnId: string) =>
      deriveStatus(returnId, { tasks: tasks(returnId), stage: work.stages[returnId] });

    /* ============================================================ *
     * The reviewer's view of the same return.
     * ============================================================ */

    const isReviewing = (returnId: string) => {
      const rtn = getReturn(returnId);
      // Preparing beats reviewing: nobody reviews their own preparation, and
      // `can('review-return')` already refuses a return you own.
      return !!rtn && rtn.reviewerId === user.id && rtn.preparerId !== user.id;
    };

    const review = (returnId: string): ReviewSummary => {
      const answered = new Set<string>();
      for (const f of fieldsFor(returnId)) {
        const trace = traceField(returnId, f.id);
        const docIds = new Set((trace?.steps ?? []).map((s) => s.document?.id).filter(Boolean) as string[]);
        for (const t of threads(returnId)) {
          const anchored = (t.anchor.type === 'field' && t.anchor.id === f.id)
            || (t.anchor.type === 'document' && docIds.has(t.anchor.id));
          if (anchored && t.requests.some((r) => work.clientAnswers[r.id])) answered.add(f.id);
        }
      }
      return reviewFor(fields(returnId), work, { clientAnsweredFieldIds: answered }, {
        insight: (fieldId) => {
          const f = fieldsFor(returnId).find((x) => x.id === fieldId);
          return f?.insightId ? getInsight(returnId, f.insightId) : null;
        },
        trace: (fieldId) => traceField(returnId, fieldId),
        supersededValue: (fieldId) =>
          derivationsFor(returnId).find((d) => d.fieldId === fieldId)?.supersededValue ?? null,
      });
    };

    /**
     * What should THIS person do next on this return?
     *
     * Viewer-relative, because "with the reviewer" is a blocker to the preparer
     * and the job itself to the reviewer. Writing it from one point of view is
     * what made a review manager's dashboard read "0 returns" while thirty-one
     * sat in his queue.
     */
    const nextAction = (returnId: string): NextAction => {
      const stage = stageOf(returnId);
      const rtn = getReturn(returnId);
      const ex = exceptionCounts(returnId);
      const st = status(returnId);

      if (stage === 'filed') return { label: 'Filed', kind: 'done' };
      if (rtn?.snoozedUntil) return { label: 'Snoozed', kind: 'snoozed' };

      if (isReviewing(returnId)) {
        if (stage === 'internal-review') {
          const r = review(returnId);
          if (r.outstanding.length > 0) {
            return {
              label: `Review ${r.outstanding.length} changed line${r.outstanding.length === 1 ? '' : 's'}`,
              detail: `${r.untouched} lines untouched`,
              kind: 'work',
              size: r.outstanding.length,
            };
          }
          return r.queried.length > 0
            ? { label: `${r.queried.length} sent back`, detail: getUser(rtn!.preparerId)?.name, kind: 'blocked' }
            : { label: 'Release for signature', kind: 'ready' };
        }
        if (stage === 'e-file') return { label: 'Transmit to the IRS', kind: 'ready' };
        if (stage === 'client-signoff') return { label: 'Waiting on the client’s signature', kind: 'blocked' };
        return { label: `With ${getUser(rtn!.preparerId)?.name.split(' ')[0] ?? 'the preparer'}`, kind: 'blocked' };
      }

      if (stage === 'internal-review') return { label: 'With the reviewer', detail: st?.owner?.name, kind: 'blocked' };
      if (stage === 'client-signoff') return { label: 'Waiting on client sign-off', kind: 'blocked' };
      if (stage === 'e-file') return { label: 'Queued for e-file', kind: 'blocked' };

      // Everything unsettled counts, including lines parked with the client —
      // chasing one is still an action, and it keeps this number in step with
      // the "8 exceptions to clear" the priority score is built on.
      if (ex.pending > 0) {
        return {
          label: `Clear ${ex.pending} exception${ex.pending === 1 ? '' : 's'}`,
          detail: ex.cleared ? `${ex.cleared} already cleared` : undefined,
          kind: 'work',
          size: ex.pending,
        };
      }
      if (ex.waiting > 0) {
        return {
          label: `Waiting on ${clientContactFor(returnId)?.name.split(' ')[0] ?? 'the client'}`,
          detail: `${ex.waiting} question${ex.waiting === 1 ? '' : 's'} outstanding`,
          kind: 'blocked',
        };
      }
      const clientBlockers = (st?.blockers ?? []).filter((t) => t.ownerSide === 'client');
      if (clientBlockers.length) {
        return {
          label: `Waiting on ${getUser(clientBlockers[0].ownerId)?.name.split(' ')[0] ?? 'the client'}`,
          detail: clientBlockers[0].title,
          kind: 'blocked',
        };
      }
      if (stage === 'intake' || stage === 'documents') return { label: 'Collecting documents', kind: 'blocked' };
      return { label: 'Ready to send to review', kind: 'ready' };
    };

    const resolve = (returnId: string, fieldId: string, resolution: Resolution, summary: string) =>
      setWork((w) => ({
        ...w,
        resolutions: { ...w.resolutions, [fieldId]: resolution },
        events: [...w.events, logEvent(returnId, summary)],
      }));

    const lineOf = (returnId: string, fieldId: string) =>
      fieldsFor(returnId).find((f) => f.id === fieldId)?.line ?? fieldId;

    /* ============================================================ *
     * Onboarding — one beat finishing is what raises the next.
     *
     * The step does four things at once because they are one event: the
     * document goes on file, the task closes, the thread gets both halves of
     * the exchange, and the next task is raised. Splitting them across four
     * calls is how a client ends up with a closed task and a preparer who was
     * never told.
     * ============================================================ */

    const completeStep = (returnId: string, key: StepKey, note?: string) => {
      const spec = STEPS[key];
      const nextKey = STEP_ORDER[STEP_ORDER.indexOf(key) + 1] as StepKey | undefined;
      const suffix = Math.random().toString(36).slice(2, 8);
      const said = note?.trim() || OWEN_NOTES[key];
      const reply = PRIYA_REPLIES[key];
      const appends = [
        { id: `ob_${key}_c_${suffix}`, authorId: user.id, body: said, createdAt: now, visibility: 'shared' as const },
        ...(reply
          ? [{ id: `ob_${key}_p_${suffix}`, authorId: 'u_priya', body: reply, createdAt: now, visibility: 'shared' as const }]
          : []),
      ];

      setWork((w) => ({
        ...w,
        uploads: spec.documentId ? [...new Set([...w.uploads, spec.documentId])] : w.uploads,
        completedTasks: [...new Set([...w.completedTasks, spec.taskId])],
        tasks: nextKey && !w.tasks.some((t) => t.id === STEPS[nextKey].taskId)
          ? [...w.tasks, taskForStep(nextKey)]
          : w.tasks,
        threadAppends: {
          ...w.threadAppends,
          [WELCOME_THREAD_ID]: [...(w.threadAppends[WELCOME_THREAD_ID] ?? []), ...appends],
        },
        // The last beat is what actually starts preparation. Nothing else in
        // the product needs to be told; every surface reads the stage.
        stages: { ...w.stages, [returnId]: (nextKey ? 'documents' : 'preparation') as Stage },
        events: [
          ...w.events,
          logEvent(returnId, spec.documentId ? `${spec.title} — received` : `${spec.title} — completed`),
          ...(nextKey ? [] : [logEvent(returnId, 'Everything requested is in — preparation started')]),
        ],
      }));
    };

    return {
      work,
      ready: hydrated,
      stageOf, fields, exceptions, exceptionCounts, openRequestFor, threads, tasks, documents,
      status, nextAction, completeStep,

      onboarding: (returnId) => onboardingFor(returnId, tasks(returnId)),

      /**
       * A questionnaire that arrived fully answered was sent before you got
       * here — nobody answers twelve questions and then walks away without
       * pressing the button. Deriving it from the seeded state is what stops a
       * client's home reading "nothing needed from you" while the questions tab
       * one click away still offers to send something.
       *
       * Owen's is genuinely unfinished, so his still needs sending.
       */
      questionnaireSent: (returnId) => {
        const ob = onboardingFor(returnId, tasks(returnId));
        if (ob) return ob.steps.find((st) => st.key === 'questions')?.state === 'done';
        if (work.questionnaireSent.includes(returnId)) return true;
        const qs = questionsFor(returnId);
        return qs.length > 0 && qs.every((q) => q.state === 'answered');
      },

      answerQuestion: (questionId, answer) =>
        setWork((w) => ({ ...w, questionAnswers: { ...w.questionAnswers, [questionId]: answer } })),

      /**
       * Sending is the ending every questionnaire needs.
       *
       * For a new client it is a beat of the onboarding spine and raises the
       * next request. For everyone else it is still a deliberate act with a
       * confirmation — a form that records answers and then says nothing leaves
       * the client unsure whether they are finished and the preparer unsure
       * whether to wait.
       */
      sendQuestionnaire: (returnId) => {
        if (onboardingFor(returnId, tasks(returnId))) {
          completeStep(returnId, 'questions');
          return;
        }
        setWork((w) => ({
          ...w,
          questionnaireSent: [...new Set([...w.questionnaireSent, returnId])],
          events: [...w.events, logEvent(returnId, 'Questionnaire answers sent')],
        }));
      },

      /**
       * Replaying the first run has to put the account back, not just re-show
       * the screen. A "replay" that leaves three closed tasks behind is a
       * screenshot, not a demo.
       */
      restartOnboarding: (returnId) => {
        const stepTaskIds = new Set(STEP_ORDER.map((k) => STEPS[k].taskId));
        const questionIds = new Set(questionsFor(returnId).map((q) => q.id));
        setWork((w) => ({
          ...w,
          uploads: w.uploads.filter((id) => !pendingDoc(id)),
          questionAnswers: Object.fromEntries(
            Object.entries(w.questionAnswers).filter(([id]) => !questionIds.has(id)),
          ),
          completedTasks: w.completedTasks.filter((id) => !stepTaskIds.has(id)),
          tasks: w.tasks.filter((t) => !stepTaskIds.has(t.id)),
          threadAppends: { ...w.threadAppends, [WELCOME_THREAD_ID]: [] },
          stages: Object.fromEntries(Object.entries(w.stages).filter(([id]) => id !== returnId)),
          events: w.events.filter((e) => e.returnId !== returnId),
        }));
      },

      clientItems: (returnId, clientUserId) =>
        clientOpenItems(returnId, clientUserId, threads(returnId), tasks(returnId), work.dueOverrides),

      /**
       * The answer comes back as evidence attached to the line, not as a
       * decision about it. The preparer still enters the number — which is
       * exactly why the exception re-opens rather than clearing itself.
       */
      clientAnswerFor: (returnId, fieldId) => {
        const trace = traceField(returnId, fieldId);
        const docIds = new Set((trace?.steps ?? []).map((s) => s.document?.id).filter(Boolean) as string[]);
        for (const t of threads(returnId)) {
          const anchored = (t.anchor.type === 'field' && t.anchor.id === fieldId)
            || (t.anchor.type === 'document' && docIds.has(t.anchor.id));
          if (!anchored) continue;
          for (const r of t.requests) {
            const answer = work.clientAnswers[r.id];
            if (answer) return { answer, thread: t };
          }
        }
        return null;
      },

      /**
       * Answering fulfils the request — and because a preparer's exception is
       * *derived* from having an open client request, the line un-parks itself
       * on the firm's side with no second piece of state to keep in step.
       *
       * It does not clear the exception. Her answer is evidence; entering the
       * number is still the preparer's call.
       */
      answerRequest: (returnId, item, answer) => {
        const reply = {
          id: `ans_${Math.random().toString(36).slice(2, 8)}`,
          authorId: user.id, body: answer.text, createdAt: now, visibility: 'shared' as const,
        };
        const closing = tasks(returnId)
          .filter((t) => t.status === 'open' && t.ownerSide === 'client'
            && (t.id === item.id
              || (item.threadId && t.anchor.type === 'thread' && t.anchor.id === item.threadId)
              || (item.anchor?.type === 'document' && t.anchor.type === 'document' && t.anchor.id === item.anchor.id)))
          .map((t) => t.id);

        // A first upload is what actually moves a return out of Intake. Owen's
        // first run used to end by flipping a flag; now it ends by changing the
        // return, which is what the firm's side is reading anyway.
        const leavingIntake = stageOf(returnId) === 'intake';
        // And a signature is what moves it out of sign-off. Same rule at the
        // other end of the lifecycle: the client's action changes the return.
        const signing = stageOf(returnId) === 'client-signoff' && item.answerKind === 'approve';

        setWork((w) => ({
          ...w,
          stages: leavingIntake
            ? { ...w.stages, [returnId]: 'documents' as Stage }
            : signing ? { ...w.stages, [returnId]: 'e-file' as Stage }
            : w.stages,
          clientAnswers: item.kind === 'request'
            ? { ...w.clientAnswers, [item.id]: { requestId: item.id, text: answer.text, documentId: answer.documentId, by: user.id, at: now } }
            : w.clientAnswers,
          threadAppends: item.threadId
            ? { ...w.threadAppends, [item.threadId]: [...(w.threadAppends[item.threadId] ?? []), reply] }
            : w.threadAppends,
          completedTasks: [...new Set([...w.completedTasks, ...closing])],
          events: [
            ...w.events,
            logEvent(returnId, `${getUser(user.id)?.name.split(' ')[0]} answered: ${item.title}`),
            ...(leavingIntake ? [logEvent(returnId, 'Document collection started')] : []),
            ...(signing ? [logEvent(returnId, 'Form 8879 signed — queued for e-file')] : []),
          ],
        }));
      },

      deferRequest: (returnId, item, note, days) => {
        const reply = {
          id: `def_${Math.random().toString(36).slice(2, 8)}`,
          authorId: user.id, body: note, createdAt: now, visibility: 'shared' as const,
        };
        setWork((w) => ({
          ...w,
          dueOverrides: { ...w.dueOverrides, [item.id]: daysFromToday(days) },
          threadAppends: item.threadId
            ? { ...w.threadAppends, [item.threadId]: [...(w.threadAppends[item.threadId] ?? []), reply] }
            : w.threadAppends,
          events: [...w.events, logEvent(returnId, `${getUser(user.id)?.name.split(' ')[0]} asked for more time on: ${item.title}`)],
        }));
      },
      canSendToReview: (returnId) => {
        const ex = exceptions(returnId);
        if (ex.open.length > 0) {
          return { allowed: false, reason: `${ex.open.length} exception${ex.open.length === 1 ? '' : 's'} still need a decision.` };
        }
        if (ex.waiting.length > 0) {
          const who = clientContactFor(returnId)?.name.split(' ')[0] ?? 'the client';
          return {
            allowed: false,
            reason: `${ex.waiting.length} question${ex.waiting.length === 1 ? ' is' : 's are'} still with ${who}. A reviewer cannot sign off on figures that may still change.`,
          };
        }
        return { allowed: true, reason: '' };
      },

      upNextFor: (userId, excludeReturnId) => {
        const mine = rankQueue(returnsForPreparer(userId).filter((r) => r.id !== excludeReturnId));
        return mine.find((r) => nextAction(r.rtn.id).kind === 'work') ?? null;
      },

      accept: (returnId, fieldId, value) => {
        const current = fields(returnId).find((f) => f.id === fieldId);
        resolve(returnId, fieldId,
          { kind: 'accepted', value: value ?? current?.value ?? null, by: user.id, at: now },
          `Verified line ${lineOf(returnId, fieldId)}`);
      },

      correct: (returnId, fieldId, next) => {
        const current = fields(returnId).find((f) => f.id === fieldId);
        // Only judgement-bearing dependents are flagged. Derived totals re-run
        // themselves, so flagging them would be busywork dressed as rigour.
        const deps = dependentsOf(returnId, fieldId)
          .filter((d) => d.state === 'ai-unverified' || d.state === 'needs-approval' || d.state === 'conflict')
          .map((d) => d.id);
        setWork((w) => ({
          ...w,
          resolutions: {
            ...w.resolutions,
            [fieldId]: { kind: 'corrected', value: next, from: current?.value ?? null, by: user.id, at: now },
          },
          recompute: [...new Set([...w.recompute, ...deps])],
          events: [...w.events, logEvent(returnId, `Corrected line ${lineOf(returnId, fieldId)}`)],
        }));
      },

      escalate: (returnId, fieldId, toUserId) =>
        resolve(returnId, fieldId,
          { kind: 'escalated', to: toUserId, by: user.id, at: now },
          `Sent line ${lineOf(returnId, fieldId)} to ${getUser(toUserId)?.name} for approval`),

      ask: (returnId, fieldId, question, dueInDays) => {
        const f = fieldsFor(returnId).find((x) => x.id === fieldId);
        const trace = traceField(returnId, fieldId);
        const sourceDoc = trace?.steps.find((s) => s.document)?.document ?? null;
        const client = clientContactFor(returnId);
        if (!client) return;

        const suffix = Math.random().toString(36).slice(2, 7);
        const threadId = `th_live_${suffix}`;
        const requestId = `${threadId}_rq`;
        const taskId = `t_live_${suffix}`;
        const due = daysFromToday(dueInDays);

        const thread: Thread = {
          id: threadId, returnId,
          anchor: sourceDoc ? ref('document', sourceDoc.id) : ref('field', fieldId),
          subject: `Line ${f?.line}: ${f?.label ?? 'question'}`,
          visibility: 'shared',
          participantIds: [user.id, client.id],
          messages: [{ id: `${threadId}_m0`, threadId, authorId: user.id, body: question, createdAt: now, visibility: 'shared' }],
          requests: [{
            id: requestId, threadId, kind: 'answer',
            prompt: question.split('\n')[0].slice(0, 90),
            ownerId: client.id, dueDate: due, status: 'open',
          }],
          updatedAt: now, resolved: false,
        };
        const task: Task = {
          id: taskId, returnId,
          title: `Answer: line ${f?.line} — ${f?.label ?? ''}`.slice(0, 80),
          ownerId: client.id, ownerSide: 'client',
          dueDate: due, status: 'open', blocking: true,
          anchor: ref('thread', threadId), createdAt: now,
        };

        setWork((w) => ({
          ...w,
          resolutions: {
            ...w.resolutions,
            [fieldId]: { kind: 'asked', threadId, requestId, taskId, question, due, by: user.id, at: now },
          },
          threads: [...w.threads, thread],
          tasks: [...w.tasks, task],
          events: [...w.events, logEvent(returnId, `Asked ${client.name.split(' ')[0]} about line ${f?.line}`)],
        }));
      },

      /** A second question would fragment the thread. A reminder keeps it whole. */
      chase: (returnId, fieldId, note) => {
        const outstanding = openRequestFor(returnId, fieldId);
        if (!outstanding) return;
        const append = {
          id: `app_${Math.random().toString(36).slice(2, 8)}`,
          authorId: user.id, body: note, createdAt: now, visibility: 'shared' as const,
        };
        setWork((w) => ({
          ...w,
          threadAppends: {
            ...w.threadAppends,
            [outstanding.thread.id]: [...(w.threadAppends[outstanding.thread.id] ?? []), append],
          },
          events: [...w.events, logEvent(returnId, `Chased the open question on line ${lineOf(returnId, fieldId)}`)],
        }));
      },

      decideAnyway: (returnId, fieldId, value) => {
        const outstanding = openRequestFor(returnId, fieldId);
        const line = lineOf(returnId, fieldId);
        const note = {
          id: `app_${Math.random().toString(36).slice(2, 8)}`,
          authorId: user.id,
          body: `Line ${line} has been settled without waiting for this answer, so it is no longer holding the return up. Still worth confirming when you get a chance.`,
          createdAt: now, visibility: 'shared' as const,
        };
        setWork((w) => ({
          ...w,
          resolutions: { ...w.resolutions, [fieldId]: { kind: 'accepted', value, by: user.id, at: now } },
          withdrawnRequests: outstanding ? [...w.withdrawnRequests, outstanding.requestId] : w.withdrawnRequests,
          threadAppends: outstanding
            ? { ...w.threadAppends, [outstanding.thread.id]: [...(w.threadAppends[outstanding.thread.id] ?? []), note] }
            : w.threadAppends,
          completedTasks: outstanding
            ? [...w.completedTasks, ...tasks(returnId)
                .filter((t) => t.status === 'open' && t.ownerSide === 'client'
                  && ((t.anchor.type === 'thread' && t.anchor.id === outstanding.thread.id)
                    || (t.anchor.type === 'document' && outstanding.thread.anchor.type === 'document' && t.anchor.id === outstanding.thread.anchor.id)))
                .map((t) => t.id)]
            : w.completedTasks,
          events: [...w.events, logEvent(returnId, `Decided line ${line} without waiting for the client`)],
        }));
      },

      /**
       * Re-running is the missing action on a stale trace. Telling a preparer the
       * source changed and then offering only Accept or Correct leaves them stuck:
       * they cannot judge a figure they know is out of date, and cannot correct it
       * without seeing the replacement.
       */
      rerun: (returnId, fieldId) => {
        const trace = traceField(returnId, fieldId);
        const derivation = trace?.derivation;
        const amendedId = derivation?.supersedingDocumentId;
        const field = fields(returnId).find((f) => f.id === fieldId);
        if (!derivation || !amendedId || !field) return;
        const amended = getDocument(amendedId);
        if (!amended) return;

        const regions = getDocumentPages(amended).flatMap((pg) => pg.regions);
        let delta = 0;
        const staleDocIds = new Set<string>();
        const subs: { regionId: string; label: string; from: number; to: number }[] = [];
        for (const input of derivation.inputs) {
          if (input.kind !== 'extraction') continue;
          const src = getDocument(input.documentId);
          if (!src || src.supersededByDocumentId !== amendedId) continue;
          staleDocIds.add(input.documentId);
          const slug = input.regionId.split('_').slice(3).join('_');
          const match = regions.find((r) => r.id.endsWith(`_${slug}`));
          if (match) {
            const to = parseMoney(match.rawValue);
            delta += to - input.value;
            subs.push({ regionId: input.regionId, label: input.label, from: input.value, to });
          }
        }
        const next = Math.round((field.value ?? 0) + delta);

        // Anything else reading the replaced document is suspect too — but only
        // lines carrying judgement get flagged. Totals re-run themselves.
        const judgement: ValueState[] = ['ai-unverified', 'needs-approval', 'conflict'];
        const alsoAffected = derivationsFor(returnId)
          .filter((d) => d.fieldId !== fieldId
            && d.inputs.some((i) => i.kind === 'extraction' && staleDocIds.has(i.documentId)))
          .map((d) => d.fieldId)
          .filter((id) => judgement.includes(fieldsFor(returnId).find((f) => f.id === id)?.state as ValueState));

        // The internal note Priya and Marcus agreed on is now done.
        const closing = tasks(returnId)
          .filter((t) => t.status === 'open' && t.ownerSide === 'firm'
            && t.anchor.type === 'field' && t.anchor.id === fieldId)
          .map((t) => t.id);

        setWork((w) => ({
          ...w,
          reruns: {
            ...w.reruns,
            [fieldId]: { kind: 'rerun', from: field.value, to: next, documentId: amendedId, by: user.id, at: now, subs },
          },
          recompute: [...new Set([...w.recompute, ...alsoAffected])],
          completedTasks: [...new Set([...w.completedTasks, ...closing])],
          events: [...w.events, logEvent(returnId, `Re-ran extraction on line ${field.line} against ${amended.title}`)],
        }));
      },

      /**
       * Recompute recalculates — it used to only clear the flag, which meant the
       * preparer pressed a button, was thrown to the next exception, and came
       * back to find the old figure and the old recommendation still sitting
       * there.
       */
      recomputeLine: (returnId, fieldId) => {
        const current = fields(returnId).find((f) => f.id === fieldId);
        const valueOf = (id: string) => fields(returnId).find((f) => f.id === id)?.value ?? 0;
        const next = recomputeValue(returnId, fieldId, valueOf);
        const line = lineOf(returnId, fieldId);
        // Record what changed underneath, or the chain will still show the old
        // figures beside the new total.
        const amended = amendedFor(returnId);
        const d = derivationsFor(returnId).find((x) => x.fieldId === fieldId);
        const subs = (d?.inputs ?? [])
          .filter((i) => i.kind === 'extraction' && amended.has(i.documentId))
          .map((i) => ({
            regionId: i.kind === 'extraction' ? i.regionId : '',
            label: i.label,
            from: i.value,
            to: currentExtractionValue(i, amended),
          }))
          .filter((x) => x.from !== x.to);
        if (next === null) {
          setWork((w) => ({ ...w, recompute: w.recompute.filter((id) => id !== fieldId) }));
          return;
        }
        setWork((w) => ({
          ...w,
          reruns: {
            ...w.reruns,
            [fieldId]: { kind: 'recomputed', from: current?.value ?? null, to: next, by: user.id, at: now, subs },
          },
          recompute: w.recompute.filter((id) => id !== fieldId),
          events: [...w.events, logEvent(returnId, `Recomputed line ${line}`)],
        }));
      },

      /**
       * Undo peels one layer. If you have accepted a re-extracted figure, undo
       * takes back the acceptance and leaves the re-extraction — you disagreed
       * with the decision, not with the fact that the document changed.
       */
      undo: (returnId, fieldId) => {
        const deps = dependentsOf(returnId, fieldId).map((d) => d.id);
        setWork((w) => {
          const prior = w.resolutions[fieldId];
          if (prior) {
            const rest = { ...w.resolutions };
            delete rest[fieldId];
            return {
              ...w,
              resolutions: rest,
              threads: prior.kind === 'asked' && prior.taskId ? w.threads.filter((t) => t.id !== prior.threadId) : w.threads,
              tasks: prior.kind === 'asked' && prior.taskId ? w.tasks.filter((t) => t.id !== prior.taskId) : w.tasks,
            };
          }
          const reruns = { ...w.reruns };
          delete reruns[fieldId];
          return { ...w, reruns, recompute: w.recompute.filter((id) => !deps.includes(id)) };
        });
      },

      /**
       * Sending a return on asserts that your own side of it is done.
       *
       * An internal note asking yourself to re-run extraction is a to-do, and
       * carrying it past the gate left the questions tab reading "1
       * outstanding" on a return whose preparer had already done the thing.
       */
      advance: (returnId, to) => {
        const closing = to === 'internal-review'
          ? threads(returnId)
            .filter((t) => t.visibility === 'internal')
            .flatMap((t) => t.requests.filter((r) => r.status === 'open').map((r) => r.id))
          : [];
        setWork((w) => ({
          ...w,
          stages: { ...w.stages, [returnId]: to },
          resolvedRequests: [...new Set([...w.resolvedRequests, ...closing])],
          events: [...w.events, logEvent(returnId, `Advanced to ${to.replace('-', ' ')}`)],
        }));
      },

      review, isReviewing,

      /**
       * Lines waiting on this person's signature.
       *
       * Two sources, because there are two ways a figure gets to a reviewer: a
       * preparer escalated it by name this session, or the form marked it as
       * needing sign-off and the return has since reached review. Counting only
       * the first leaves a reviewer's approvals list empty on the twenty-nine
       * lines already sitting in the seeded book.
       */
      escalatedToMe: (returnId) => {
        const named = Object.entries(work.resolutions)
          .filter(([fieldId, r]) => r.kind === 'escalated' && r.to === user.id
            && fieldId.startsWith(`f_${returnId.slice(2)}_`)).length;
        if (named > 0) return named;
        if (!isReviewing(returnId) || stageOf(returnId) !== 'internal-review') return 0;
        return approvalCount(returnId);
      },

      /**
       * Approving is a decision: it settles the line, and the figure carries
       * his initials from here on.
       */
      approveLine: (returnId, fieldId, note = '') =>
        setWork((w) => ({
          ...w,
          reviews: { ...w.reviews, [fieldId]: { kind: 'approved', note, by: user.id, at: now } },
          events: [...w.events, logEvent(returnId, `Approved line ${lineOf(returnId, fieldId)}`)],
        })),

      /**
       * Sending a line back is a *fact about it*, not a decision on it — the
       * same shape as a client's answer landing on the preparer's queue.
       *
       * It drops the preparer's resolution so the line is open work again, and
       * records the reason on an internal thread. This is the one place in the
       * product where an internal note is *written* rather than displayed:
       * clients never learn a return was sent back, which is exactly the
       * internal complexity the status model is meant to withhold.
       */
      queryLine: (returnId, fieldId, note) => {
        const line = lineOf(returnId, fieldId);
        const rtn = getReturn(returnId);
        const thread: Thread = {
          id: `th_rev_${fieldId}_${Math.random().toString(36).slice(2, 6)}`,
          returnId,
          anchor: ref('field', fieldId),
          subject: `Line ${line} — sent back`,
          visibility: 'internal',
          participantIds: [user.id, rtn?.preparerId ?? 'u_priya'],
          messages: [{
            id: `th_rev_${fieldId}_m0`, threadId: `th_rev_${fieldId}`, authorId: user.id,
            body: note, createdAt: now, visibility: 'internal',
          }],
          requests: [],
          updatedAt: now,
          resolved: false,
        };
        setWork((w) => {
          const resolutions = { ...w.resolutions };
          delete resolutions[fieldId];
          return {
            ...w,
            resolutions,
            reviews: { ...w.reviews, [fieldId]: { kind: 'queried', note, by: user.id, at: now } },
            threads: [...w.threads, thread],
            // Back to the preparer. The stage is the only thing that needs
            // saying — every surface reads it.
            stages: { ...w.stages, [returnId]: 'preparation' as Stage },
            events: [...w.events, logEvent(returnId, `Sent line ${line} back to ${getUser(rtn?.preparerId ?? '')?.name.split(' ')[0] ?? 'the preparer'}`)],
          };
        });
      },

      /**
       * He cannot file. `can('sign-off')` refuses every firm user by design —
       * only the taxpayer authorises filing — so the end of review is handing
       * the return to the client, never submitting it.
       */
      releaseToClient: (returnId) => {
        const rtn = getReturn(returnId);
        const client = clientContactFor(returnId);
        if (!rtn || !client) return;
        const threadId = `th_sign_${returnId}`;
        const requestId = `rq_sign_${returnId}`;
        const thread: Thread = {
          id: threadId,
          returnId,
          anchor: ref('return', returnId),
          subject: 'Your return is ready to sign',
          visibility: 'shared',
          participantIds: [user.id, rtn.preparerId, client.id],
          messages: [{
            id: `${threadId}_m0`, threadId, authorId: rtn.preparerId,
            body: `Your ${rtn.taxYear} return has been prepared and reviewed. Have a read through the summary, and sign Form 8879 to authorise us to file it.`,
            createdAt: now, visibility: 'shared',
          }],
          requests: [{
            id: requestId, threadId, kind: 'approve',
            prompt: 'Review and sign your return',
            ownerId: client.id, dueDate: daysFromToday(5), status: 'open',
          }],
          updatedAt: now,
          resolved: false,
        };
        const task: Task = {
          id: `t_sign_${returnId}`,
          returnId,
          title: 'Review and sign your return',
          ownerId: client.id,
          ownerSide: 'client',
          dueDate: daysFromToday(5),
          status: 'open',
          blocking: true,
          anchor: ref('thread', threadId),
          createdAt: now,
        };
        setWork((w) => ({
          ...w,
          threads: [...w.threads, thread],
          tasks: [...w.tasks, task],
          stages: { ...w.stages, [returnId]: 'client-signoff' as Stage },
          events: [
            ...w.events,
            logEvent(returnId, 'Review complete — released for the client’s signature'),
          ],
        }));
      },

      transmit: (returnId) =>
        setWork((w) => ({
          ...w,
          stages: { ...w.stages, [returnId]: 'filed' as Stage },
          events: [...w.events, logEvent(returnId, 'Transmitted to the IRS — accepted')],
        })),

      /**
       * Demo control. Puts a return in front of its reviewer with the
       * preparer's morning already done, so the reviewer's sitting can be
       * watched without working through the preparer's first.
       */
      handToReviewer: (returnId) => {
        const rtn = getReturn(returnId);
        const client = clientContactFor(returnId);
        if (!rtn) return;
        const by = rtn.preparerId;
        const at = daysFromToday(0);

        // Everything the preparer's morning produces, so the reviewer sees all
        // six kinds of change rather than only the two that survive a shortcut.
        const resolutions: Record<string, Resolution> = {};
        const reruns: Record<string, RerunRecord> = {};
        const clientAnswers: Record<string, ClientAnswer> = {};
        const threadAppends: Record<string, ThreadAppend[]> = {};

        for (const f of fieldsFor(returnId)) {
          if (!isExceptionField(f, emptyWork)) continue;

          // The line whose source was superseded was re-extracted before review.
          const superseding = derivationsFor(returnId)
            .find((d) => d.fieldId === f.id)?.supersedingDocumentId;
          if (superseding) {
            reruns[f.id] = {
              kind: 'rerun', from: f.value, to: fields(returnId).find((x) => x.id === f.id)?.value ?? f.value ?? 0,
              documentId: superseding, subs: [], by, at,
            };
          }

          // A conflict is settled on the figure the client's answer points at —
          // the same value her "Use $2,340" button would have entered. Accepting
          // `f.value` here would have handed the reviewer an empty line.
          let value = f.value;
          if (f.state === 'conflict') {
            const steps = (traceField(returnId, f.id)?.steps ?? [])
              .filter((st) => st.input.kind === 'extraction');
            const chosen = steps.find((st) => /corrected/i.test(st.document?.title ?? '')) ?? steps[steps.length - 1];
            if (chosen) value = chosen.input.value;
          }

          resolutions[f.id] = f.state === 'needs-approval'
            ? { kind: 'escalated', to: rtn.reviewerId, by, at }
            : { kind: 'accepted', value, by, at };
        }

        // And the question that was out with the client came back answered —
        // which is why one line on the reviewer's list rests on her word rather
        // than on a document.
        const closing: string[] = [];
        for (const t of threadsFor(returnId)) {
          for (const r of t.requests) {
            if (r.status !== 'open' || !client || r.ownerId !== client.id) continue;
            clientAnswers[r.id] = {
              requestId: r.id,
              text: 'I checked with them — the corrected statement is the final one.',
              by: client.id,
              at,
            };
            threadAppends[t.id] = [
              ...(threadAppends[t.id] ?? []),
              {
                id: `hand_${r.id}`, authorId: client.id,
                body: 'I checked with them — the corrected statement is the final one.',
                createdAt: at, visibility: 'shared' as const,
              },
            ];
          }
        }
        for (const t of tasksFor(returnId)) if (t.status === 'open') closing.push(t.id);
        const closingRequests = threadsFor(returnId)
          .filter((t) => t.visibility === 'internal')
          .flatMap((t) => t.requests.filter((r) => r.status === 'open').map((r) => r.id));

        setWork((w) => ({
          ...w,
          resolutions: { ...w.resolutions, ...resolutions },
          reruns: { ...w.reruns, ...reruns },
          clientAnswers: { ...w.clientAnswers, ...clientAnswers },
          threadAppends: { ...w.threadAppends, ...threadAppends },
          completedTasks: [...new Set([...w.completedTasks, ...closing])],
          resolvedRequests: [...new Set([...w.resolvedRequests, ...closingRequests])],
          reviews: {},
          stages: { ...w.stages, [returnId]: 'internal-review' as Stage },
          events: [...w.events, logEvent(returnId, 'Sent to internal review')],
        }));
      },

      resetWork: () => setWork(emptyWork),
    };
  }, [work, hydrated, user.id, now, logEvent]);

  return <WorkContext.Provider value={value}>{children}</WorkContext.Provider>;
}

export function useWork() {
  const ctx = useContext(WorkContext);
  if (!ctx) throw new Error('useWork must be used inside <WorkProvider>');
  return ctx;
}

export const NEXT_STAGE = (s: Stage): Stage => STAGES[Math.min(STAGES.indexOf(s) + 1, STAGES.length - 1)];
