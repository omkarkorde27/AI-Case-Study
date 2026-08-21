import { AIInsight } from '@/lib/types';
import { getDocument, getUser } from '@/lib/graph';
import { formatMoney } from '@/lib/format';
import { Exception } from './model';

/**
 * An AI card describes a condition. Once an action resolves that condition, the
 * card has to change — otherwise the preparer is reading a warning about
 * something that is no longer true, which is a fast way to teach people to
 * ignore the warnings.
 *
 * So the displayed insight is derived from the seeded one plus whatever has
 * happened to the line since.
 */
export function displayedInsight(
  exception: Exception,
  reviewerName?: string,
  clientAnswer?: { text: string; documentId?: string },
): AIInsight | null {
  const { insight, resolution, rerun, field } = exception;

  // A decision, if one has been made, is the most recent thing that happened.
  if (resolution) return decided(exception, resolution);

  // The answer came back. "Ask the client" is no longer advice.
  if (clientAnswer && insight && !rerun) {
    const named = clientAnswer.documentId ? getDocument(clientAnswer.documentId) : null;
    return {
      ...insight,
      uncertainty: null,
      suggestedAction: named
        ? `Answered — the client points at ${named.title}. Take the figure from that one.`
        : `Answered: “${clientAnswer.text}”. Settle the line on that.`,
    };
  }

  if (!rerun) return insight;

  const at = rerun.at;

  if (rerun.kind === 'rerun') {
    const doc = rerun.documentId ? getDocument(rerun.documentId) : null;
    const moved = rerun.subs.map(
      (s) => `${s.label.split('·').slice(-1)[0].trim()} moved from ${formatMoney(s.from)} to ${formatMoney(s.to)}`,
    );
    const unchanged = (exception.trace?.steps.length ?? 0) - rerun.subs.length;
    return {
      id: `${insight?.id ?? field.id}_rerun`,
      target: { type: 'field', id: field.id },
      kind: 'extraction',
      claim: `Re-extracted — this line is now ${formatMoney(rerun.to)}`,
      action: `Read the replaced boxes from ${doc?.title ?? 'the amended document'} and re-applied the calculation`,
      confidence: 0.97,
      confidenceBand: 'high',
      reasoning: [
        moved.join('; '),
        unchanged > 0 ? `The other ${unchanged === 1 ? 'source is' : `${unchanged} sources are`} unchanged.` : '',
      ].filter(Boolean).join('. '),
      evidence: doc ? [{ type: 'document', id: doc.id }] : [],
      evidenceLabels: doc ? [doc.title] : [],
      uncertainty: null,
      suggestedAction: 'Confirm the figure reads as you expect, then accept it.',
      alternatives: [],
      model: 'meridian-extract-v3 (simulated)',
      generatedAt: at,
    };
  }

  {
    const needsApproval = field.state === 'needs-approval';
    return {
      id: `${insight?.id ?? field.id}_recomputed`,
      target: { type: 'field', id: field.id },
      kind: 'recommendation',
      claim: `Recomputed — this line is now ${formatMoney(rerun.to)}`,
      action: 'Recalculated from the amended document rather than the figures it was originally based on',
      confidence: 0.95,
      confidenceBand: 'high',
      reasoning: `${formatMoney(rerun.from)} became ${formatMoney(rerun.to)} once the replaced source was taken into account.`,
      evidence: [],
      evidenceLabels: [],
      uncertainty: null,
      suggestedAction: needsApproval && reviewerName
        ? `${reviewerName} asked to hold this until the amended document settled. It has — send it to them.`
        : 'The figure is current. Accept it or correct it.',
      alternatives: [],
      model: 'meridian-extract-v3 (simulated)',
      generatedAt: at,
    };
  }

}

function decided(exception: Exception, resolution: NonNullable<Exception['resolution']>): AIInsight | null {
  const { insight } = exception;

  if (resolution.kind === 'asked' && insight) {
    // The warning still stands — the question is still open. What has changed is
    // that "ask the client" is no longer useful advice.
    return {
      ...insight,
      suggestedAction: `Already asked, and the answer is now due ${new Date(resolution.due) < new Date() ? 'back' : 'shortly'}. Chase it, or settle the line on the evidence you have.`,
    };
  }

  if (!insight) return null;
  const who = getUser(resolution.by)?.name ?? 'A colleague';
  return {
    ...insight,
    kind: 'correction',
    claim: resolution.kind === 'escalated'
      ? `Sent to ${getUser(resolution.to)?.name ?? 'a reviewer'} for approval`
      : resolution.kind === 'corrected'
        ? `${who} replaced this value`
        : `${who} confirmed this figure`,
    action: exception.rerun
      ? 'Confirmed after the figure was re-extracted from the amended document'
      : 'The original analysis is preserved in the trace below',
    // The original reasoning described a problem that has since been dealt with.
    reasoning: exception.rerun
      ? `${formatMoney(exception.rerun.from)} became ${formatMoney(exception.rerun.to)} once the replacement was read, and that figure has been confirmed.`
      : insight.reasoning,
    confidence: 0.98,
    confidenceBand: 'high',
    uncertainty: null,
    suggestedAction: 'Nothing further on this line.',
  };
}
