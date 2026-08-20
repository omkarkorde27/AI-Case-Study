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

export type Resolution =
  | { kind: 'accepted'; value: number | null; by: string; at: string }
  | { kind: 'rerun'; from: number | null; to: number; documentId: string; by: string; at: string;
      /** Which inputs the re-run replaced, so the trace can show the substitution. */
      subs: { regionId: string; label: string; from: number; to: number }[] }
  | { kind: 'corrected'; value: number; from: number | null; by: string; at: string }
  | { kind: 'asked'; threadId: string; requestId: string; taskId: string; question: string; due: string; by: string; at: string }
  | { kind: 'escalated'; to: string; by: string; at: string };

export type WorkState = {
  /** fieldId → what the user decided about it */
  resolutions: Record<string, Resolution>;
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

export const emptyWork: WorkState = {
  resolutions: {}, recompute: [], stages: {}, threads: [], tasks: [], events: [],
};

/* ------------------------------------------------------------------ *
 * Exceptions — the unit of work inside a return.
 * ------------------------------------------------------------------ */

export type ExceptionKind = 'unverified' | 'conflict' | 'approval' | 'recompute' | 'stale';

export type Exception = {
  field: ReturnField;
  insight: AIInsight | null;
  trace: FieldTrace | null;
  kind: ExceptionKind;
  resolution: Resolution | null;
  /** Cleared exceptions stay in the list so progress is honest. */
  open: boolean;
};

const EXCEPTION_STATES: ValueState[] = ['ai-unverified', 'conflict', 'needs-approval'];

export function isExceptionField(field: ReturnField, work: WorkState): boolean {
  if (work.recompute.includes(field.id)) return true;
  return EXCEPTION_STATES.includes(field.state);
}

export function exceptionKind(field: ReturnField, work: WorkState): ExceptionKind {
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
};

/**
 * An exception is cleared when the user has accepted, corrected or escalated it.
 * Asking the client does NOT clear it — it moves it off your plate onto theirs,
 * which is a different thing and the status model has to say so.
 */
/**
 * A re-run produces a fresh value but decides nothing — the preparer still has
 * to accept or correct it. So it clears nothing; it changes the question from
 * "I cannot judge this" into one that can be judged.
 */
export function isCleared(r: Resolution | null): boolean {
  return !!r && r.kind !== 'asked' && r.kind !== 'rerun';
}
export function isWaiting(r: Resolution | null): boolean {
  return r?.kind === 'asked';
}

export type ExceptionSummary = {
  all: Exception[];
  open: Exception[];       // still yours to decide
  waiting: Exception[];    // asked the client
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
