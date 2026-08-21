import { Ref, RequestItem, SourceDocument, Task, Thread } from '@/lib/types';
import { fieldsFor, getDocument, getReturn, traceField } from '@/lib/graph';
import { daysBetween } from '@/lib/seed/rng';

/* ==================================================================
   What a client actually owes us.
   
   ONE definition, used by her home page, the wording of her status line, the
   badge in her navigation and the firm's "waiting on client". Role 1 taught
   this the hard way: the moment two places count the same thing with slightly
   different rules, they disagree on screen and both look wrong.
   ================================================================== */

export type AnswerKind = 'choose-document' | 'text' | 'upload' | 'approve';

export type ClientItem = {
  id: string;
  kind: 'request' | 'task';
  title: string;
  /** The question in the preparer's own words, where there is one. */
  detail?: string;
  askedBy: string;
  askedAt: string;
  due: string;
  overdue: boolean;
  threadId?: string;
  anchor?: Ref;
  answerKind: AnswerKind;
  /** For a disagreement between documents — the ones she is choosing between. */
  candidates: SourceDocument[];
  /** documentId → the box on it that actually differs, so we ring the right one. */
  candidateRegions: Record<string, string>;
  /** The return line this is really about, if any. */
  fieldLabel?: string;
};

/**
 * A conflict looks different from each side.
 *
 * The preparer sees two extractions that disagree. The client should see two
 * statements from her broker and be asked which one is final — the same
 * disagreement, put in the only terms she can act on.
 */
function candidatesFor(returnId: string, threadAnchor: Ref | undefined): {
  candidates: SourceDocument[];
  candidateRegions: Record<string, string>;
  fieldLabel?: string;
} {
  if (!threadAnchor) return { candidates: [], candidateRegions: {} };
  for (const field of fieldsFor(returnId)) {
    if (field.state !== 'conflict') continue;
    const trace = traceField(returnId, field.id);
    const docs = (trace?.steps ?? [])
      .map((s) => s.document)
      .filter((d): d is SourceDocument => !!d);
    const touchesAnchor = threadAnchor.type === 'field'
      ? threadAnchor.id === field.id
      : docs.some((d) => d.id === threadAnchor.id);
    if (touchesAnchor && docs.length >= 2) {
      const candidateRegions: Record<string, string> = {};
      for (const step of trace?.steps ?? []) {
        if (step.document && step.region) candidateRegions[step.document.id] = step.region.id;
      }
      return { candidates: docs, candidateRegions, fieldLabel: `Line ${field.line} — ${field.label}` };
    }
  }
  return { candidates: [], candidateRegions: {} };
}

function answerKindFor(request: RequestItem, candidates: SourceDocument[]): AnswerKind {
  if (request.kind === 'upload') return 'upload';
  if (request.kind === 'approve') return 'approve';
  return candidates.length >= 2 ? 'choose-document' : 'text';
}

const taskAnswerKind = (title: string): AnswerKind => {
  const verb = title.split(' ')[0].toLowerCase();
  if (verb === 'upload' || verb === 'provide' || verb === 'send') return 'upload';
  if (verb === 'sign' || verb === 'approve') return 'approve';
  return 'text';
};

/**
 * Requests are the unit. A task is the firm's way of tracking one, so a task
 * that already has a request behind it is not a second thing to do.
 */
export function clientOpenItems(
  returnId: string,
  clientUserId: string,
  threads: Thread[],
  tasks: Task[],
  dueOverrides: Record<string, string> = {},
): ClientItem[] {
  const items: ClientItem[] = [];
  const coveredThreads = new Set<string>();
  // A task is the firm's way of tracking a request. When both exist for the same
  // question, the client should be asked once — "2 answers" when there is one
  // question is exactly the kind of thing that makes people distrust a product.
  const coveredAnchors = new Set<string>();

  for (const thread of threads) {
    if (thread.visibility !== 'shared') continue;
    for (const request of thread.requests) {
      if (request.status !== 'open' || request.ownerId !== clientUserId) continue;
      const { candidates, candidateRegions, fieldLabel } = candidatesFor(returnId, thread.anchor);
      const due = dueOverrides[request.id] ?? request.dueDate;
      const firstFromFirm = thread.messages.find((m) => m.authorId !== clientUserId);
      coveredThreads.add(thread.id);
      if (thread.anchor) coveredAnchors.add(`${thread.anchor.type}:${thread.anchor.id}`);
      items.push({
        id: request.id,
        kind: 'request',
        title: request.prompt,
        detail: firstFromFirm?.body,
        askedBy: firstFromFirm?.authorId ?? thread.participantIds[0],
        askedAt: firstFromFirm?.createdAt ?? thread.updatedAt,
        due,
        overdue: daysBetween(due) < 0,
        threadId: thread.id,
        anchor: thread.anchor,
        answerKind: answerKindFor(request, candidates),
        candidates,
        candidateRegions,
        fieldLabel,
      });
    }
  }

  // Whoever is preparing the return is who asked — hardcoding a name meant
  // Priya's own return showed her asking herself for a W-2.
  const askedBy = getReturn(returnId)?.preparerId ?? 'u_priya';

  for (const task of tasks) {
    if (task.status !== 'open' || task.ownerSide !== 'client') continue;
    if (task.anchor.type === 'thread' && coveredThreads.has(task.anchor.id)) continue;
    if (coveredAnchors.has(`${task.anchor.type}:${task.anchor.id}`)) continue;
    if (items.some((i) => i.title.toLowerCase() === task.title.toLowerCase())) continue;
    const due = dueOverrides[task.id] ?? task.dueDate;
    items.push({
      id: task.id,
      kind: 'task',
      title: task.title,
      askedBy,
      askedAt: task.createdAt,
      due,
      overdue: daysBetween(due) < 0,
      anchor: task.anchor,
      answerKind: taskAnswerKind(task.title),
      candidates: [],
      candidateRegions: {},
    });
  }

  return items.sort((a, b) => +new Date(a.due) - +new Date(b.due));
}

export function documentLabel(doc: SourceDocument): string {
  const corrected = /corrected/i.test(doc.title);
  return corrected ? 'The corrected statement' : 'The original statement';
}

export const docById = (id: string) => getDocument(id);
