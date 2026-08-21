import {
  AIInsight, Derivation, DerivedStatus, DocPage, Question, Ref, Region, ReturnField,
  SourceDocument, Stage, STAGES, StatusEvent, Task, TaxReturn, Thread, User, Client,
} from '@/lib/types';
import { buildWorld } from '@/lib/seed/buildWorld';
import { getReturnContent } from '@/lib/seed/content';
import { getDocumentPages } from '@/lib/seed/documents';
import { daysBetween } from '@/lib/seed/rng';
import { formatMoney } from '@/lib/format';

const w = () => buildWorld();

/* ------------------------------------------------------------------ *
 * Indexes — built once, lazily.
 * ------------------------------------------------------------------ */

let idx: {
  users: Map<string, User>;
  clients: Map<string, Client>;
  returns: Map<string, TaxReturn>;
  documents: Map<string, SourceDocument>;
  threads: Map<string, Thread>;
  tasks: Map<string, Task>;
  docsByReturn: Map<string, SourceDocument[]>;
  tasksByReturn: Map<string, Task[]>;
  threadsByReturn: Map<string, Thread[]>;
  eventsByReturn: Map<string, StatusEvent[]>;
  returnsByPreparer: Map<string, TaxReturn[]>;
} | null = null;

function group<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}

function index() {
  if (idx) return idx;
  const world = w();
  idx = {
    users: new Map(world.users.map((u) => [u.id, u])),
    clients: new Map(world.clients.map((c) => [c.id, c])),
    returns: new Map(world.returns.map((r) => [r.id, r])),
    documents: new Map(world.documents.map((d) => [d.id, d])),
    threads: new Map(world.threads.map((t) => [t.id, t])),
    tasks: new Map(world.tasks.map((t) => [t.id, t])),
    docsByReturn: group(world.documents, (d) => d.returnId),
    tasksByReturn: group(world.tasks, (t) => t.returnId),
    threadsByReturn: group(world.threads, (t) => t.returnId),
    eventsByReturn: group(world.statusEvents, (e) => e.returnId),
    returnsByPreparer: group(world.returns, (r) => r.preparerId),
  };
  return idx;
}

/* ------------------------------------------------------------------ *
 * Accessors
 * ------------------------------------------------------------------ */

export const getUser = (id: string) => index().users.get(id) ?? null;
export const getClient = (id: string) => index().clients.get(id) ?? null;
export const getReturn = (id: string) => index().returns.get(id) ?? null;
export const getDocument = (id: string) => index().documents.get(id) ?? null;
export const getThread = (id: string) => index().threads.get(id) ?? null;
export const getTask = (id: string) => index().tasks.get(id) ?? null;

export const allReturns = () => w().returns;
export const allUsers = () => w().users;
export const firmUsers = () => w().users.filter((u) => u.side === 'firm');

export const documentsFor = (returnId: string) => index().docsByReturn.get(returnId) ?? [];
export const tasksFor = (returnId: string) => index().tasksByReturn.get(returnId) ?? [];
export const threadsFor = (returnId: string) => index().threadsByReturn.get(returnId) ?? [];
export const eventsFor = (returnId: string) => index().eventsByReturn.get(returnId) ?? [];
export const returnsForPreparer = (userId: string) => index().returnsByPreparer.get(userId) ?? [];
export const returnsForReviewer = (userId: string) => allReturns().filter((r) => r.reviewerId === userId);

/**
 * "My work" means the returns assigned to you *in the capacity you hold*.
 *
 * A preparer's book and a reviewer's book are different sets, and reading only
 * the first is what made a review manager's dashboard say "0 returns" while
 * thirty-one of his sat in review.
 */
export function returnsForUser(userId: string): TaxReturn[] {
  const user = getUser(userId);
  if (!user) return [];
  const mine = new Map<string, TaxReturn>();
  for (const r of returnsForPreparer(userId)) mine.set(r.id, r);
  if (user.roles.includes('reviewer')) for (const r of returnsForReviewer(userId)) mine.set(r.id, r);
  return [...mine.values()];
}

export const fieldsFor = (returnId: string) => getReturnContent(returnId).fields;
export const questionsFor = (returnId: string) => getReturnContent(returnId).questions;
export const insightsFor = (returnId: string) => getReturnContent(returnId).insights;

export function getField(returnId: string, fieldId: string): ReturnField | null {
  return fieldsFor(returnId).find((f) => f.id === fieldId) ?? null;
}
export const derivationsFor = (returnId: string) => getReturnContent(returnId).derivations;
export function getDerivation(returnId: string, id: string): Derivation | null {
  return getReturnContent(returnId).derivations.find((d) => d.id === id) ?? null;
}
export function getInsight(returnId: string, id: string): AIInsight | null {
  return getReturnContent(returnId).insights.find((i) => i.id === id) ?? null;
}
/** The return a client persona is looking at — their own. */
export function returnForClientUser(userId: string): TaxReturn | null {
  const user = getUser(userId);
  if (user?.personalReturnId) return getReturn(user.personalReturnId);
  const client = w().clients.find((c) => c.primaryContactUserId === userId);
  return client ? allReturns().find((r) => r.clientId === client.id) ?? null : null;
}

export function clientContactFor(returnId: string): User | null {
  const rtn = getReturn(returnId);
  if (!rtn) return null;
  const client = getClient(rtn.clientId);
  return client ? getUser(client.primaryContactUserId) : null;
}

/* ------------------------------------------------------------------ *
 * Challenge 01 — tracing a field back to source pixels.
 * ------------------------------------------------------------------ */

export type TraceStep = {
  input: Derivation['inputs'][number];
  document: SourceDocument | null;
  region: Region | null;
};

export type FieldTrace = {
  field: ReturnField;
  derivation: Derivation | null;
  steps: TraceStep[];
  isStale: boolean;
};

export function traceField(returnId: string, fieldId: string): FieldTrace | null {
  const field = getField(returnId, fieldId);
  if (!field) return null;
  const derivation = field.derivationId ? getDerivation(returnId, field.derivationId) : null;
  const steps: TraceStep[] = (derivation?.inputs ?? []).map((input) => {
    if (input.kind !== 'extraction') return { input, document: null, region: null };
    const document = getDocument(input.documentId);
    const region = document
      ? getDocumentPages(document)
          .flatMap((p: DocPage) => p.regions)
          .find((r) => r.id === input.regionId) ?? null
      : null;
    return { input, document, region };
  });
  return { field, derivation, steps, isStale: !!derivation?.staleSince };
}

/**
 * Fields whose derivation consumes this one.
 *
 * Challenge 10: when a person corrects a value, dependents are flagged for
 * recompute rather than silently changing. A number moving on its own while you
 * are reading somewhere else is the fastest way to lose a user's trust.
 */
export function dependentsOf(returnId: string, fieldId: string): ReturnField[] {
  const { fields, derivations } = getReturnContent(returnId);
  const ids = new Set(
    derivations
      .filter((d) => d.inputs.some((i) => i.kind === 'field' && i.fieldId === fieldId))
      .map((d) => d.fieldId),
  );
  return fields.filter((f) => ids.has(f.id));
}

/* ------------------------------------------------------------------ *
 * Challenge 04 — what connects to what.
 * ------------------------------------------------------------------ */

export type RelatedGroup = { label: string; refs: Ref[] };

export function relatedTo(target: Ref, returnId: string): RelatedGroup[] {
  const groups: RelatedGroup[] = [];
  const threads = threadsFor(returnId).filter(
    (t) => t.anchor.type === target.type && t.anchor.id === target.id,
  );
  const tasks = tasksFor(returnId).filter(
    (t) => t.anchor.type === target.type && t.anchor.id === target.id,
  );

  if (target.type === 'document') {
    const fields = fieldsFor(returnId).filter((f) => {
      const d = f.derivationId ? getDerivation(returnId, f.derivationId) : null;
      return d?.inputs.some((i) => i.kind === 'extraction' && i.documentId === target.id);
    });
    if (fields.length) groups.push({ label: 'Feeds return lines', refs: fields.map((f) => ({ type: 'field', id: f.id })) });
  }

  if (target.type === 'field') {
    const trace = traceField(returnId, target.id);
    const docs = [...new Set(trace?.steps.map((s) => s.document?.id).filter(Boolean) as string[])];
    if (docs.length) groups.push({ label: 'Source documents', refs: docs.map((id) => ({ type: 'document', id })) });
  }

  if (threads.length) groups.push({ label: 'Conversations', refs: threads.map((t) => ({ type: 'thread', id: t.id })) });
  if (tasks.length) groups.push({ label: 'Tasks', refs: tasks.map((t) => ({ type: 'task', id: t.id })) });
  return groups;
}

export type ResolvedRef = {
  ref: Ref;
  title: string;
  subtitle: string;
  returnId: string | null;
  exists: boolean;
};

export function resolveRef(target: Ref, returnIdHint?: string): ResolvedRef {
  const miss = (title: string): ResolvedRef => ({ ref: target, title, subtitle: 'No longer available', returnId: returnIdHint ?? null, exists: false });
  switch (target.type) {
    case 'return': {
      const r = getReturn(target.id);
      if (!r) return miss('Return');
      const c = getClient(r.clientId);
      return { ref: target, title: c?.name ?? r.id, subtitle: `Form ${r.formType} · TY${r.taxYear}`, returnId: r.id, exists: true };
    }
    case 'document': {
      const d = getDocument(target.id);
      if (!d) return miss('Document');
      return { ref: target, title: d.title, subtitle: `${d.pageCount} page${d.pageCount > 1 ? 's' : ''} · uploaded ${new Date(d.uploadedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, returnId: d.returnId, exists: true };
    }
    case 'field': {
      const rid = returnIdHint ?? null;
      if (!rid) return miss('Return line');
      const f = getField(rid, target.id);
      if (!f) return miss('Return line');
      return { ref: target, title: `Line ${f.line} · ${f.label}`, subtitle: f.value === null ? 'No value — sources disagree' : formatMoney(f.value), returnId: rid, exists: true };
    }
    case 'thread': {
      const t = getThread(target.id);
      if (!t) return miss('Conversation');
      return { ref: target, title: t.subject, subtitle: `${t.messages.length} message${t.messages.length > 1 ? 's' : ''} · ${t.visibility === 'internal' ? 'Internal' : 'Shared with client'}`, returnId: t.returnId, exists: true };
    }
    case 'task': {
      const t = getTask(target.id);
      if (!t) return miss('Task');
      return { ref: target, title: t.title, subtitle: `Owned by ${getUser(t.ownerId)?.name ?? 'unassigned'}`, returnId: t.returnId, exists: true };
    }
    case 'question': {
      const rid = returnIdHint;
      const q = rid ? questionsFor(rid).find((x) => x.id === target.id) : null;
      if (!q) return miss('Question');
      return { ref: target, title: q.prompt, subtitle: q.state === 'answered' ? `Answered: ${q.answer}` : 'Not yet answered', returnId: q.returnId, exists: true };
    }
    case 'client': {
      const c = getClient(target.id);
      if (!c) return miss('Client');
      return { ref: target, title: c.name, subtitle: c.kind === 'business' ? 'Business client' : 'Individual client', returnId: null, exists: true };
    }
    case 'user': {
      const u = getUser(target.id);
      if (!u) return miss('Person');
      return { ref: target, title: u.name, subtitle: u.title, returnId: null, exists: true };
    }
  }
}

/* ------------------------------------------------------------------ *
 * Challenge 06 — status is DERIVED, never typed.
 *
 * A free-text status field is precisely what causes "In Progress" to mean six
 * different things to six people. Computing the triplet from the graph means it
 * structurally cannot drift out of sync with the work.
 * ------------------------------------------------------------------ */

export const STAGE_LABELS: Record<Stage, string> = {
  intake: 'Intake',
  documents: 'Documents',
  preparation: 'Preparation',
  'internal-review': 'Internal review',
  'client-signoff': 'Client sign-off',
  'e-file': 'E-file',
  filed: 'Filed',
};

const CLIENT_STAGE_COPY: Record<Stage, { headline: string; subhead: string }> = {
  intake: { headline: 'Setting up your account', subhead: 'We’ll let you know as soon as we need something from you.' },
  documents: { headline: 'Collecting your documents', subhead: 'We’re gathering everything needed to prepare your return.' },
  preparation: { headline: 'We’re preparing your return', subhead: 'Nothing needed from you right now.' },
  'internal-review': { headline: 'Your return is in review', subhead: 'A second preparer is checking the work. Nothing needed from you.' },
  'client-signoff': { headline: 'Ready for your approval', subhead: 'Review the summary and sign to authorise filing.' },
  'e-file': { headline: 'Filing your return', subhead: 'Submitted to the IRS. We’ll confirm as soon as it’s accepted.' },
  filed: { headline: 'Your return has been filed', subhead: 'Accepted by the IRS. Keep a copy for your records.' },
};

/**
 * `live.tasks` REPLACES the seeded task list rather than adding to it.
 *
 * That distinction matters: the session can complete a seeded task as well as
 * create new ones, and an "extra tasks" signature could only ever add. It meant
 * the header still read "2 open · 1 overdue" after the work that closed them.
 */
export function deriveStatus(
  returnId: string,
  live: { tasks?: Task[]; stage?: Stage } = {},
): DerivedStatus | null {
  const base = getReturn(returnId);
  if (!base) return null;
  const rtn = live.stage ? { ...base, stage: live.stage } : base;
  const tasks = live.tasks ?? tasksFor(returnId);
  const blockers = tasks.filter((t) => t.status === 'open' && t.blocking);
  const overdueBlockers = blockers.filter((t) => daysBetween(t.dueDate) < 0);

  // Whoever holds the earliest-due open blocking task has the ball.
  const sorted = [...blockers].sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate));
  const holder = sorted[0] ?? null;
  // Whoever holds the ball. Once a return is past preparation that is the
  // reviewer, not the preparer — a screen offering "Transmit to the IRS" while
  // the triplet reads "waiting on Priya" is arguing with itself.
  const owner = holder
    ? getUser(holder.ownerId)
    : rtn.stage === 'internal-review' || rtn.stage === 'e-file'
      ? getUser(rtn.reviewerId)
      : getUser(rtn.preparerId);
  const ownerSide: DerivedStatus['ownerSide'] =
    rtn.stage === 'filed' ? 'none' : holder ? holder.ownerSide : rtn.stage === 'client-signoff' ? 'client' : 'firm';

  const clientBlocker = blockers.find((t) => t.ownerSide === 'client');
  const copy = CLIENT_STAGE_COPY[rtn.stage];

  return {
    stage: rtn.stage,
    stageIndex: STAGES.indexOf(rtn.stage),
    owner,
    ownerSide,
    blockers,
    overdueBlockers,
    daysInStage: Math.max(0, -daysBetween(rtn.stageEnteredAt)),
    daysToDeadline: daysBetween(rtn.deadline),
    isBlocked: blockers.length > 0,
    nextAction: holder
      ? `${holder.title} — ${getUser(holder.ownerId)?.name ?? 'unassigned'}`
      : rtn.stage === 'filed' ? 'Complete' : `Advance to ${STAGE_LABELS[STAGES[Math.min(STAGES.indexOf(rtn.stage) + 1, STAGES.length - 1)]]}`,
    clientHeadline: copy.headline,
    // The client sees a request only when it is theirs to act on. Internal blockers
    // stay internal — the case study calls this out as a scored constraint.
    // Lower-casing the title mangles "1099-DIV" into "1099-div", so the copy is
    // built around the title rather than over it.
    clientSubhead: clientBlocker ? `One thing we need from you — ${clientBlocker.title}.` : copy.subhead,
  };
}

/* ------------------------------------------------------------------ *
 * Challenge 07 — real prioritisation logic over the mock dataset.
 * ------------------------------------------------------------------ */

export type ScoreTerm = { label: string; points: number };
export type RankedReturn = {
  rtn: TaxReturn;
  status: DerivedStatus;
  score: number;
  terms: ScoreTerm[];
  bucket: 'needs-you' | 'waiting-on-client' | 'ready-to-review' | 'snoozed' | 'done';
};

export function scoreReturn(rtn: TaxReturn): { score: number; terms: ScoreTerm[]; status: DerivedStatus } {
  const status = deriveStatus(rtn.id)!;
  const terms: ScoreTerm[] = [];
  const push = (label: string, points: number) => { if (points !== 0) terms.push({ label, points: Math.round(points) }); };

  if (rtn.stage !== 'filed') {
    const d = status.daysToDeadline;
    // Steep, not linear: a deadline four days out should dominate one four weeks out.
    const proximity = d <= 0 ? 1 : Math.max(0, Math.min(1, 1 - d / 45)) ** 2;
    push(d <= 0 ? `Deadline passed ${-d}d ago` : `Deadline in ${d}d`, 40 * (d <= 0 ? 1.2 : proximity));
  }
  // The firm is a bottleneck if it holds ANY open blocking task — not only if it
  // happens to hold the earliest-due one. A return can be waiting on the client
  // for one thing and on you for another, and it usually is.
  const firmBlocked = status.blockers.some((t) => t.ownerSide === 'firm');
  if (firmBlocked) push('You are the bottleneck', 25);

  const clientWait = status.blockers.filter((t) => t.ownerSide === 'client').length;
  if (clientWait === 0 && status.daysInStage > 7 && rtn.stage !== 'filed') push(`Sitting ${status.daysInStage}d in ${STAGE_LABELS[rtn.stage].toLowerCase()}`, Math.min(15, status.daysInStage));
  if (rtn.stage === 'internal-review' && status.daysInStage > 5) push(`Review SLA breached (${status.daysInStage}d)`, 12);

  // Work you can actually do beats work you are waiting on. A return with open
  // exceptions is never "not actionable today", even if a question is out with
  // the client — which is why the waiting penalty is an else, not an and.
  const open = openExceptionCount(rtn.id);
  if (open > 0) push(`${open} exception${open > 1 ? 's' : ''} to clear`, 6 * Math.min(open, 8));
  else if (status.ownerSide === 'client') push('Nothing you can do until the client replies', -20);

  // Size is a scheduling signal, not a vanity metric. A 412-document return with
  // eight open questions is hours of work; a five-document one is minutes. With a
  // hard deadline eight days out you start the long job first, or it does not fit.
  if (rtn.documentCount >= 80 && rtn.stage !== 'filed') {
    push(`Large return — ${rtn.documentCount} documents`, Math.min(16, Math.floor(rtn.documentCount / 30)));
  }

  if (status.overdueBlockers.length) push(`${status.overdueBlockers.length} overdue request${status.overdueBlockers.length > 1 ? 's' : ''}`, 10 * status.overdueBlockers.length);
  if (rtn.snoozedUntil) push('Snoozed', -30);
  if (rtn.stage === 'filed') push('Filed', -60);

  return { score: terms.reduce((s, t) => s + t.points, 0), terms, status };
}

/**
 * Lines still carrying a question, from the seeded state alone.
 *
 * Ranking runs over the whole book, so this must stay cheap: field states only,
 * no derivation chains and no document resolution.
 */
/**
 * Lines the form itself marks as needing a reviewer. Cached for the same reason
 * as the exception count: the dashboard runs this over the whole book.
 */
const approvalCache = new Map<string, number>();
export function approvalCount(returnId: string): number {
  const hit = approvalCache.get(returnId);
  if (hit !== undefined) return hit;
  const n = fieldsFor(returnId).filter((f) => f.state === 'needs-approval').length;
  approvalCache.set(returnId, n);
  return n;
}

const exceptionCache = new Map<string, number>();
function openExceptionCount(returnId: string): number {
  const hit = exceptionCache.get(returnId);
  if (hit !== undefined) return hit;
  const n = fieldsFor(returnId).filter(
    (f) => f.state === 'ai-unverified' || f.state === 'conflict' || f.state === 'needs-approval',
  ).length;
  exceptionCache.set(returnId, n);
  return n;
}

export function rankQueue(returns: TaxReturn[]): RankedReturn[] {
  return returns
    .map((rtn) => {
      const { score, terms, status } = scoreReturn(rtn);
      const bucket: RankedReturn['bucket'] =
        rtn.stage === 'filed' ? 'done'
        : rtn.snoozedUntil ? 'snoozed'
        : rtn.stage === 'internal-review' ? 'ready-to-review'
        : status.ownerSide === 'client' ? 'waiting-on-client'
        : 'needs-you';
      return { rtn, status, score, terms, bucket };
    })
    .sort((a, b) => b.score - a.score);
}

/* ------------------------------------------------------------------ *
 * Formatting lives in lib/format.ts — re-exported here so callers that
 * already hold the graph do not need a second import.
 * ------------------------------------------------------------------ */

export { formatMoney, formatDate, formatDay, relativeDays, pct } from '@/lib/format';

export type { Question, Task, Thread, TaxReturn, SourceDocument, ReturnField, AIInsight, StatusEvent };
