/**
 * Meridian — domain model.
 *
 * One graph, ten challenges. The primitive that makes that possible is `Ref`:
 * a typed pointer. Threads anchor to a Ref, tasks anchor to a Ref, AI evidence
 * points at a Ref, and navigation resolves a Ref. Build the resolver once and
 * challenges 01, 02, 04 and 09 stop being separate problems.
 */

export type RefType =
  | 'return'
  | 'document'
  | 'field'
  | 'thread'
  | 'task'
  | 'question'
  | 'client'
  | 'user';

export type Ref = { type: RefType; id: string };

export const ref = (type: RefType, id: string): Ref => ({ type, id });
export const refKey = (r: Ref) => `${r.type}:${r.id}`;
export const parseRefKey = (key: string): Ref => {
  const [type, ...rest] = key.split(':');
  return { type: type as RefType, id: rest.join(':') };
};
export const sameRef = (a: Ref | null | undefined, b: Ref | null | undefined) =>
  !!a && !!b && a.type === b.type && a.id === b.id;

/* ------------------------------------------------------------------ *
 * Challenge 08 — the affordance vocabulary.
 *
 * Two orthogonal axes, deliberately separated:
 *   ValueState  = what you can DO with it   (interaction affordance)
 *   Provenance  = where it CAME FROM        (origin / trust)
 *
 * Collapsing these into one enum is the usual mistake; it forces choices
 * like "is `locked` a state or a source?" and the vocabulary rots.
 * ------------------------------------------------------------------ */

export type ValueState =
  | 'readonly'        // fixed reference value, no chrome
  | 'derived'         // calculated — click for the formula
  | 'editable'        // directly editable
  | 'ai-unverified'   // AI produced it, nobody has checked it
  | 'ai-verified'     // AI produced it, a human confirmed it
  | 'needs-approval'  // awaiting a reviewer
  | 'locked'          // immutable, with a reason
  | 'conflict'        // sources disagree, no value chosen
  | 'overridden';     // a human replaced the AI value

export type Provenance =
  | 'extracted'       // lifted from a source document region
  | 'derived'         // computed from other fields
  | 'client-attested' // the client told us, no document
  | 'manual'          // firm staff typed it
  | 'carryforward'    // pulled from the prior tax year
  | 'conflict'        // two sources disagree
  | 'none';           // nothing yet

export type ConfidenceBand = 'high' | 'medium' | 'needs-review';

/* ------------------------------------------------------------------ *
 * People and roles — challenge 05
 * ------------------------------------------------------------------ */

export type Role =
  | 'taxpayer'
  | 'business-owner'
  | 'preparer'
  | 'reviewer'
  | 'firm-admin'
  | 'seasonal';

export type User = {
  id: string;
  name: string;
  initials: string;
  roles: Role[];
  side: 'firm' | 'client';
  title: string;
  /** A firm employee who also has a personal return in the system. */
  personalReturnId?: string;
};

export type Client = {
  id: string;
  name: string;
  kind: 'individual' | 'business';
  since: number;
  primaryContactUserId: string;
};

/* ------------------------------------------------------------------ *
 * Returns, status and progress — challenge 06
 * ------------------------------------------------------------------ */

/** Fixed pipeline. Status is derived from this + open blocking tasks, never typed. */
export const STAGES = [
  'intake',
  'documents',
  'preparation',
  'internal-review',
  'client-signoff',
  'e-file',
  'filed',
] as const;
export type Stage = (typeof STAGES)[number];

export type TaxReturn = {
  id: string;
  clientId: string;
  taxYear: number;
  formType: '1040' | '1120-S' | '1065';
  stage: Stage;
  preparerId: string;
  reviewerId: string;
  deadline: string;        // ISO
  stageEnteredAt: string;  // ISO — drives "days in stage"
  snoozedUntil?: string;
  filedAt?: string;
  /** Denormalised for the queue; cheap to keep honest because seeding is deterministic. */
  documentCount: number;
  itemCount: number;
};

export type StatusEvent = {
  id: string;
  returnId: string;
  stage: Stage;
  at: string;
  actorId: string;
  summary: string;
};

/** The triplet. Never a single word. */
export type DerivedStatus = {
  stage: Stage;
  stageIndex: number;
  owner: User | null;
  ownerSide: 'firm' | 'client' | 'none';
  blockers: Task[];
  overdueBlockers: Task[];
  daysInStage: number;
  daysToDeadline: number;
  isBlocked: boolean;
  nextAction: string;
  clientHeadline: string;
  clientSubhead: string;
};

/* ------------------------------------------------------------------ *
 * Return content
 * ------------------------------------------------------------------ */

export type ReturnSection = {
  id: string;
  returnId: string;
  key: string;
  title: string;
  order: number;
};

export type ReturnField = {
  id: string;
  returnId: string;
  sectionKey: string;
  line: string;              // "1a", "2b", "11" …
  label: string;
  value: number | null;
  state: ValueState;
  provenance: Provenance;
  derivationId?: string;
  insightId?: string;
  lockedReason?: string;
  /** Set when an upstream correction means this needs recomputing — challenge 10. */
  needsRecompute?: boolean;
};

export type DerivationInput =
  | {
      kind: 'extraction';
      extractionId: string;
      label: string;
      value: number;
      documentId: string;
      regionId: string;
      page: number;
      confidence: number;
    }
  | { kind: 'field'; fieldId: string; label: string; value: number }
  | { kind: 'literal'; label: string; value: number };

export type Derivation = {
  id: string;
  fieldId: string;
  kind: 'extract' | 'sum' | 'formula' | 'manual' | 'override' | 'carryforward' | 'conflict';
  formula?: string;
  note?: string;
  inputs: DerivationInput[];
  appliedAt: string;
  appliedBy: string; // userId or 'system'
  /** For overrides: what the AI originally said. */
  supersededValue?: number;
  supersededBy?: string;
  /** For stale traces: source document changed after extraction. */
  staleSince?: string;
  /** The document that superseded the source — what a re-run resolves against. */
  supersedingDocumentId?: string;
  /**
   * Not every figure comes from a document. Rather than pretend one exists,
   * evidence can point at the questionnaire answer that produced it — the
   * evidence pane is a pattern, not a document viewer.
   */
  evidence?: { kind: 'questionnaire'; questionId: string };
  /**
   * How to recalculate this line when something upstream changes.
   *
   * Deliberately a small vocabulary rather than an expression engine: a
   * prototype needs three rules, and an evaluator would be more machinery than
   * the thing it evaluates.
   */
  recomputeRule?:
    | { kind: 'sum' }                       // add the source values
    | { kind: 'scale'; factor: number }     // add the sources, then scale
    | { kind: 'taxTable'; fromFieldId: string }; // run the bracket table
};

/* ------------------------------------------------------------------ *
 * Documents — challenges 01 and 09
 * ------------------------------------------------------------------ */

export type DocumentKind =
  | 'W-2'
  | '1099-INT'
  | '1099-DIV'
  | '1099-NEC'
  | '1099-B'
  | '1098'
  | 'K-1'
  | 'receipt'
  | 'statement'
  | 'letter';

export type SourceDocument = {
  id: string;
  returnId: string;
  clientId: string;
  kind: DocumentKind;
  title: string;
  issuer: string;
  uploadedAt: string;
  uploadedById: string;
  pageCount: number;
  /** Denormalised flags so the 400-row list can filter without loading pages. */
  needsReview: boolean;
  hasOpenThread: boolean;
  confidence: ConfidenceBand;
  supersededByDocumentId?: string;
};

/** A box on a rendered form. Coordinates are % of page, so highlight is pure CSS. */
export type Region = {
  id: string;
  documentId: string;
  page: number;
  box: string;      // "Box 1", "Line 2a" …
  label: string;
  rawValue: string;
  x: number; y: number; w: number; h: number; // percentages
};

export type DocPage = {
  documentId: string;
  page: number;
  regions: Region[];
};

/* ------------------------------------------------------------------ *
 * Work, collaboration — challenges 02 and 06
 * ------------------------------------------------------------------ */

export type Task = {
  id: string;
  returnId: string;
  title: string;
  ownerId: string;
  ownerSide: 'firm' | 'client';
  dueDate: string;
  status: 'open' | 'done';
  /** Blocking tasks are what stop a stage advancing — they drive derived status. */
  blocking: boolean;
  anchor: Ref;
  createdAt: string;
};

export type Visibility = 'internal' | 'shared';

export type Message = {
  id: string;
  threadId: string;
  authorId: string;
  body: string;
  createdAt: string;
  visibility: Visibility;
  requestId?: string;
};

export type RequestItem = {
  id: string;
  threadId: string;
  kind: 'upload' | 'answer' | 'approve';
  prompt: string;
  ownerId: string;
  dueDate: string;
  status: 'open' | 'fulfilled' | 'rejected';
  fulfilledNote?: string;
};

/** Threads cannot exist without an anchor. That single rule is what stops this becoming an inbox. */
export type Thread = {
  id: string;
  returnId: string;
  anchor: Ref;
  subject: string;
  visibility: Visibility;
  participantIds: string[];
  messages: Message[];
  requests: RequestItem[];
  updatedAt: string;
  resolved: boolean;
};

export type Question = {
  id: string;
  returnId: string;
  sectionKey: string;
  prompt: string;
  helpText?: string;
  answer?: string;
  state: 'unanswered' | 'answered' | 'needs-followup';
  anchor?: Ref;
};

/* ------------------------------------------------------------------ *
 * Simulated AI — challenge 10
 * ------------------------------------------------------------------ */

export type Alternative = { value: string; confidence: number; why: string };

export type AIInsight = {
  id: string;
  target: Ref;
  kind: 'extraction' | 'recommendation' | 'warning' | 'correction';
  /** What it concluded. */
  claim: string;
  /** What it actually did — phrased as an action, not a capability boast. */
  action: string;
  confidence: number;
  confidenceBand: ConfidenceBand;
  /** One sentence, plain language. */
  reasoning: string;
  /** Clickable — resolves to the exact source region. Reuses challenge 01. */
  evidence: Ref[];
  evidenceLabels: string[];
  /** What the AI could NOT check. Naming your blind spots is what earns trust. */
  uncertainty: string | null;
  suggestedAction: string;
  alternatives: Alternative[];
  model: string;
  generatedAt: string;
};

/* ------------------------------------------------------------------ *
 * The world
 * ------------------------------------------------------------------ */

export type World = {
  users: User[];
  clients: Client[];
  returns: TaxReturn[];
  tasks: Task[];
  threads: Thread[];
  statusEvents: StatusEvent[];
  documents: SourceDocument[];
  /** Deep content exists for the flagship + a few others; the rest is lazily generated. */
  fields: ReturnField[];
  derivations: Derivation[];
  questions: Question[];
  insights: AIInsight[];
  flagshipReturnId: string;
  newClientReturnId: string;
};
