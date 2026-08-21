import { Question, Task } from '@/lib/types';
import {
  NEW_CLIENT_RETURN_ID, STEPS, STEP_ORDER, StepSpec,
} from '@/lib/seed/onboarding';

/* ==================================================================
   Where a new client is up to.

   Derived, never stored. A step is done because its task is closed; it is
   current because it is the first one that is not; it is upcoming because the
   task that would make it current has not been raised yet. Nothing here holds
   a step counter — a counter and a task list are two facts that can disagree,
   and the client's screen would then be arguing with the firm's.
   ================================================================== */

export type StepState = 'done' | 'current' | 'upcoming';

export type OnboardingStep = StepSpec & {
  state: StepState;
  /** The line shown against the step: what happened, or why it is not yet time. */
  note: string;
};

export type Onboarding = {
  steps: OnboardingStep[];
  current: OnboardingStep | null;
  /** Steps behind him, out of the total. */
  doneCount: number;
  total: number;
  complete: boolean;
};

export const isNewClientReturn = (returnId: string) => returnId === NEW_CLIENT_RETURN_ID;

export function onboardingFor(returnId: string, tasks: Task[]): Onboarding | null {
  if (!isNewClientReturn(returnId)) return null;

  let currentFound = false;
  const steps: OnboardingStep[] = STEP_ORDER.map((key) => {
    const spec = STEPS[key];
    const task = tasks.find((t) => t.id === spec.taskId);
    let state: StepState;
    if (task?.status === 'done') state = 'done';
    else if (task && !currentFound) { state = 'current'; currentFound = true; }
    else state = 'upcoming';
    return {
      ...spec,
      state,
      note: state === 'done' ? spec.doneNote : state === 'upcoming' ? spec.upcomingNote : spec.blurb,
    };
  });

  const doneCount = steps.filter((s) => s.state === 'done').length;
  return {
    steps,
    current: steps.find((s) => s.state === 'current') ?? null,
    doneCount,
    total: steps.length,
    complete: doneCount === steps.length,
  };
}

/** The step a given task belongs to, so a generic item screen can route through it. */
export function stepForTask(taskId: string): StepSpec | null {
  return STEP_ORDER.map((k) => STEPS[k]).find((s) => s.taskId === taskId) ?? null;
}

/**
 * A questionnaire item is settled when it has an answer — including the
 * "answered, but not finished" case, which needs the follow-up detail before it
 * counts. Treating that as answered is how a preparer ends up chasing something
 * the client believes they already sent.
 */
export function questionSettled(q: Question, given: Record<string, string>): boolean {
  const answer = given[q.id];
  if (q.state === 'needs-followup') return !!answer && answer.trim().length > 0;
  return !!answer || q.state === 'answered';
}
