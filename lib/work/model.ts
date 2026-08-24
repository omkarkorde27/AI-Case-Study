import {
  AIInsight, ReturnField, Stage, Task, Thread, ValueState,
} from '@/lib/types';
import { FieldTrace } from '@/lib/graph';

/* ==================================================================
   The work layer.

   The seeded world is immutable — it is the state of the practice when you
   arrive. Everything a user *does* lives here, layered on top, so the same
   decision is visible from the queue, the return overview, the status screen
   and the client's side without any of them owning it.

   This is what turns a set of screens into a workflow: an action taken in one
   place changes what every other place says.
   ================================================================== */

/**
 * A *decision*. Decisions replace one another — accepting after correcting
 * means you accepted.
 */
export type Resolution =
  | { kind: 'accepted'; value: number | null; by: string; at: string }
  | { kind: 'corrected'; value: number; from: number | null; by: string; at: string }
  | { kind: 'asked'; threadId: string; requestId: string; taskId: string; question: string; due: string; by: string; at: string }
  | { kind: 'escalated'; to: string; by: string; at: string };

/**
 * A *fact about the figure* — it was re-extracted, or recalculated. Kept apart
 * from decisions on purpose: accepting a re-extracted value must not erase the
 * fact that it was re-extracted, or the stale warning comes back the moment you
 * agree with the new number.
 */
export type RerunRecord = {
  kind: 'rerun' | 'recomputed';
  from: number | null;
  to: number;
  documentId?: string;
  subs: { regionId: string; label: string; from: number; to: number }[];
  by: string;
  at: string;
};

/**
 * A *reviewer's verdict* on one line.
 *
 * Kept apart from the preparer's `Resolution` for the same reason re-runs are:
 * approving is a decision, but sending a line back is a fact about it. The
 * query has to survive the preparer re-deciding the line, or the audit trail
 * loses the reason the line was looked at twice.
 */
export type ReviewVerdict = {
  kind: 'approved' | 'queried';
  note: string;
  by: string;
  at: string;
};

export type WorkState = {
  /** fieldId → what the user decided about it */
  resolutions: Record<string, Resolution>;
  /** fieldId → the figure having been re-extracted or recalculated */
  reruns: Record<string, RerunRecord>;
  /** Messages appended to threads that came from the seeded world. */
  threadAppends: Record<string, ThreadAppend[]>;
  /** Requests the user withdrew by deciding without an answer. */
  withdrawnRequests: string[];
  /** Firm-owned requests settled by the work moving on. */
  resolvedRequests: string[];
  /** Answers the client has given. Facts they contributed, not decisions. */
  clientAnswers: Record<string, ClientAnswer>;
  /** Documents the client has put on file this session. Ids, not copies. */
  uploads: string[];
  /** Questionnaire answers, questionId → what they said. */
  questionAnswers: Record<string, string>;
  /** Returns whose questionnaire the client has sent over. */
  questionnaireSent: string[];
  /** Due dates the client pushed out by saying they need more time. */
  dueOverrides: Record<string, string>;
  /** Seeded tasks the user's actions have completed. */
  completedTasks: string[];
  /** fieldId → the reviewer's verdict on it */
  reviews: Record<string, ReviewVerdict>;
  /** fieldIds flagged for recompute because something upstream was corrected */
  recompute: string[];
  /** returnId → stage the user advanced it to */
  stages: Record<string, Stage>;
  /** Threads, requests and tasks minted by asking a client something */
  threads: Thread[];
  tasks: Task[];
  /** Human-readable trail, newest last */
  events: { id: string; returnId: string; at: string; summary: string; actorId: string }[];
};

export type ClientAnswer = {
  requestId: string;
  text: string;
  /** Set when the answer was "this document is the right one". */
  documentId?: string;
  by: string;
  at: string;
};

export type ThreadAppend = {
  id: string; authorId: string; body: string; createdAt: string; visibility: 'internal' | 'shared';
};

export const emptyWork: WorkState = {
  resolutions: {}, reruns: {}, threadAppends: {}, withdrawnRequests: [], resolvedRequests: [],
  completedTasks: [],
  clientAnswers: {}, dueOverrides: {}, uploads: [], questionAnswers: {},
  questionnaireSent: [], reviews: {},
  recompute: [], stages: {}, threads: [], tasks: [], events: [],
};

/* ------------------------------------------------------------------ *
 * Exceptions — the unit of work inside a return.
 * ------------------------------------------------------------------ */

export type ExceptionKind = 'unverified' | 'conflict' | 'approval' | 'recompute' | 'stale' | 'queried';

export type Exception = {
  field: ReturnField;
  insight: AIInsight | null;
  trace: FieldTrace | null;
  kind: ExceptionKind;
  resolution: Resolution | null;
  rerun: RerunRecord | null;
  /** Cleared exceptions stay in the list so progress is honest. */
  open: boolean;
};

const EXCEPTION_STATES: ValueState[] = ['ai-unverified', 'conflict', 'needs-approval'];

export function isExceptionField(field: ReturnField, work: WorkState): boolean {
  if (work.recompute.includes(field.id)) return true;
  // A line the reviewer sent back is work again, whatever state it was left in.
  // Without this, querying a line the preparer had already overridden would put
  // it back on her plate with nothing on screen to say so.
  if (work.reviews[field.id]?.kind === 'queried') return true;
  return EXCEPTION_STATES.includes(field.state);
}

export function exceptionKind(field: ReturnField, work: WorkState): ExceptionKind {
  if (work.reviews[field.id]?.kind === 'queried') return 'queried';
  if (work.recompute.includes(field.id)) return 'recompute';
  if (field.state === 'conflict') return 'conflict';
  if (field.state === 'needs-approval') return 'approval';
  return 'unverified';
}

export const EXCEPTION_LABEL: Record<ExceptionKind, string> = {
  unverified: 'Not yet checked',
  conflict: 'Sources disagree',
  approval: 'Needs a reviewer',
  recompute: 'Needs recompute',
  stale: 'Source has changed',
  queried: 'Sent back by the reviewer',
};

/**
 * An exception is cleared when the user has accepted, corrected or escalated it.
 * Asking the client does NOT clear it — it moves it off your plate onto theirs,
 * which is a different thing and the status model has to say so.
 */
export function isCleared(r: Resolution | null): boolean {
  return !!r && r.kind !== 'asked';
}
export function isWaiting(r: Resolution | null): boolean {
  return r?.kind === 'asked';
}

export type ExceptionSummary = {
  all: Exception[];
  open: Exception[];       // still yours to decide
  waiting: Exception[];    // asked the client
  /** Everything not yet cleared — what the queue walks you through. */
  pending: Exception[];
  cleared: Exception[];
  total: number;
  linesTotal: number;
  linesCleared: number;
};

/* ------------------------------------------------------------------ *
 * What should this person do next on this return?
 *
 * Every queue row states an action and its size. "Preparation · waiting on
 * Priya" describes a state; "Clear 8 exceptions" is something you can do.
 * ------------------------------------------------------------------ */

export type NextAction = {
  label: string;
  detail?: string;
  kind: 'work' | 'blocked' | 'ready' | 'done' | 'snoozed';
  size?: number;
};

/* ------------------------------------------------------------------ *
 * The 2025 married-filing-jointly bracket table.
 *
 * Real brackets rather than a fudge factor: once the return re-totals itself
 * after an amendment, the tax line has to move for a defensible reason.
 * ------------------------------------------------------------------ */

const MFJ_BRACKETS: [number, number][] = [
  [23850, 0.10],
  [96950, 0.12],
  [206700, 0.22],
  [394600, 0.24],
  [501050, 0.32],
  [751600, 0.35],
  [Infinity, 0.37],
];

export function taxMFJ(taxableIncome: number): number {
  let remaining = Math.max(0, taxableIncome);
  let last = 0;
  let tax = 0;
  for (const [ceiling, rate] of MFJ_BRACKETS) {
    const band = Math.min(remaining, ceiling - last);
    if (band <= 0) break;
    tax += band * rate;
    remaining -= band;
    last = ceiling;
  }
  return Math.round(tax);
}

/* ------------------------------------------------------------------ *
 * The outcome.
 *
 * The one figure everybody in this product is actually asking about: is
 * money coming back, and how much. Derived from the return's own outcome
 * lines rather than stored anywhere, so a correction upstream moves it the
 * moment it is made — which is the point. A headline number that can drift
 * from the lines under it is worse than no headline number.
 * ------------------------------------------------------------------ */

export type Outcome = {
  kind: 'refund' | 'owed' | 'even';
  amount: number;
  /** Client-safe. Says what the number means, never how it was computed. */
  label: string;
};

export function outcomeOf(fields: ReturnField[]): Outcome {
  const at = (line: string) => fields.find((f) => f.line === line)?.value ?? 0;
  const refund = at('35a') || at('34');
  const owed = at('37');
  if (owed > 0) return { kind: 'owed', amount: owed, label: 'Estimated amount owed' };
  if (refund > 0) return { kind: 'refund', amount: refund, label: 'Estimated refund' };
  return { kind: 'even', amount: 0, label: 'Estimated outcome' };
}
