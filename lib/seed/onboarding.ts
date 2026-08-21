import { Question, SourceDocument, Task, Thread, ref } from '@/lib/types';
import { daysFromToday } from './rng';

/* ==================================================================
   Owen Hollis — the hardcoded new-client account.

   The brief asks for "a few tasks, documents, and questionnaire items in
   various states" with the real onboarding flow built around that fake data.
   Everything Owen has is here, in one file, so the first-run experience is
   pinned rather than lucky: a generated new client sometimes has nothing to do,
   which is the one thing a first-run flow cannot survive.

   The spine is four beats. Each one completing is what produces the next —
   there is no step counter anywhere, because a step that is "done" and a task
   that is closed would then be two facts that can disagree.
   ================================================================== */

export const NEW_CLIENT_RETURN_ID = 'r_0007';
const CLIENT_ID = 'c_hollis';
const OWEN = 'u_owen';
const PRIYA = 'u_priya';

export const WELCOME_THREAD_ID = 'th_0007_a';

/* ------------------------------------------------------------------ *
 * The four beats.
 * ------------------------------------------------------------------ */

export type StepKey = 'engagement' | 'w2' | 'questions' | 'interest';

export const STEP_ORDER: StepKey[] = ['engagement', 'w2', 'questions', 'interest'];

export type StepSpec = {
  key: StepKey;
  taskId: string;
  /** The task title — also what the client's card and checklist read. */
  title: string;
  /** One line under the title on the card. Never longer than this. */
  blurb: string;
  cta: string;
  /** Where the step is actually done. */
  href: string;
  /** Shown against the step once it is behind him. */
  doneNote: string;
  /** Shown against the step while it is still ahead of him — a reason, not a lock. */
  upcomingNote: string;
  /** The document this step puts on file, where it is an upload. */
  documentId?: string;
  dueInDays: number;
};

export const STEPS: Record<StepKey, StepSpec> = {
  engagement: {
    key: 'engagement',
    taskId: 't_0007_eng',
    title: 'Sign your engagement letter',
    blurb: 'The agreement that lets us act for you.',
    cta: 'Read it',
    href: '/client/documents',
    doneNote: 'Signed before you logged in',
    upcomingNote: '',
    documentId: 'doc_0007_000',
    dueInDays: 0,
  },
  w2: {
    key: 'w2',
    taskId: 't_0007_w2',
    title: 'Upload your 2025 W-2',
    blurb: 'Takes about two minutes. We will tell you what is next as soon as it is in.',
    cta: 'Upload it',
    href: '/client/item/t_0007_w2',
    doneNote: 'Read — wages $71,400',
    upcomingNote: '',
    documentId: 'doc_0007_001',
    dueInDays: 7,
  },
  questions: {
    key: 'questions',
    taskId: 't_0007_q',
    title: 'Answer a few questions about your year',
    blurb: 'Six short questions — one is already filled in from your signup form.',
    cta: 'Answer them',
    href: '/client/questions',
    doneNote: 'Sent to Priya',
    upcomingNote: 'We ask these once your W-2 is in',
    dueInDays: 5,
  },
  interest: {
    key: 'interest',
    taskId: 't_0007_int',
    title: 'Upload your 1099-INT from Harbourline Savings',
    blurb: 'You told us Harbourline pays you interest, so we need their statement.',
    cta: 'Upload it',
    href: '/client/item/t_0007_int',
    doneNote: 'Read — interest $214',
    upcomingNote: 'Priya raises this after reading your answers',
    documentId: 'doc_0007_002',
    dueInDays: 5,
  },
};

/**
 * What Priya says back.
 *
 * Scripted, and named as such in the README. A preparer who never replies is a
 * worse lie than a simulated one — the client's whole sense of whether anything
 * is happening comes from this thread.
 */
export const PRIYA_REPLIES: Record<StepKey, string> = {
  engagement: '',
  w2: 'Got it — your W-2 from Northgate Analytics is in and I have read it: wages $71,400, federal tax withheld $8,568. Next I have six short questions about your year.',
  questions: 'Thank you. You told us Harbourline Savings pays you interest, so I need that 1099-INT before I can start — it is usually under Tax Documents in your online banking.',
  interest: 'That is everything I need. I am starting on your return now, and I will message you the moment there is something for you to look at.',
};

/** What we put in his own words when he completes a step without typing anything. */
export const OWEN_NOTES: Record<StepKey, string> = {
  engagement: '',
  w2: 'Uploaded just now.',
  questions: 'Answers sent.',
  interest: 'Uploaded just now.',
};

/* ------------------------------------------------------------------ *
 * Documents.
 * ------------------------------------------------------------------ */

const doc = (
  id: string, kind: SourceDocument['kind'], title: string, issuer: string, ageDays: number,
): SourceDocument => ({
  id,
  returnId: NEW_CLIENT_RETURN_ID,
  clientId: CLIENT_ID,
  kind,
  title,
  issuer,
  uploadedAt: daysFromToday(ageDays),
  uploadedById: OWEN,
  pageCount: 1,
  needsReview: false,
  hasOpenThread: false,
  confidence: 'high',
});

/** On file before he ever logged in. */
export const SEEDED_DOCS: SourceDocument[] = [
  doc('doc_0007_000', 'letter', 'Engagement letter — signed', 'Meridian Tax', -1),
];

/**
 * Not in the world yet, because they are not in yet. They join the return when
 * he uploads them, which is the only honest way for a document list to behave.
 */
export const PENDING_DOCS: SourceDocument[] = [
  doc('doc_0007_001', 'W-2', 'W-2 — Northgate Analytics', 'Northgate Analytics', 0),
  doc('doc_0007_002', '1099-INT', '1099-INT — Harbourline Savings', 'Harbourline Savings', 0),
];

export const pendingDoc = (id: string) => PENDING_DOCS.find((d) => d.id === id) ?? null;

/* ------------------------------------------------------------------ *
 * Tasks and the welcome thread.
 * ------------------------------------------------------------------ */

const task = (spec: StepSpec, status: 'open' | 'done'): Task => ({
  id: spec.taskId,
  returnId: NEW_CLIENT_RETURN_ID,
  title: spec.title,
  ownerId: OWEN,
  ownerSide: 'client',
  dueDate: daysFromToday(spec.dueInDays),
  status,
  blocking: true,
  anchor: ref('return', NEW_CLIENT_RETURN_ID),
  createdAt: daysFromToday(-1),
});

/**
 * Two tasks at seed, in two states — one already behind him, one in front. Only
 * one is open, which is what keeps the first screen to a single action.
 */
export function newClientTasks(): Task[] {
  return [task(STEPS.engagement, 'done'), task(STEPS.w2, 'open')];
}

/** The task a completed step produces, minted at the moment it is earned. */
export function taskForStep(key: StepKey): Task {
  return task(STEPS[key], 'open');
}

export function newClientThreads(): Thread[] {
  return [{
    id: WELCOME_THREAD_ID,
    returnId: NEW_CLIENT_RETURN_ID,
    anchor: ref('return', NEW_CLIENT_RETURN_ID),
    subject: 'Welcome to Meridian',
    visibility: 'shared',
    participantIds: [PRIYA, OWEN],
    messages: [{
      id: 'th_0007_a_m0', threadId: WELCOME_THREAD_ID, authorId: PRIYA,
      body: 'Hi Owen — welcome aboard. I will handle your 2025 return. To get started I just need your W-2; everything else I will ask for as it comes up, one thing at a time.',
      createdAt: daysFromToday(-1), visibility: 'shared',
    }],
    requests: [],
    updatedAt: daysFromToday(-1),
    resolved: false,
  }];
}

/* ------------------------------------------------------------------ *
 * The questionnaire — three states, on purpose.
 * ------------------------------------------------------------------ */

export type SeededQuestion = {
  section: string;
  prompt: string;
  help?: string;
  state: Question['state'];
  answer?: string;
};

export const NEW_CLIENT_QUESTIONS: SeededQuestion[] = [
  {
    section: 'income',
    prompt: 'Did any bank or brokerage pay you interest in 2025?',
    help: 'Carried over from your signup form — change it if that is not right.',
    state: 'answered',
    answer: 'Yes — Harbourline Savings',
  },
  {
    section: 'income',
    prompt: 'Did you have any income in 2025 that was not on a W-2 or a 1099?',
    help: 'Cash work, tips and side projects all count.',
    state: 'unanswered',
  },
  {
    section: 'income',
    prompt: 'Did you sell any stocks, bonds or cryptocurrency in 2025?',
    state: 'unanswered',
  },
  {
    section: 'deductions',
    prompt: 'Did you pay interest on a student loan in 2025?',
    help: 'Your lender sends a Form 1098-E. We only need to know whether there was one.',
    state: 'unanswered',
  },
  {
    section: 'deductions',
    prompt: 'Did you make charitable contributions over $250?',
    state: 'unanswered',
  },
  {
    // Answered, and still not finished — the state that actually exists in
    // practice and that most questionnaires pretend does not.
    section: 'tax-credits',
    prompt: 'Did anyone live with you as a dependent for more than half of 2025?',
    help: 'How many months did she live with you? I need the number before this can go on the return.',
    state: 'needs-followup',
    answer: 'Yes — my mother, for part of the year',
  },
];
