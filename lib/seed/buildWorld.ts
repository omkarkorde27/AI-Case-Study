import {
  Client, Message, RequestItem, Role, SourceDocument, Stage, STAGES, StatusEvent,
  Task, TaxReturn, Thread, User, Visibility, World, DocumentKind, ref,
} from '@/lib/types';
import { Rng, TODAY, daysFromToday } from './rng';
import {
  BANKS, BUSINESS_NAMES, EMPLOYERS, FIRST_NAMES, LAST_NAMES,
  TASK_TITLES_CLIENT, TASK_TITLES_FIRM,
} from './fixtures';
import {
  NEW_CLIENT_RETURN_ID, SEEDED_DOCS, newClientTasks, newClientThreads,
} from './onboarding';

export const FLAGSHIP_RETURN_ID = 'r_0142';
export { NEW_CLIENT_RETURN_ID };
export const PRIYA_PERSONAL_RETURN_ID = 'r_0311';
const RETURN_COUNT = 320;
/** Firm staff first names, kept out of the client pool so "Whitfield, Priya" cannot happen. */
const STAFF_FIRST_NAMES = new Set(['Priya', 'Marcus', 'Dana', 'Theo', 'Naomi', 'Elias', 'Hana', 'Bruno', 'Carla', 'Rosa', 'Owen']);
/**
 * And their surnames, for the same reason at the other end of the name. A
 * review manager called Marcus Webb whose queue opens on "Webb, Freya" reads as
 * a man reviewing his own family — which is both wrong and, in a tax practice,
 * the exact thing that should be impossible.
 */
const CAST_SURNAMES = new Set(['Raman', 'Webb', 'Whitfield', 'Lindqvist', 'Osei', 'Ferreira', 'Nakamura', 'Costa', 'Ramirez', 'Hollis', 'Okonjo']);
const clientFirstNames = (rng: Rng) => rng.pick(FIRST_NAMES.filter((f) => !STAFF_FIRST_NAMES.has(f)));
const clientLastNames = (rng: Rng) => rng.pick(LAST_NAMES.filter((l) => !CAST_SURNAMES.has(l)));
const FLAGSHIP_DOC_COUNT = 412;

const pad = (n: number, w = 4) => String(n).padStart(w, '0');

/**
 * Two clients sharing a name reads as a bug even when it is statistically fine,
 * so names are drawn with a collision check: businesses gain a location, people
 * gain a middle initial.
 */
const CITIES = ['Portland', 'Ashford', 'Redmond', 'Fairhaven', 'Kingsley', 'Northvale', 'Selby', 'Brackton'];
function uniqueName(base: string, kind: 'business' | 'individual', used: Set<string>, rng: Rng): string {
  if (!used.has(base)) { used.add(base); return base; }
  for (let i = 0; i < 24; i++) {
    const candidate = kind === 'business'
      ? `${base} (${rng.pick(CITIES)})`
      : `${base} ${String.fromCharCode(65 + rng.int(0, 25))}.`;
    if (!used.has(candidate)) { used.add(candidate); return candidate; }
  }
  used.add(`${base} ${used.size}`);
  return `${base} ${used.size}`;
}
const initialsOf = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/* ------------------------------------------------------------------ *
 * The fixed cast. Named people beat "User 4" for demo credibility, and
 * the video script can reference them without re-recording on reseed.
 * ------------------------------------------------------------------ */

function buildCast(): User[] {
  const firm = (id: string, name: string, roles: Role[], title: string, personalReturnId?: string): User => ({
    id, name, initials: initialsOf(name), roles, side: 'firm', title, personalReturnId,
  });
  const client = (id: string, name: string, roles: Role[], title: string): User => ({
    id, name, initials: initialsOf(name), roles, side: 'client', title,
  });

  return [
    // Firm — note Priya carries a personal return: challenge 05's named edge case.
    firm('u_priya', 'Priya Raman', ['preparer', 'taxpayer'], 'Senior Tax Preparer', PRIYA_PERSONAL_RETURN_ID),
    firm('u_marcus', 'Marcus Webb', ['reviewer'], 'Review Manager'),
    firm('u_dana', 'Dana Whitfield', ['firm-admin'], 'Firm Administrator'),
    firm('u_theo', 'Theo Lindqvist', ['seasonal'], 'Seasonal Preparer'),
    firm('u_naomi', 'Naomi Osei', ['preparer'], 'Tax Preparer'),
    firm('u_elias', 'Elias Ferreira', ['preparer'], 'Tax Preparer'),
    firm('u_hana', 'Hana Nakamura', ['preparer'], 'Tax Preparer'),
    firm('u_bruno', 'Bruno Costa', ['reviewer'], 'Senior Reviewer'),
    // Clients
    client('u_carla', 'Carla Ramirez', ['taxpayer'], 'Individual Client'),
    client('u_rosa', 'Rosa Delgado', ['business-owner'], 'Owner, Dutton Freight LLC'),
    client('u_owen', 'Owen Hollis', ['taxpayer'], 'Individual Client'),
  ];
}

export const PREPARER_IDS = ['u_priya', 'u_naomi', 'u_elias', 'u_hana', 'u_theo'];
export const REVIEWER_IDS = ['u_marcus', 'u_bruno'];

/* ------------------------------------------------------------------ *
 * Documents
 * ------------------------------------------------------------------ */

const BULK_KIND_WEIGHTS: readonly (readonly [DocumentKind, number])[] = [
  ['receipt', 34], ['statement', 22], ['1099-B', 18], ['1099-INT', 6],
  ['1099-DIV', 5], ['1099-NEC', 5], ['letter', 5], ['1098', 3], ['K-1', 2],
];

const DOC_KIND_WEIGHTS: readonly (readonly [DocumentKind, number])[] = [
  ['W-2', 10], ['1099-INT', 8], ['1099-DIV', 6], ['1099-NEC', 4],
  ['1099-B', 3], ['1098', 4], ['K-1', 2], ['receipt', 5], ['statement', 4], ['letter', 2],
];

const TITLE_CASE: Partial<Record<DocumentKind, string>> = {
  receipt: 'Receipt', statement: 'Statement', letter: 'Letter',
};

function issuerFor(kind: DocumentKind, rng: Rng): string {
  switch (kind) {
    case 'W-2': case '1099-NEC': return rng.pick(EMPLOYERS);
    case '1099-INT': case '1099-DIV': case '1099-B': case 'statement': return rng.pick(BANKS);
    case '1098': return `${rng.pick(BANKS)} Mortgage`;
    case 'K-1': return `${rng.pick(BUSINESS_NAMES)} LLC`;
    case 'receipt': return rng.pick([
      'Greenline Hardware', 'Fairmount Clinic', 'Cedar Grove Landscaping', 'Atlas Property Mgmt',
      'Riverside Plumbing', 'Copperfield Roofing', 'Halewood Supply', 'Norton Electrical',
    ]);
    default: return rng.pick(['Internal Revenue Service', 'State Department of Revenue']);
  }
}

/**
 * The flagship return's first eight documents are pinned rather than generated.
 * Challenge 01's narrative — a two-source sum, a conflict pair, a corrected W-2c
 * that drives an override, a superseded K-1 that makes a trace stale — only works
 * if the derivations can point at exact documents with exact values.
 * Everything after index 7 is generated, which is what supplies the volume.
 */
export const FLAGSHIP_PINNED: Array<Pick<SourceDocument, 'kind' | 'title' | 'issuer' | 'pageCount' | 'needsReview' | 'confidence'> & { supersedes?: number }> = [
  { kind: 'W-2', title: 'W-2 — Acme Robotics', issuer: 'Acme Robotics', pageCount: 1, needsReview: false, confidence: 'high' },
  { kind: 'W-2', title: 'W-2 — Beta Logistics', issuer: 'Beta Logistics', pageCount: 1, needsReview: false, confidence: 'high' },
  { kind: '1099-INT', title: '1099-INT — Orchard Bank', issuer: 'Orchard Bank', pageCount: 1, needsReview: false, confidence: 'high' },
  { kind: '1099-DIV', title: '1099-DIV — Vantage Securities', issuer: 'Vantage Securities', pageCount: 1, needsReview: true, confidence: 'medium' },
  { kind: '1099-DIV', title: '1099-DIV (corrected) — Vantage Securities', issuer: 'Vantage Securities', pageCount: 1, needsReview: true, confidence: 'medium' },
  { kind: 'W-2', title: 'W-2c (corrected) — Acme Robotics', issuer: 'Acme Robotics', pageCount: 1, needsReview: false, confidence: 'high' },
  { kind: '1098', title: '1098 — Harborline Savings Mortgage', issuer: 'Harborline Savings Mortgage', pageCount: 1, needsReview: false, confidence: 'high' },
  { kind: 'K-1', title: 'K-1 — Kestrel Property Group LLC', issuer: 'Kestrel Property Group LLC', pageCount: 2, needsReview: true, confidence: 'needs-review' },
  { kind: '1099-B', title: '1099-B — Vantage Securities', issuer: 'Vantage Securities', pageCount: 3, needsReview: false, confidence: 'high' },
  { kind: '1099-NEC', title: '1099-NEC — Fairmount University', issuer: 'Fairmount University', pageCount: 1, needsReview: false, confidence: 'high' },
  // The amended K-1 Carla uploaded after extraction had already run. Its existence
  // is what makes the stale trace actionable rather than merely flagged.
  { kind: 'K-1', title: 'K-1 (amended) — Kestrel Property Group LLC', issuer: 'Kestrel Property Group LLC', pageCount: 2, needsReview: true, confidence: 'medium' },
];

function buildDocumentsFor(
  rtn: TaxReturn, count: number, uploaderId: string, rng: Rng,
): SourceDocument[] {
  const docs: SourceDocument[] = [];
  const pinned = rtn.id === FLAGSHIP_RETURN_ID ? FLAGSHIP_PINNED : [];
  // A return only reaches hundreds of documents through receipts, statements and
  // trade confirmations. Forty W-2s would be nonsense on a CPA's screen.
  const bulk = count > 40;
  for (let i = 0; i < count; i++) {
    if (i < pinned.length) {
      const p = pinned[i];
      docs.push({
        id: `doc_${rtn.id.slice(2)}_${pad(i, 3)}`,
        returnId: rtn.id,
        clientId: rtn.clientId,
        kind: p.kind,
        title: p.title,
        issuer: p.issuer,
        uploadedAt: daysFromToday(i === 10 ? -2 : i === 7 ? -34 : -(60 - i * 4)),
        uploadedById: uploaderId,
        pageCount: p.pageCount,
        needsReview: p.needsReview,
        hasOpenThread: i === 0 || i === 3,
        confidence: p.confidence,
      });
      continue;
    }
    const kind = rng.weighted(bulk ? BULK_KIND_WEIGHTS : DOC_KIND_WEIGHTS);
    const issuer = issuerFor(kind, rng);
    // ~3% need review; that ratio is what makes "exceptions only" a dramatic collapse
    // on a 412-row list rather than a rounding error.
    const needsReview = rng.bool(0.03);
    const confidence = needsReview
      ? rng.weighted([['needs-review', 6], ['medium', 4]] as const)
      : rng.weighted([['high', 8], ['medium', 2]] as const);
    docs.push({
      id: `doc_${rtn.id.slice(2)}_${pad(i, 3)}`,
      returnId: rtn.id,
      clientId: rtn.clientId,
      kind,
      title: TITLE_CASE[kind] ? `${TITLE_CASE[kind]} — ${issuer}` : `${kind} — ${issuer}`,
      issuer,
      uploadedAt: daysFromToday(-rng.int(4, 70)),
      uploadedById: uploaderId,
      pageCount: kind === 'statement' || kind === '1099-B' ? rng.int(2, 6) : rng.int(1, 2),
      needsReview,
      hasOpenThread: rng.bool(0.05),
      confidence: confidence as SourceDocument['confidence'],
    });
  }
  return docs;
}

/* ------------------------------------------------------------------ *
 * Tasks — these are what derive status. A blocking, open, overdue task
 * is the difference between "In Progress" and a status that means something.
 * ------------------------------------------------------------------ */

function buildTasksFor(rtn: TaxReturn, rng: Rng, clientUserId: string): Task[] {
  const tasks: Task[] = [];
  const n = rng.int(1, 6);
  for (let i = 0; i < n; i++) {
    const toClient = rng.bool(0.45);
    const raw = toClient ? rng.pick(TASK_TITLES_CLIENT) : rng.pick(TASK_TITLES_FIRM);
    const title = raw.replace('{bank}', rng.pick(BANKS));
    // A return does not reach review with the client still holding something —
    // that is the gate review exists behind. Leaving those open made a
    // reviewer's queue read "review 7 lines · waiting on Freya" on the same row.
    // Both rolls happen unconditionally. Short-circuiting an `rng` call shifts
    // the whole stream from that point on, which silently reshuffles 320
    // returns and the queue built on them — the seed is only deterministic if
    // every path through this loop draws the same number of times.
    const rolledDone = rng.bool(0.4);
    const rolledBlocking = rng.bool(0.55);
    const past = STAGES.indexOf(rtn.stage) >= STAGES.indexOf('internal-review');
    const done = past ? true : rolledDone;
    tasks.push({
      id: `t_${rtn.id.slice(2)}_${pad(i, 2)}`,
      returnId: rtn.id,
      title,
      ownerId: toClient ? clientUserId : rtn.preparerId,
      ownerSide: toClient ? 'client' : 'firm',
      dueDate: daysFromToday(rng.int(-14, 21)),
      status: done ? 'done' : 'open',
      blocking: !done && rolledBlocking,
      anchor: ref('return', rtn.id),
      createdAt: daysFromToday(-rng.int(5, 40)),
    });
  }
  return tasks;
}

/* ------------------------------------------------------------------ *
 * Threads. Every thread anchors to an object — that single constraint is
 * what stops the messages surface degenerating into a generic inbox.
 * ------------------------------------------------------------------ */

/**
 * Subjects are derived from the anchor document, not drawn independently.
 * A thread titled "Which employer does this W-2 belong to?" hanging off a
 * mortgage statement is the kind of detail a careful reviewer notices, and it
 * quietly undermines everything else on the screen.
 */
const SUBJECTS_BY_KIND: Record<DocumentKind, string[]> = {
  'W-2': ['Which employer does this W-2 belong to?', 'W-2 shows a different address — still current?'],
  '1099-INT': ['Missing 1099-INT for the joint account', 'Is this interest from the joint or personal account?'],
  '1099-DIV': ['Which dividend statement is final?', 'Qualified vs ordinary split looks off'],
  '1099-NEC': ['Contract income — was this the only payer?', 'Any expenses to offset this 1099-NEC?'],
  '1099-B': ['Crypto and stock disposals in Q3', 'Cost basis missing on several lots'],
  '1098': ['Second home mortgage interest', 'Is this the primary residence?'],
  'K-1': ['Rental K-1 — timing of the amended copy', 'Passive or active participation this year?'],
  receipt: ['Charitable contribution over $250 — need receipt', 'Is this repair or improvement?'],
  statement: ['Account statement — reconciliation query', 'Two statements cover the same period'],
  letter: ['IRS notice — next steps', 'State correspondence — do we need to respond?'],
};

const FIRM_LINES = [
  'Could you confirm which account this relates to? I want to make sure it lands on the right line.',
  'We are missing one document for this section — I have added a request below.',
  'Thanks, that clears it up. I will flag it again if anything surfaces during review.',
  'No rush on this one, but it will block sign-off if it is still open next week.',
];
const CLIENT_LINES = [
  'Just checked with the bank — sending it across now.',
  'That was the joint account, not the business one.',
  'Apologies for the delay, travelling this week. Will get to it Friday.',
  'I think so, but let me dig out the paperwork to be sure.',
];
const INTERNAL_LINES = [
  'Holding this one until the client confirms — do not advance the stage yet.',
  'Prior year treated this differently. Worth a second look before review.',
  'Extraction confidence is low here; I would rather key it by hand than trust it.',
  'Agreed. Flagging it on the review checklist so it does not slip.',
];

function buildThreadsFor(
  rtn: TaxReturn, docs: SourceDocument[], rng: Rng, clientUserId: string,
): Thread[] {
  const threads: Thread[] = [];
  const n = rng.int(0, 3);
  for (let i = 0; i < n; i++) {
    const internal = rng.bool(0.35);
    const anchorDoc = docs.length ? rng.pick(docs) : null;
    const id = `th_${rtn.id.slice(2)}_${pad(i, 2)}`;
    const subject = anchorDoc
      ? rng.pick(SUBJECTS_BY_KIND[anchorDoc.kind])
      : 'General question about this return';
    const base = -rng.int(2, 25);

    // An internal thread has no client in it. Firm staff talking to each other
    // about the client is a different object from a conversation with them.
    const participantIds = internal
      ? [rtn.preparerId, rtn.reviewerId]
      : [rtn.preparerId, clientUserId];

    const messages: Message[] = [];
    const turns = rng.int(1, 4);
    // Pools are consumed without replacement so a thread never repeats itself.
    const firmPool = rng.sample(internal ? INTERNAL_LINES : FIRM_LINES, 4);
    const otherPool = rng.sample(internal ? INTERNAL_LINES : CLIENT_LINES, 4);
    for (let m = 0; m < turns; m++) {
      const fromFirst = m % 2 === 0;
      messages.push({
        id: `${id}_m${m}`,
        threadId: id,
        authorId: fromFirst ? participantIds[0] : participantIds[1],
        body: (fromFirst ? firmPool : otherPool)[Math.floor(m / 2) % 4],
        createdAt: daysFromToday(base + m),
        visibility: internal ? 'internal' : 'shared',
      });
    }

    const requests: RequestItem[] = [];
    if (rng.bool(0.5)) {
      const overdue = rng.bool(0.3);
      const kind = internal
        ? 'approve'
        : rng.weighted([['upload', 6], ['answer', 3]] as const);
      requests.push({
        id: `${id}_rq0`,
        threadId: id,
        kind: kind as RequestItem['kind'],
        prompt: internal
          ? 'Second-review this section before it advances'
          : anchorDoc
            ? `Confirm the details on ${anchorDoc.title}`
            : 'Answer the outstanding question',
        ownerId: internal ? rtn.reviewerId : clientUserId,
        dueDate: daysFromToday(overdue ? -rng.int(2, 12) : rng.int(2, 14)),
        status: rng.bool(0.35) ? 'fulfilled' : 'open',
      });
    }

    threads.push({
      id,
      returnId: rtn.id,
      anchor: anchorDoc ? ref('document', anchorDoc.id) : ref('return', rtn.id),
      subject,
      visibility: internal ? 'internal' : 'shared',
      participantIds,
      messages,
      requests,
      updatedAt: messages[messages.length - 1]?.createdAt ?? daysFromToday(base),
      resolved: rng.bool(0.2),
    });
  }
  return threads;
}

/* ------------------------------------------------------------------ *
 * The flagship's collaboration narrative, hand-authored.
 *
 * Challenge 02 needs threads that actually demonstrate something: an internal
 * note the client must not see, an overdue request with a named owner, and a
 * client who answered by attaching the wrong document. Random generation
 * produces plausible noise; it does not reliably produce those three.
 * ------------------------------------------------------------------ */

function flagshipThreads(rtn: TaxReturn): Thread[] {
  const doc = (i: number) => `doc_${rtn.id.slice(2)}_${pad(i, 3)}`;
  const m = (
    id: string, threadId: string, authorId: string, body: string, day: number,
    visibility: Visibility = 'shared',
  ): Message => ({ id, threadId, authorId, body, createdAt: daysFromToday(day), visibility });

  return [
    {
      id: 'th_0142_a',
      returnId: rtn.id,
      anchor: ref('document', doc(3)),
      subject: 'Which 1099-DIV is the final one?',
      visibility: 'shared',
      participantIds: ['u_priya', 'u_carla'],
      messages: [
        m('th_0142_a_m0', 'th_0142_a', 'u_priya', 'Hi Carla — Vantage sent through two 1099-DIVs and neither is marked as a correction. One shows $2,100 in qualified dividends, the other $2,340. Could you check with them which is final? I have left the line empty rather than guess.', -9),
        m('th_0142_a_m1', 'th_0142_a', 'u_carla', 'Will do. I think the second one came after they fixed something on the account, but let me confirm.', -8),
        m('th_0142_a_m2', 'th_0142_a', 'u_priya', 'Perfect, thank you. No rush before Friday.', -8),
      ],
      requests: [{
        id: 'th_0142_a_rq0',
        threadId: 'th_0142_a',
        kind: 'answer',
        prompt: 'Confirm with Vantage Securities which 1099-DIV is final',
        ownerId: 'u_carla',
        dueDate: daysFromToday(-4),
        status: 'open',
      }],
      updatedAt: daysFromToday(-8),
      resolved: false,
    },
    {
      // Internal: the message that makes "View as client" worth demonstrating.
      id: 'th_0142_b',
      returnId: rtn.id,
      anchor: ref('field', 'f_0142_8'),
      subject: 'Amended K-1 — re-run extraction before review?',
      visibility: 'internal',
      participantIds: ['u_priya', 'u_marcus'],
      messages: [
        m('th_0142_b_m0', 'th_0142_b', 'u_priya', 'Kestrel sent an amended K-1 two days ago. Line 8 still shows the figure from the original, so the trace is flagged stale. I would rather re-run than eyeball the diff.', -2, 'internal'),
        m('th_0142_b_m1', 'th_0142_b', 'u_marcus', 'Agreed. Hold the QBI approval until that settles — if Box 2 moved, the 20% deduction moves with it.', -1, 'internal'),
      ],
      requests: [{
        id: 'th_0142_b_rq0',
        threadId: 'th_0142_b',
        kind: 'approve',
        prompt: 'Re-run extraction against the amended K-1, then re-check QBI',
        ownerId: 'u_priya',
        dueDate: daysFromToday(2),
        status: 'open',
      }],
      updatedAt: daysFromToday(-1),
      resolved: false,
    },
    {
      // The client answered — with the wrong document.
      id: 'th_0142_c',
      returnId: rtn.id,
      anchor: ref('document', doc(7)),
      subject: 'Rental property — K-1 for 2025',
      visibility: 'shared',
      participantIds: ['u_priya', 'u_carla'],
      messages: [
        m('th_0142_c_m0', 'th_0142_c', 'u_priya', 'Could you send the 2025 K-1 from Kestrel when it arrives? We have last year’s on file but not this one.', -12),
        m('th_0142_c_m1', 'th_0142_c', 'u_carla', 'Attached — I think this is the right one?', -11),
        m('th_0142_c_m2', 'th_0142_c', 'u_priya', 'That one is the 2024 statement — same form, prior year. No problem at all, the 2025 one should say “2025” in the top right. Kestrel usually issues in early March.', -11),
        m('th_0142_c_m3', 'th_0142_c', 'u_carla', 'Got it, found the right one. Uploaded just now.', -2),
      ],
      requests: [{
        id: 'th_0142_c_rq0',
        threadId: 'th_0142_c',
        kind: 'upload',
        prompt: 'Upload the 2025 K-1 from Kestrel Property Group',
        ownerId: 'u_carla',
        dueDate: daysFromToday(-6),
        status: 'fulfilled',
        fulfilledNote: 'Amended K-1 received 10 Mar',
      }],
      updatedAt: daysFromToday(-2),
      resolved: false,
    },
  ];
}

function flagshipTasks(rtn: TaxReturn): Task[] {
  const t = (
    id: string, title: string, ownerId: string, ownerSide: 'firm' | 'client',
    due: number, blocking: boolean, status: 'open' | 'done', anchor: Task['anchor'],
  ): Task => ({
    id, returnId: rtn.id, title, ownerId, ownerSide,
    dueDate: daysFromToday(due), status, blocking, anchor, createdAt: daysFromToday(-20),
  });

  return [
    t('t_0142_00', 'Confirm which 1099-DIV is final', 'u_carla', 'client', -4, true, 'open', ref('document', 'doc_0142_003')),
    t('t_0142_01', 'Re-run extraction against the amended K-1', 'u_priya', 'firm', 2, true, 'open', ref('field', 'f_0142_8')),
    t('t_0142_02', 'Second review before client sign-off', 'u_marcus', 'firm', 6, false, 'open', ref('return', rtn.id)),
    t('t_0142_03', 'Upload your 2025 W-2', 'u_carla', 'client', -30, false, 'done', ref('document', 'doc_0142_000')),
    t('t_0142_04', 'Reconcile W-2 wages against payroll summary', 'u_priya', 'firm', -12, false, 'done', ref('field', 'f_0142_1a')),
  ];
}

/* ------------------------------------------------------------------ *
 * Status history
 * ------------------------------------------------------------------ */

const STAGE_SUMMARY: Record<Stage, string> = {
  intake: 'Engagement letter signed and return opened',
  documents: 'Document collection started',
  preparation: 'Preparation began',
  'internal-review': 'Sent for internal review',
  'client-signoff': 'Sent to client for sign-off',
  'e-file': 'Queued for e-file transmission',
  filed: 'Accepted by the IRS',
};

function buildStatusEvents(rtn: TaxReturn, rng: Rng): StatusEvent[] {
  const idx = STAGES.indexOf(rtn.stage);
  const events: StatusEvent[] = [];
  let day = -(idx * rng.int(3, 9) + rng.int(4, 12));
  for (let i = 0; i <= idx; i++) {
    events.push({
      id: `se_${rtn.id.slice(2)}_${i}`,
      returnId: rtn.id,
      stage: STAGES[i],
      at: i === idx ? rtn.stageEnteredAt : daysFromToday(day),
      actorId: i >= 3 ? rtn.reviewerId : rtn.preparerId,
      summary: STAGE_SUMMARY[STAGES[i]],
    });
    day += rng.int(2, 8);
  }
  return events;
}

/* ------------------------------------------------------------------ *
 * buildWorld
 * ------------------------------------------------------------------ */

let cached: World | null = null;

export function buildWorld(seed = 42): World {
  if (cached) return cached;
  const rng = new Rng(seed);
  const users = buildCast();
  const clients: Client[] = [];
  const returns: TaxReturn[] = [];
  const tasks: Task[] = [];
  const threads: Thread[] = [];
  const statusEvents: StatusEvent[] = [];
  const documents: SourceDocument[] = [];
  const usedNames = new Set<string>();

  for (let i = 1; i <= RETURN_COUNT; i++) {
    const rid = `r_${pad(i)}`;
    const isFlagship = rid === FLAGSHIP_RETURN_ID;
    const isNewClient = rid === NEW_CLIENT_RETURN_ID;
    const isPriyaPersonal = rid === PRIYA_PERSONAL_RETURN_ID;

    // --- client -----------------------------------------------------
    let clientId: string, clientName: string, kind: Client['kind'], contactId: string;
    if (isFlagship) {
      clientId = 'c_ramirez'; clientName = 'Ramirez, Carla & Daniel'; kind = 'individual'; contactId = 'u_carla';
    } else if (isNewClient) {
      clientId = 'c_hollis'; clientName = 'Hollis, Owen'; kind = 'individual'; contactId = 'u_owen';
    } else if (isPriyaPersonal) {
      clientId = 'c_raman'; clientName = 'Raman, Priya'; kind = 'individual'; contactId = 'u_priya';
    } else if (rng.bool(0.28)) {
      clientId = `c_${pad(i)}`;
      clientName = uniqueName(`${rng.pick(BUSINESS_NAMES)} LLC`, 'business', usedNames, rng);
      kind = 'business';
      contactId = `u_c${pad(i)}`;
      users.push({
        id: contactId, name: `${clientFirstNames(rng)} ${clientLastNames(rng)}`,
        initials: '', roles: ['business-owner'], side: 'client', title: `Owner, ${clientName}`,
      });
    } else {
      clientId = `c_${pad(i)}`;
      const nm = `${clientFirstNames(rng)} ${clientLastNames(rng)}`;
      clientName = uniqueName(`${nm.split(' ')[1]}, ${nm.split(' ')[0]}`, 'individual', usedNames, rng);
      kind = 'individual';
      contactId = `u_c${pad(i)}`;
      users.push({
        id: contactId, name: nm, initials: '', roles: ['taxpayer'], side: 'client', title: 'Individual Client',
      });
    }
    const contact = users.find((u) => u.id === contactId)!;
    if (!contact.initials) contact.initials = initialsOf(contact.name);
    clients.push({ id: clientId, name: clientName, kind, since: rng.int(2014, 2025), primaryContactUserId: contactId });

    // --- return -----------------------------------------------------
    const formType: TaxReturn['formType'] =
      kind === 'business' ? rng.weighted([['1120-S', 3], ['1065', 1]] as const) : '1040';
    // Pass-throughs were due 16 March. By early April they have either been filed
    // or put on extension to 15 September — which is what actually happens, and
    // what leaves individual returns as the work in front of you.
    const extended = formType !== '1040' && rng.bool(0.45);
    const deadline = formType === '1040'
      ? '2026-04-15T00:00:00Z'
      : extended ? '2026-09-15T00:00:00Z' : '2026-03-16T00:00:00Z';

    const stage: Stage = isNewClient
      ? 'intake'
      : isFlagship
        ? 'preparation'
        : formType !== '1040' && !extended
          // A pass-through past its deadline that was not extended is filed.
          ? rng.weighted([['filed', 8], ['e-file', 1]] as const)
          : rng.weighted([
              ['intake', 2], ['documents', 5], ['preparation', 6], ['internal-review', 4],
              ['client-signoff', 3], ['e-file', 1], ['filed', 3],
            ] as const);

    const rtn: TaxReturn = {
      id: rid,
      clientId,
      taxYear: 2025,
      formType,
      stage,
      // Owen's preparer is pinned, not drawn. Every line of his onboarding copy
      // names Priya; leaving it to the RNG makes that true by luck.
      preparerId: isFlagship || isNewClient ? 'u_priya' : isPriyaPersonal ? 'u_naomi' : rng.pick(PREPARER_IDS),
      reviewerId: isFlagship || isPriyaPersonal ? 'u_marcus' : rng.pick(REVIEWER_IDS),
      deadline,
      stageEnteredAt: daysFromToday(isFlagship ? -1 : -rng.int(1, 26)),
      snoozedUntil: !isFlagship && rng.bool(0.06) ? daysFromToday(rng.int(2, 10)) : undefined,
      filedAt: stage === 'filed' ? daysFromToday(-rng.int(3, 30)) : undefined,
      documentCount: 0,
      itemCount: 0,
    };
    returns.push(rtn);

    // --- documents, tasks, threads, history -------------------------
    const docCount = isFlagship ? FLAGSHIP_DOC_COUNT : rng.int(3, 14);
    // Owen has exactly what a new client has: a signed engagement letter and
    // nothing else. Everything on his return arrives because he uploads it.
    const docs = isNewClient
      ? [...SEEDED_DOCS]
      : buildDocumentsFor(rtn, docCount, contactId, rng);
    if (isFlagship) {
      // The corrected W-2c supersedes the original W-2. That is what makes Line 25a's
      // override defensible rather than arbitrary.
      docs[0].supersededByDocumentId = docs[5].id;
      // The amended K-1 supersedes the original, which is what Line 8's stale
      // trace points at — and what re-running extraction resolves against.
      docs[7].supersededByDocumentId = docs[10].id;
    }
    rtn.documentCount = docs.length;
    rtn.itemCount = docs.length + rng.int(20, 60) + (isFlagship ? 780 : 0);
    documents.push(...docs);

    if (isFlagship) {
      tasks.push(...flagshipTasks(rtn));
      threads.push(...flagshipThreads(rtn));
    } else if (isNewClient) {
      tasks.push(...newClientTasks());
      threads.push(...newClientThreads());
    } else {
      tasks.push(...buildTasksFor(rtn, rng, contactId));
      threads.push(...buildThreadsFor(rtn, docs.slice(0, 30), rng, contactId));
    }
    statusEvents.push(...buildStatusEvents(rtn, rng));
  }

  cached = {
    users, clients, returns, tasks, threads, statusEvents, documents,
    fields: [], derivations: [], questions: [], insights: [],
    flagshipReturnId: FLAGSHIP_RETURN_ID,
    newClientReturnId: NEW_CLIENT_RETURN_ID,
  };
  return cached;
}

export const world = () => buildWorld();
export { TODAY };
