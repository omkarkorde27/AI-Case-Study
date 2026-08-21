import { AIInsight, ReturnField } from '@/lib/types';
import { FieldTrace } from '@/lib/graph';
import { Resolution, RerunRecord, ReviewVerdict, WorkState } from './model';

/* ==================================================================
   The reviewer's unit of work.

   A preparer's unit is the exception: a line still carrying a question. A
   reviewer's is not — by the time a return reaches review there are no open
   questions left, and the 33 lines all look settled.

   What a reviewer is actually for is the small set of lines whose value exists
   because a person decided something. A reviewer made to re-read the whole
   return is a reviewer who rubber-stamps it, so the queue here is the diff,
   not the document.
   ================================================================== */

export type ReviewItemKind =
  /** A figure escalated for sign-off, or one the form marks as needing it. */
  | 'approval'
  /** A human replaced the AI's number. */
  | 'override'
  /** Re-extracted after the source document was superseded. */
  | 'rerun'
  /** Settled on something the client said rather than a document. */
  | 'client-answer'
  /** The client asserted the figure; no document backs it. */
  | 'attested'
  /** AI read it, the preparer agreed. Informational — not blocking. */
  | 'accepted';

export type ReviewItem = {
  field: ReturnField;
  kind: ReviewItemKind;
  /** One line: what a person did to this figure. */
  what: string;
  /** Who did it, where we know. */
  who: string | null;
  at: string | null;
  /** Where the number moved, for the kinds where it moved. */
  from?: number | null;
  to?: number | null;
  insight: AIInsight | null;
  trace: FieldTrace | null;
  /** Carried through so the card can render the *settled* insight, not the original alarm. */
  resolution: Resolution | null;
  rerun: RerunRecord | null;
  verdict: ReviewVerdict | null;
  /** Whether the return can be released without a verdict on this. */
  blocking: boolean;
};

export type ReviewSummary = {
  items: ReviewItem[];
  /** Still needs a verdict from him. */
  outstanding: ReviewItem[];
  approved: ReviewItem[];
  queried: ReviewItem[];
  /** Lines nobody touched — stated, never listed. */
  untouched: number;
  linesTotal: number;
  /** Every blocking item approved, none queried. */
  ready: boolean;
};

/**
 * A line is on the reviewer's list when its value rests on a judgement — never
 * because it merely exists. Straight-through extractions that the preparer
 * agreed with are counted and collapsed: they are evidence the return was
 * checked, not work.
 */
export function reviewFor(
  fields: ReturnField[],
  work: WorkState,
  opts: { clientAnsweredFieldIds: Set<string> },
  lookup: {
    insight: (fieldId: string) => AIInsight | null;
    trace: (fieldId: string) => FieldTrace | null;
    supersededValue: (fieldId: string) => number | null;
  },
): ReviewSummary {
  const items: ReviewItem[] = [];

  for (const field of fields) {
    const resolution: Resolution | null = work.resolutions[field.id] ?? null;
    const rerun: RerunRecord | null = work.reruns[field.id] ?? null;
    const verdict = work.reviews[field.id] ?? null;

    let kind: ReviewItemKind | null = null;
    let what = '';
    let who: string | null = null;
    let at: string | null = null;
    let from: number | null | undefined;
    let to: number | null | undefined;

    if (resolution?.kind === 'escalated' || field.state === 'needs-approval') {
      kind = 'approval';
      what = resolution?.kind === 'escalated'
        ? 'Escalated to you for sign-off'
        : 'The form marks this as needing a reviewer';
      who = resolution?.kind === 'escalated' ? resolution.by : null;
      at = resolution?.kind === 'escalated' ? resolution.at : null;
    } else if (resolution?.kind === 'corrected') {
      kind = 'override';
      what = 'Replaced the extracted figure';
      who = resolution.by; at = resolution.at;
      from = resolution.from; to = resolution.value;
    } else if (field.state === 'overridden') {
      kind = 'override';
      what = 'Replaced the extracted figure';
      from = lookup.supersededValue(field.id); to = field.value;
    } else if (rerun?.kind === 'rerun') {
      kind = 'rerun';
      what = 'Re-extracted after the source was superseded';
      who = rerun.by; at = rerun.at;
      from = rerun.from; to = rerun.to;
    } else if (resolution?.kind === 'accepted' && opts.clientAnsweredFieldIds.has(field.id)) {
      kind = 'client-answer';
      what = 'Settled on the client’s answer, not a document';
      who = resolution.by; at = resolution.at;
    } else if (field.provenance === 'client-attested') {
      kind = 'attested';
      what = 'The client gave us this figure — no document backs it';
    } else if (resolution?.kind === 'accepted') {
      kind = 'accepted';
      what = 'AI read it, the preparer agreed';
      who = resolution.by; at = resolution.at;
    }

    // A line you gave a verdict on stays on the list even after the return is
    // filed and every field is locked. Otherwise the record of what was signed
    // off disappears at exactly the moment it starts mattering.
    if (!kind && verdict) { kind = 'approval'; what = 'Signed off during review'; }
    if (!kind) continue;
    items.push({
      field, kind, what, who, at, from, to,
      insight: lookup.insight(field.id),
      trace: lookup.trace(field.id),
      resolution, rerun,
      verdict,
      // Everything except a straight-through extraction the preparer agreed
      // with needs him to say something before the return can leave.
      blocking: kind !== 'accepted',
    });
  }

  const blocking = items.filter((i) => i.blocking);
  const approved = items.filter((i) => i.verdict?.kind === 'approved');
  const queried = items.filter((i) => i.verdict?.kind === 'queried');
  const outstanding = blocking.filter((i) => !i.verdict);

  return {
    items,
    outstanding,
    approved,
    queried,
    untouched: fields.length - items.length,
    linesTotal: fields.length,
    ready: outstanding.length === 0 && queried.length === 0 && blocking.length > 0,
  };
}

export const REVIEW_KIND_LABEL: Record<ReviewItemKind, string> = {
  approval: 'Needs your sign-off',
  override: 'Preparer overrode the AI',
  rerun: 'Re-extracted',
  'client-answer': 'Settled on the client’s word',
  attested: 'Client-attested',
  accepted: 'Checked',
};

export const REVIEW_KIND_TONE: Record<ReviewItemKind, 'warn' | 'ai' | 'brand' | 'neutral'> = {
  approval: 'warn',
  override: 'ai',
  rerun: 'ai',
  'client-answer': 'brand',
  attested: 'warn',
  accepted: 'neutral',
};
