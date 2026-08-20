'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ReturnField, Stage, STAGES, Task, Thread, ValueState, ref } from '@/lib/types';
import {
  dependentsOf, derivationsFor, deriveStatus, fieldsFor, getDocument, getInsight,
  getReturn, tasksFor, threadsFor, traceField, clientContactFor, getUser,
} from '@/lib/graph';
import { getDocumentPages } from '@/lib/seed/documents';
import { daysFromToday, TODAY } from '@/lib/seed/rng';
import {
  Exception, ExceptionSummary, NextAction, Resolution, WorkState,
  emptyWork, exceptionKind, isCleared, isExceptionField, isWaiting,
} from './model';
import { useSession } from '@/components/shell/session';

const STORAGE_KEY = 'meridian.work.v1';

type WorkContextValue = {
  work: WorkState;
  /** Field-level decisions */
  accept: (returnId: string, fieldId: string, value?: number | null) => void;
  correct: (returnId: string, fieldId: string, next: number) => void;
  escalate: (returnId: string, fieldId: string, toUserId: string) => void;
  /** Re-extract a stale figure against the document that superseded its source. */
  rerun: (returnId: string, fieldId: string) => void;
  /** Whether the return may be handed to a reviewer, and why not if it may not. */
  canSendToReview: (returnId: string) => { allowed: boolean; reason: string };
  ask: (returnId: string, fieldId: string, question: string, dueInDays: number) => void;
  undo: (returnId: string, fieldId: string) => void;
  recompute: (fieldId: string) => void;
  /** Stage transitions */
  advance: (returnId: string, to: Stage) => void;
  resetWork: () => void;
  /** Derived views that merge the seeded world with live work */
  fields: (returnId: string) => ReturnField[];
  exceptions: (returnId: string) => ExceptionSummary;
  exceptionCounts: (returnId: string) => { open: number; waiting: number; cleared: number; total: number };
  threads: (returnId: string) => Thread[];
  tasks: (returnId: string) => Task[];
  stageOf: (returnId: string) => Stage;
  status: (returnId: string) => ReturnType<typeof deriveStatus>;
  nextAction: (returnId: string) => NextAction;
};

const WorkContext = createContext<WorkContextValue | null>(null);

export function WorkProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [work, setWork] = useState<WorkState>(emptyWork);
  const [hydrated, setHydrated] = useState(false);

  // sessionStorage, not local: work survives a refresh (so a walkthrough keeps
  // its place) but does not leak into a fresh tab pretending to be a new user.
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

  // Crucially gated on `hydrated`. Without it the save effect fires on mount with
  // the empty initial state and wipes the stored work before the read happens —
  // so every reload silently discarded the session.
  useEffect(() => {
    if (!hydrated) return;
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(work)); } catch { /* fine */ }
  }, [work, hydrated]);

  const now = TODAY.toISOString();

  const logEvent = useCallback((returnId: string, summary: string) => ({
    id: `ev_${returnId}_${Math.random().toString(36).slice(2, 8)}`,
    returnId, at: TODAY.toISOString(), summary, actorId: user.id,
  }), [user.id]);

  const resolve = useCallback((returnId: string, fieldId: string, resolution: Resolution, summary: string) => {
    setWork((w) => ({
      ...w,
      resolutions: { ...w.resolutions, [fieldId]: resolution },
      events: [...w.events, { ...logEvent(returnId, summary), at: TODAY.toISOString() }],
    }));
  }, [logEvent]);

  const value = useMemo<WorkContextValue>(() => {
    /* ---------------- derived reads ---------------- */

    const stageOf = (returnId: string): Stage =>
      work.stages[returnId] ?? getReturn(returnId)?.stage ?? 'intake';

    const fields = (returnId: string): ReturnField[] =>
      fieldsFor(returnId).map((f) => {
        const r = work.resolutions[f.id];
        const needsRecompute = work.recompute.includes(f.id);
        if (!r) return needsRecompute ? { ...f, needsRecompute } : f;
        if (r.kind === 'accepted') return { ...f, state: 'ai-verified' as ValueState, needsRecompute };
        if (r.kind === 'corrected') return { ...f, value: r.value, state: 'overridden' as ValueState, needsRecompute };
        if (r.kind === 'rerun') return { ...f, value: r.to, state: 'ai-unverified' as ValueState, needsRecompute };
        return { ...f, needsRecompute };
      });

    /**
     * Counts only — no trace or document resolution. The dashboard needs this
     * for 320 returns; resolving every derivation chain to answer "how many"
     * would be orders of magnitude more work than the answer is worth.
     */
    const exceptionCounts = (returnId: string) => {
      let open = 0, waiting = 0, cleared = 0, total = 0;
      for (const base of fieldsFor(returnId)) {
        const resolution = work.resolutions[base.id] ?? null;
        if (!isExceptionField(base, work)) continue;
        total++;
        if (!resolution) open++;
        else if (isWaiting(resolution)) waiting++;
        else cleared++;
      }
      return { open, waiting, cleared, total };
    };

    const exceptions = (returnId: string): ExceptionSummary => {
      const all: Exception[] = [];
      const list = fields(returnId);
      for (const field of list) {
        const base = fieldsFor(returnId).find((f) => f.id === field.id)!;
        const resolution = work.resolutions[field.id] ?? null;
        // A field that started as an exception stays in the list once resolved,
        // so "5 of 8 cleared" stays honest instead of the denominator shrinking.
        if (!isExceptionField(base, work) && !resolution) continue;
        if (!isExceptionField(base, work) && resolution) continue;
        const trace = traceField(returnId, field.id);
        const rerunDone = resolution?.kind === 'rerun';
        // A stale source is its own kind of exception: you cannot judge the
        // number until it has been re-extracted against the amended document.
        const kind = trace?.derivation?.staleSince && !rerunDone
          ? ('stale' as const)
          : exceptionKind(base, work);
        all.push({
          field,
          insight: field.insightId ? getInsight(returnId, field.insightId) : null,
          trace,
          kind,
          resolution,
          open: !resolution || resolution.kind === 'rerun',
        });
      }
      const cleared = all.filter((e) => isCleared(e.resolution));
      const waiting = all.filter((e) => isWaiting(e.resolution));
      const open = all.filter((e) => e.open);
      return {
        all, open, waiting, cleared,
        total: all.length,
        linesTotal: list.length,
        linesCleared: list.length - open.length,
      };
    };

    const threads = (returnId: string): Thread[] =>
      [...threadsFor(returnId), ...work.threads.filter((t) => t.returnId === returnId)]
        .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt));

    const tasks = (returnId: string): Task[] =>
      [...tasksFor(returnId), ...work.tasks.filter((t) => t.returnId === returnId)];

    const status = (returnId: string) =>
      deriveStatus(returnId, {
        tasks: work.tasks.filter((t) => t.returnId === returnId),
        stage: work.stages[returnId],
      });

    const nextAction = (returnId: string): NextAction => {
      const stage = stageOf(returnId);
      const rtn = getReturn(returnId);
      const ex = exceptionCounts(returnId);
      const st = status(returnId);

      if (stage === 'filed') return { label: 'Filed', kind: 'done' };
      if (rtn?.snoozedUntil) return { label: 'Snoozed', kind: 'snoozed' };
      if (stage === 'internal-review') return { label: 'With the reviewer', detail: st?.owner?.name, kind: 'blocked' };
      if (stage === 'client-signoff') return { label: 'Waiting on client sign-off', kind: 'blocked' };
      if (stage === 'e-file') return { label: 'Queued for e-file', kind: 'blocked' };

      if (ex.open > 0) {
        return {
          label: `Clear ${ex.open} exception${ex.open === 1 ? '' : 's'}`,
          detail: ex.cleared ? `${ex.cleared} already cleared` : undefined,
          kind: 'work',
          size: ex.open,
        };
      }
      if (ex.waiting > 0 && stage === 'preparation') {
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
      if (stage === 'intake' || stage === 'documents') {
        return { label: 'Collecting documents', kind: 'blocked' };
      }
      return { label: 'Ready to send to review', kind: 'ready' };
    };

    /* ---------------- actions ---------------- */

    return {
      work,
      stageOf, fields, exceptions, exceptionCounts, threads, tasks, status, nextAction,

      accept: (returnId, fieldId, value) => {
        const f = fieldsFor(returnId).find((x) => x.id === fieldId);
        resolve(returnId, fieldId,
          { kind: 'accepted', value: value ?? f?.value ?? null, by: user.id, at: now },
          `Verified line ${f?.line ?? fieldId}`);
      },

      correct: (returnId, fieldId, next) => {
        const f = fieldsFor(returnId).find((x) => x.id === fieldId);
        const deps = dependentsOf(returnId, fieldId).map((d) => d.id);
        setWork((w) => ({
          ...w,
          resolutions: {
            ...w.resolutions,
            [fieldId]: { kind: 'corrected', value: next, from: f?.value ?? null, by: user.id, at: now },
          },
          // Dependents are flagged, never silently recalculated.
          recompute: [...new Set([...w.recompute, ...deps])],
          events: [...w.events, logEvent(returnId, `Corrected line ${f?.line ?? fieldId}`)],
        }));
      },

      escalate: (returnId, fieldId, toUserId) => {
        const f = fieldsFor(returnId).find((x) => x.id === fieldId);
        resolve(returnId, fieldId,
          { kind: 'escalated', to: toUserId, by: user.id, at: now },
          `Sent line ${f?.line ?? fieldId} to ${getUser(toUserId)?.name} for approval`);
      },

      /**
       * The structural fix for challenge 02: asking a question is an action you
       * take on a number you are stuck on, and it mints the objects that track
       * it. Collaboration is the residue of work, not a separate inbox.
       */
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
          id: threadId,
          returnId,
          // Anchored to the document where possible, otherwise to the line itself.
          anchor: sourceDoc ? ref('document', sourceDoc.id) : ref('field', fieldId),
          subject: `Line ${f?.line}: ${f?.label ?? 'question'}`,
          visibility: 'shared',
          participantIds: [user.id, client.id],
          messages: [{
            id: `${threadId}_m0`, threadId, authorId: user.id,
            body: question, createdAt: now, visibility: 'shared',
          }],
          requests: [{
            id: requestId, threadId, kind: 'answer',
            prompt: question.split('\n')[0].slice(0, 90),
            ownerId: client.id, dueDate: due, status: 'open',
          }],
          updatedAt: now,
          resolved: false,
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

      /**
       * Re-running extraction is the missing action.
       *
       * "The source changed" told the preparer something was wrong and then left
       * them stuck: they could not accept a figure they knew was out of date, and
       * they could not correct it without seeing the new document. Re-running
       * reads the amended document, produces a new figure, and hands back a
       * decision they can actually make.
       *
       * Everything else sourced from the replaced document is flagged too — an
       * amended form rarely touches only one line.
       */
      rerun: (returnId, fieldId) => {
        const trace = traceField(returnId, fieldId);
        const derivation = trace?.derivation;
        const amendedId = derivation?.supersedingDocumentId;
        const field = fieldsFor(returnId).find((f) => f.id === fieldId);
        if (!derivation || !amendedId || !field) return;
        const amended = getDocument(amendedId);
        if (!amended) return;

        const regions = getDocumentPages(amended).flatMap((pg) => pg.regions);
        const parse = (raw: string) => Number(raw.replace(/[^0-9.-]/g, ''));

        // Linear substitution: replace each input drawn from the superseded
        // document with the same box on its replacement, and carry the delta.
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
            const to = parse(match.rawValue);
            delta += to - input.value;
            subs.push({ regionId: input.regionId, label: input.label, from: input.value, to });
          }
        }
        const next = Math.round((field.value ?? 0) + delta);

        // Anything else reading the replaced document is now suspect too.
        const alsoAffected = derivationsFor(returnId)
          .filter((d) => d.fieldId !== fieldId
            && d.inputs.some((i) => i.kind === 'extraction' && staleDocIds.has(i.documentId)))
          .map((d) => d.fieldId);

        setWork((w) => ({
          ...w,
          resolutions: {
            ...w.resolutions,
            [fieldId]: { kind: 'rerun', from: field.value, to: next, documentId: amendedId, by: user.id, at: now, subs },
          },
          recompute: [...new Set([...w.recompute, ...alsoAffected])],
          events: [...w.events, logEvent(returnId, `Re-ran extraction on line ${field.line} against ${amended.title}`)],
        }));
      },

      /**
       * Domain rule: a return does not go to a reviewer with open client
       * questions that bear on the numbers. Reviewing an incomplete return
       * wastes the reviewer's pass and guarantees rework, so firms hold it in
       * preparation until the open-items list is clear.
       *
       * Blocked by default, overridable in the UI with a recorded reason —
       * because immaterial items genuinely do get waived.
       */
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

      undo: (returnId, fieldId) => {
        const deps = dependentsOf(returnId, fieldId).map((d) => d.id);
        setWork((w) => {
          const prior = w.resolutions[fieldId];
          const rest = { ...w.resolutions };
          delete rest[fieldId];
          return {
            ...w,
            resolutions: rest,
            recompute: w.recompute.filter((id) => !deps.includes(id)),
            threads: prior?.kind === 'asked' ? w.threads.filter((t) => t.id !== prior.threadId) : w.threads,
            tasks: prior?.kind === 'asked' ? w.tasks.filter((t) => t.id !== prior.taskId) : w.tasks,
          };
        });
      },

      recompute: (fieldId) =>
        setWork((w) => ({ ...w, recompute: w.recompute.filter((id) => id !== fieldId) })),

      advance: (returnId, to) =>
        setWork((w) => ({
          ...w,
          stages: { ...w.stages, [returnId]: to },
          events: [...w.events, logEvent(returnId, `Advanced to ${to.replace('-', ' ')}`)],
        })),

      resetWork: () => setWork(emptyWork),
    };
  }, [work, user.id, now, resolve, logEvent]);

  return <WorkContext.Provider value={value}>{children}</WorkContext.Provider>;
}

export function useWork() {
  const ctx = useContext(WorkContext);
  if (!ctx) throw new Error('useWork must be used inside <WorkProvider>');
  return ctx;
}

export const NEXT_STAGE = (s: Stage): Stage => STAGES[Math.min(STAGES.indexOf(s) + 1, STAGES.length - 1)];
