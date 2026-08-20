import {
  AIInsight, ConfidenceBand, Derivation, DerivationInput, Provenance, Question,
  ReturnField, ValueState, ref,
} from '@/lib/types';
import { Rng, daysFromToday, hashString } from './rng';
import { FORM_1040, QUESTION_BANK } from './fixtures';
import { FLAGSHIP_RETURN_ID } from './buildWorld';
import { regionId } from './documents';

export type ReturnContent = {
  fields: ReturnField[];
  derivations: Derivation[];
  questions: Question[];
  insights: AIInsight[];
};

const bandOf = (c: number): ConfidenceBand =>
  c >= 0.92 ? 'high' : c >= 0.75 ? 'medium' : 'needs-review';

/* ------------------------------------------------------------------ *
 * Flagship narrative — hand-authored.
 *
 * The generator below can produce a thousand plausible returns, but a demo
 * needs one return where every edge case in challenge 01 is present, the
 * arithmetic actually ties out, and the numbers match the pinned documents.
 * A CPA glancing at a return that does not add up stops trusting the whole
 * prototype, so this is worth authoring by hand.
 * ------------------------------------------------------------------ */

const D = '0142';
const doc = (i: number) => `doc_${D}_${String(i).padStart(3, '0')}`;

const ext = (
  i: number, box: string, label: string, value: number, confidence: number, page = 1,
): DerivationInput => ({
  kind: 'extraction',
  extractionId: `x_${D}_${i}_${box.replace(/\W/g, '')}`,
  label,
  value,
  documentId: doc(i),
  regionId: regionId(doc(i), box),
  page,
  confidence,
});

const fld = (line: string, label: string, value: number): DerivationInput => ({
  kind: 'field', fieldId: `f_${D}_${line}`, label, value,
});
const lit = (label: string, value: number): DerivationInput => ({ kind: 'literal', label, value });

type Spec = {
  line: string;
  value: number | null;
  state: ValueState;
  provenance: Provenance;
  lockedReason?: string;
  derivation?: Omit<Derivation, 'id' | 'fieldId'>;
  insight?: Omit<AIInsight, 'id' | 'target' | 'generatedAt' | 'model' | 'confidenceBand'>;
};

const FLAGSHIP: Spec[] = [
  {
    line: '1a', value: 96600, state: 'ai-verified', provenance: 'extracted',
    derivation: {
      kind: 'sum',
      formula: 'W-2 (Acme Robotics) Box 1 + W-2 (Beta Logistics) Box 1',
      inputs: [
        ext(0, 'Box 1', 'W-2 · Acme Robotics · Box 1', 84200, 0.97),
        ext(1, 'Box 1', 'W-2 · Beta Logistics · Box 1', 12400, 0.96),
      ],
      appliedAt: daysFromToday(-9), appliedBy: 'system',
    },
    insight: {
      kind: 'extraction',
      claim: 'Wages total $96,600 across two employers',
      action: 'Read Box 1 from both W-2s and added them',
      confidence: 0.96,
      reasoning: 'Both forms list the same taxpayer SSN and tax year, so their Box 1 values sum onto line 1a.',
      evidence: [ref('document', doc(0)), ref('document', doc(1))],
      evidenceLabels: ['W-2 · Acme Robotics · Box 1', 'W-2 · Beta Logistics · Box 1'],
      uncertainty: null,
      suggestedAction: 'No action needed — both sources agree with the payroll summary.',
      alternatives: [],
    },
  },
  { line: '1z', value: 96600, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 1a + lines 1b–1h (all zero)', inputs: [fld('1a', 'Line 1a · Wages from W-2', 96600)], appliedAt: daysFromToday(-9), appliedBy: 'system' } },
  {
    line: '2a', value: 340, state: 'ai-verified', provenance: 'extracted',
    derivation: { kind: 'extract', inputs: [ext(2, 'Box 8', '1099-INT · Orchard Bank · Box 8', 340, 0.95)], appliedAt: daysFromToday(-9), appliedBy: 'system' },
  },
  {
    line: '2b', value: 840, state: 'ai-unverified', provenance: 'derived',
    derivation: {
      kind: 'formula',
      formula: '1099-INT Box 1 − municipal bond interest excluded under §103',
      note: 'The exclusion is the Box 8 amount reported on the same form.',
      inputs: [
        ext(2, 'Box 1', '1099-INT · Orchard Bank · Box 1', 1180, 0.95),
        ext(2, 'Box 8', 'Less: tax-exempt interest (Box 8)', -340, 0.95),
      ],
      appliedAt: daysFromToday(-9), appliedBy: 'system',
    },
    insight: {
      kind: 'recommendation',
      claim: 'Taxable interest is $840, not the $1,180 shown on the form',
      action: 'Subtracted the Box 8 tax-exempt portion from Box 1',
      confidence: 0.88,
      reasoning: 'Box 8 reports municipal interest, which is excluded from taxable interest under §103.',
      evidence: [ref('document', doc(2))],
      evidenceLabels: ['1099-INT · Orchard Bank · Boxes 1 and 8'],
      uncertainty: 'Could not confirm the bonds are in-state, which would also affect the state return.',
      suggestedAction: 'Verify the municipal issuer state before preparing the state return.',
      alternatives: [{ value: '$1,180', confidence: 0.11, why: 'If the Box 8 amount were reported in error' }],
    },
  },
  {
    line: '3a', value: null, state: 'conflict', provenance: 'conflict',
    derivation: {
      kind: 'conflict',
      note: 'Two 1099-DIVs from the same payer report different qualified dividend amounts.',
      inputs: [
        ext(3, 'Box 1b', '1099-DIV · Vantage Securities · Box 1b', 2100, 0.93),
        ext(4, 'Box 1b', '1099-DIV (corrected) · Vantage Securities · Box 1b', 2340, 0.91),
      ],
      appliedAt: daysFromToday(-6), appliedBy: 'system',
    },
    insight: {
      kind: 'warning',
      claim: 'Two documents disagree on qualified dividends',
      action: 'Held the field empty rather than picking a value',
      confidence: 0.42,
      reasoning: 'A corrected 1099-DIV arrived after the original, but neither is marked as superseding the other.',
      evidence: [ref('document', doc(3)), ref('document', doc(4))],
      evidenceLabels: ['1099-DIV · original · Box 1b', '1099-DIV · corrected · Box 1b'],
      uncertainty: 'Cannot tell which form the payer considers authoritative — the correction box is not checked on either.',
      suggestedAction: 'Ask the client to confirm with Vantage Securities which statement is final.',
      alternatives: [
        { value: '$2,340', confidence: 0.54, why: 'The later-issued form, if it is genuinely a correction' },
        { value: '$2,100', confidence: 0.38, why: 'The original, if the second form was issued in error' },
      ],
    },
  },
  { line: '3b', value: 2580, state: 'ai-unverified', provenance: 'extracted',
    derivation: { kind: 'extract', inputs: [ext(4, 'Box 1a', '1099-DIV (corrected) · Box 1a', 2580, 0.91)], appliedAt: daysFromToday(-6), appliedBy: 'system' } },
  {
    line: '4b', value: 7500, state: 'editable', provenance: 'client-attested',
    derivation: {
      kind: 'manual',
      note: 'Reported by the client in the questionnaire. No 1099-R has been uploaded.',
      inputs: [lit('Client questionnaire · "IRA withdrawals in 2025"', 7500)],
      appliedAt: daysFromToday(-11), appliedBy: 'u_carla',
    },
  },
  { line: '5b', value: 0, state: 'readonly', provenance: 'none' },
  { line: '7', value: 4310, state: 'ai-unverified', provenance: 'extracted',
    derivation: { kind: 'extract', note: 'Netted across 148 trade confirmations.', inputs: [lit('Schedule D · net short and long term', 4310)], appliedAt: daysFromToday(-5), appliedBy: 'system' } },
  {
    line: '8', value: 22400, state: 'ai-unverified', provenance: 'extracted',
    derivation: {
      kind: 'extract',
      inputs: [ext(7, 'Box 2', 'K-1 · Kestrel Property Group · Box 2', 22400, 0.9, 1)],
      appliedAt: daysFromToday(-14), appliedBy: 'system',
      staleSince: daysFromToday(-2),
    },
    insight: {
      kind: 'warning',
      claim: 'The source document changed after this value was extracted',
      action: 'Flagged the trace as stale instead of silently re-extracting',
      confidence: 0.7,
      reasoning: 'An amended K-1 was uploaded two days ago; this figure came from the version before it.',
      evidence: [ref('document', doc(7))],
      evidenceLabels: ['K-1 · Kestrel Property Group LLC'],
      uncertainty: 'Have not compared the two versions — the amendment may not touch Box 2 at all.',
      suggestedAction: 'Re-run extraction against the amended K-1, then confirm the rental figure.',
      alternatives: [],
    },
  },
  { line: '9', value: 134230, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Lines 1z + 2b + 3b + 4b + 5b + 7 + 8',
      inputs: [fld('1z', 'Line 1z', 96600), fld('2b', 'Line 2b', 840), fld('3b', 'Line 3b', 2580), fld('4b', 'Line 4b', 7500), fld('5b', 'Line 5b', 0), fld('7', 'Line 7', 4310), fld('8', 'Line 8', 22400)],
      appliedAt: daysFromToday(-5), appliedBy: 'system' } },
  { line: '10', value: 3500, state: 'ai-verified', provenance: 'extracted',
    derivation: { kind: 'extract', note: 'Self-employed health insurance premiums.', inputs: [lit('Schedule 1 · line 17', 3500)], appliedAt: daysFromToday(-5), appliedBy: 'system' } },
  { line: '11', value: 130730, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 9 − line 10', inputs: [fld('9', 'Line 9 · Total income', 134230), fld('10', 'Line 10 · Adjustments', -3500)], appliedAt: daysFromToday(-5), appliedBy: 'system' } },
  {
    line: '12', value: 30000, state: 'locked', provenance: 'derived',
    lockedReason: 'Statutory amount — standard deduction for married filing jointly, tax year 2025. Change the filing status to alter this.',
    derivation: { kind: 'formula', formula: 'IRS standard deduction table, MFJ, TY2025', inputs: [lit('Standard deduction · MFJ · 2025', 30000)], appliedAt: daysFromToday(-5), appliedBy: 'system' },
  },
  {
    line: '13', value: 4480, state: 'needs-approval', provenance: 'derived',
    derivation: { kind: 'formula', formula: '20% × qualified business income from Schedule E', inputs: [lit('QBI from Kestrel Property Group', 22400), lit('× 20%', 0.2)], appliedAt: daysFromToday(-4), appliedBy: 'system' },
    insight: {
      kind: 'recommendation',
      claim: 'A $4,480 qualified business income deduction applies',
      action: 'Applied the 20% §199A deduction to the rental income',
      confidence: 0.79,
      reasoning: 'The rental activity meets the safe-harbour hours test recorded in last year’s file.',
      evidence: [ref('document', doc(7))],
      evidenceLabels: ['K-1 · Kestrel Property Group · Box 2'],
      uncertainty: 'The 2025 hours log has not been provided, so the safe harbour is assumed to still hold.',
      suggestedAction: 'Request the 2025 hours log before approving, or approve on the prior-year basis.',
      alternatives: [{ value: '$0', confidence: 0.21, why: 'If the rental no longer qualifies as a trade or business' }],
    },
  },
  { line: '14', value: 34480, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 12 + line 13', inputs: [fld('12', 'Line 12 · Standard deduction', 30000), fld('13', 'Line 13 · QBI deduction', 4480)], appliedAt: daysFromToday(-4), appliedBy: 'system' } },
  { line: '15', value: 96250, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 11 − line 14', inputs: [fld('11', 'Line 11 · AGI', 130730), fld('14', 'Line 14 · Deductions', -34480)], appliedAt: daysFromToday(-4), appliedBy: 'system' } },
  { line: '16', value: 12915, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'IRS tax tables · MFJ · taxable income $96,250', inputs: [fld('15', 'Line 15 · Taxable income', 96250)], appliedAt: daysFromToday(-4), appliedBy: 'system' } },
  { line: '17', value: 0, state: 'readonly', provenance: 'none' },
  { line: '18', value: 12915, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 16 + line 17', inputs: [fld('16', 'Line 16 · Tax', 12915), fld('17', 'Line 17', 0)], appliedAt: daysFromToday(-4), appliedBy: 'system' } },
  {
    line: '19', value: 2000, state: 'needs-approval', provenance: 'derived',
    derivation: { kind: 'formula', formula: '$2,000 × 1 qualifying child under 17', inputs: [lit('Qualifying children (from questionnaire)', 1), lit('× $2,000', 2000)], appliedAt: daysFromToday(-4), appliedBy: 'system' },
    insight: {
      kind: 'recommendation',
      claim: 'One child qualifies for the $2,000 child tax credit',
      action: 'Matched the dependent’s date of birth against the under-17 test',
      confidence: 0.94,
      reasoning: 'The dependent turns 16 in November 2025, so they are under 17 at year end.',
      evidence: [ref('return', FLAGSHIP_RETURN_ID)],
      evidenceLabels: ['Client questionnaire · dependents'],
      uncertainty: null,
      suggestedAction: 'Approve — the date of birth is confirmed in the questionnaire.',
      alternatives: [],
    },
  },
  { line: '20', value: 0, state: 'readonly', provenance: 'none' },
  { line: '22', value: 10915, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 18 − line 19', inputs: [fld('18', 'Line 18', 12915), fld('19', 'Line 19 · Child tax credit', -2000)], appliedAt: daysFromToday(-3), appliedBy: 'system' } },
  { line: '23', value: 3164, state: 'ai-unverified', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Self-employment tax from Schedule SE', inputs: [lit('Schedule SE · line 12', 3164)], appliedAt: daysFromToday(-3), appliedBy: 'system' } },
  { line: '24', value: 14079, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 22 + line 23', inputs: [fld('22', 'Line 22', 10915), fld('23', 'Line 23 · Other taxes', 3164)], appliedAt: daysFromToday(-3), appliedBy: 'system' } },
  {
    line: '25a', value: 16368, state: 'overridden', provenance: 'manual',
    derivation: {
      kind: 'override',
      formula: 'W-2c (Acme) Box 2 + W-2 (Beta) Box 2',
      note: 'A corrected W-2c arrived after extraction ran. Replaced the original Acme figure by hand.',
      inputs: [
        ext(5, 'Box 2', 'W-2c · Acme Robotics · Box 2', 14880, 0.98),
        ext(1, 'Box 2', 'W-2 · Beta Logistics · Box 2', 1488, 0.96),
      ],
      appliedAt: daysFromToday(-1), appliedBy: 'u_priya',
      supersededValue: 15468,
      supersededBy: 'u_priya',
    },
    insight: {
      kind: 'correction',
      claim: 'A human replaced this value',
      action: 'Recorded the correction and kept the original for comparison',
      confidence: 0.98,
      reasoning: 'Priya Raman replaced $15,468 with $16,368 after the corrected W-2c was uploaded.',
      evidence: [ref('document', doc(5))],
      evidenceLabels: ['W-2c · Acme Robotics · Box 2'],
      uncertainty: null,
      suggestedAction: 'No action needed. The original extraction is preserved in the trace.',
      alternatives: [],
    },
  },
  { line: '25b', value: 0, state: 'readonly', provenance: 'none' },
  { line: '26', value: 6000, state: 'ai-verified', provenance: 'extracted',
    derivation: { kind: 'sum', formula: 'Four quarterly estimated payments', inputs: [lit('Q1 · 15 Apr 2025', 1500), lit('Q2 · 16 Jun 2025', 1500), lit('Q3 · 15 Sep 2025', 1500), lit('Q4 · 15 Jan 2026', 1500)], appliedAt: daysFromToday(-7), appliedBy: 'system' } },
  { line: '32', value: 0, state: 'readonly', provenance: 'none' },
  { line: '33', value: 22368, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Lines 25a + 25b + 26 + 32', inputs: [fld('25a', 'Line 25a · W-2 withholding', 16368), fld('25b', 'Line 25b', 0), fld('26', 'Line 26 · Estimated payments', 6000), fld('32', 'Line 32', 0)], appliedAt: daysFromToday(-1), appliedBy: 'system' } },
  { line: '34', value: 8289, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Line 33 − line 24', inputs: [fld('33', 'Line 33 · Total payments', 22368), fld('24', 'Line 24 · Total tax', -14079)], appliedAt: daysFromToday(-1), appliedBy: 'system' } },
  { line: '35a', value: 8289, state: 'derived', provenance: 'derived',
    derivation: { kind: 'formula', formula: 'Full overpayment refunded', inputs: [fld('34', 'Line 34 · Overpaid', 8289)], appliedAt: daysFromToday(-1), appliedBy: 'system' } },
  { line: '37', value: 0, state: 'readonly', provenance: 'none' },
];

/* ------------------------------------------------------------------ *
 * Generic generator for every other return.
 * ------------------------------------------------------------------ */

/**
 * Most of a return is settled. Weighting exceptions at roughly one line in ten
 * is what makes "clear 3 exceptions" a believable morning — the earlier mix put
 * nine open questions on every return and turned a queue of 53 into a wall.
 */
const STATE_WEIGHTS: readonly (readonly [ValueState, number])[] = [
  ['ai-verified', 24], ['derived', 20], ['readonly', 14], ['editable', 8],
  ['overridden', 4], ['locked', 3],
  ['ai-unverified', 6], ['needs-approval', 2], ['conflict', 1],
];

function generateContent(returnId: string): ReturnContent {
  const rng = new Rng(hashString(returnId + ':content'));
  const digits = returnId.slice(2);
  const fields: ReturnField[] = [];
  const derivations: Derivation[] = [];
  const insights: AIInsight[] = [];

  for (const spec of FORM_1040) {
    const state = rng.weighted(STATE_WEIGHTS);
    const value = state === 'conflict' ? null : rng.money(0, 90000);
    const fieldId = `f_${digits}_${spec.line}`;
    const provenance: Provenance =
      state === 'derived' ? 'derived'
      : state === 'conflict' ? 'conflict'
      : state === 'overridden' ? 'manual'
      : state === 'editable' ? 'client-attested'
      : state === 'readonly' || state === 'locked' ? 'none'
      : 'extracted';

    const derivationId = `d_${digits}_${spec.line}`;
    derivations.push({
      id: derivationId,
      fieldId,
      kind: state === 'derived' ? 'formula' : state === 'overridden' ? 'override' : state === 'conflict' ? 'conflict' : 'extract',
      formula: state === 'derived' ? `Computed from earlier lines in ${spec.section}` : undefined,
      inputs: [lit('Source value', value ?? 0)],
      appliedAt: daysFromToday(-rng.int(1, 20)),
      appliedBy: state === 'overridden' ? 'u_priya' : 'system',
      supersededValue: state === 'overridden' ? rng.money(0, 90000) : undefined,
    });

    let insightId: string | undefined;
    if (state === 'ai-unverified' || state === 'conflict' || state === 'needs-approval') {
      const confidence = state === 'conflict' ? rng.float(0.35, 0.6) : rng.float(0.7, 0.95);
      insightId = `ai_${digits}_${spec.line}`;
      insights.push({
        id: insightId,
        target: { type: 'field', id: fieldId },
        kind: state === 'conflict' ? 'warning' : state === 'needs-approval' ? 'recommendation' : 'extraction',
        claim: state === 'conflict' ? 'Two sources disagree on this figure' : `Line ${spec.line} reads $${(value ?? 0).toLocaleString('en-US')}`,
        action: state === 'conflict' ? 'Held the field empty rather than picking a value' : 'Read the value from the matching source document',
        confidence,
        confidenceBand: bandOf(confidence),
        reasoning: state === 'conflict'
          ? 'Two uploaded documents report different amounts for the same item.'
          : 'The form box matched this line on both label and tax year.',
        evidence: [],
        evidenceLabels: ['Source document'],
        uncertainty: confidence < 0.85 ? 'Only one document mentions this item, so there is nothing to cross-check against.' : null,
        suggestedAction: state === 'conflict' ? 'Ask the client which document is final.' : 'Verify against the source, then mark as checked.',
        alternatives: [],
        model: 'meridian-extract-v3 (simulated)',
        generatedAt: daysFromToday(-rng.int(1, 12)),
      });
    }

    fields.push({
      id: fieldId, returnId, sectionKey: spec.section, line: spec.line, label: spec.label,
      value, state, provenance, derivationId, insightId,
      lockedReason: state === 'locked' ? 'Locked — statutory amount for this filing status and tax year.' : undefined,
    });
  }

  return { fields, derivations, questions: generateQuestions(returnId, rng), insights };
}

function generateQuestions(returnId: string, rng: Rng): Question[] {
  const digits = returnId.slice(2);
  return QUESTION_BANK.map((q, i) => {
    const state = rng.weighted([['answered', 5], ['unanswered', 3], ['needs-followup', 1]] as const);
    return {
      id: `q_${digits}_${String(i).padStart(2, '0')}`,
      returnId,
      sectionKey: q.section,
      prompt: q.prompt,
      helpText: 'help' in q ? (q as { help?: string }).help : undefined,
      answer: state === 'answered' ? rng.pick(['Yes', 'No', 'Yes — details provided by email']) : undefined,
      state: state as Question['state'],
    };
  });
}

function buildFlagship(): ReturnContent {
  const returnId = FLAGSHIP_RETURN_ID;
  const rng = new Rng(hashString(returnId + ':questions'));
  const fields: ReturnField[] = [];
  const derivations: Derivation[] = [];
  const insights: AIInsight[] = [];
  const byLine = new Map(FLAGSHIP.map((s) => [s.line, s]));

  for (const spec of FORM_1040) {
    const s = byLine.get(spec.line);
    const fieldId = `f_${D}_${spec.line}`;
    if (!s) {
      fields.push({ id: fieldId, returnId, sectionKey: spec.section, line: spec.line, label: spec.label, value: 0, state: 'readonly', provenance: 'none' });
      continue;
    }
    let derivationId: string | undefined;
    if (s.derivation) {
      derivationId = `d_${D}_${spec.line}`;
      derivations.push({ id: derivationId, fieldId, ...s.derivation });
    }
    let insightId: string | undefined;
    if (s.insight) {
      insightId = `ai_${D}_${spec.line}`;
      insights.push({
        id: insightId,
        target: { type: 'field', id: fieldId },
        confidenceBand: bandOf(s.insight.confidence),
        model: 'meridian-extract-v3 (simulated)',
        generatedAt: s.derivation?.appliedAt ?? daysFromToday(-5),
        ...s.insight,
      });
    }
    fields.push({
      id: fieldId, returnId, sectionKey: spec.section, line: spec.line, label: spec.label,
      value: s.value, state: s.state, provenance: s.provenance,
      derivationId, insightId, lockedReason: s.lockedReason,
    });
  }

  return { fields, derivations, questions: generateQuestions(returnId, rng), insights };
}

const contentCache = new Map<string, ReturnContent>();

export function getReturnContent(returnId: string): ReturnContent {
  const hit = contentCache.get(returnId);
  if (hit) return hit;
  const content = returnId === FLAGSHIP_RETURN_ID ? buildFlagship() : generateContent(returnId);
  contentCache.set(returnId, content);
  return content;
}
