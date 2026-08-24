import { Ref, Role, TaxReturn, User } from '@/lib/types';
import { getReturn, getUser } from '@/lib/graph';

/**
 * Challenge 05 — one capability function, every consumer.
 *
 * Nav visibility, button state, field editability and thread visibility all read
 * from `can()`. Nothing forks by role. Two consequences:
 *
 *  1. A permission change is one line here and propagates everywhere.
 *  2. Every denial carries a *reason*, so the UI can say why rather than merely
 *     greying a control out. Silence about why is the failure mode this
 *     challenge is testing for.
 */

export type Action =
  | 'view-firm-workspace'
  | 'view-all-returns'
  | 'view-return'
  | 'assign-work'
  | 'manage-firm'
  | 'view-internal-notes'
  | 'post-internal-note'
  | 'edit-field'
  | 'approve-field'
  | 'review-return'
  | 'sign-off'
  | 'upload-document'
  | 'delete-document';

export type Verdict = { allowed: boolean; reason: string };

const YES = (reason = ''): Verdict => ({ allowed: true, reason });
const NO = (reason: string): Verdict => ({ allowed: false, reason });

const has = (u: User, ...roles: Role[]) => roles.some((r) => u.roles.includes(r));

export function can(user: User, action: Action, target?: Ref): Verdict {
  const rtn: TaxReturn | null =
    target?.type === 'return' ? getReturn(target.id) : null;

  /**
   * The case study names this case explicitly: a firm employee who also has a
   * personal return in the system. The defensible rule is that firm powers stop
   * at the boundary of your own return — you cannot self-review.
   */
  const isOwnReturn = !!rtn && !!user.personalReturnId && rtn.id === user.personalReturnId;

  switch (action) {
    case 'view-firm-workspace':
      return user.side === 'firm'
        ? YES()
        : NO('Firm workspace is for staff at the practice.');

    case 'view-all-returns':
      return has(user, 'firm-admin', 'reviewer')
        ? YES()
        : has(user, 'preparer')
          ? NO('Preparers see returns assigned to them. Ask an administrator for wider access.')
          : NO('Only firm staff can browse the return book.');

    /**
     * Opening one particular return.
     *
     * `view-all-returns` gated the scope toggle on the returns list, which made
     * the list honest and the product not: the page said "preparers see returns
     * assigned to them" while typing any return's URL rendered it in full —
     * another preparer's client, their documents and their conversations. The
     * same shape as the hole a client could walk through, one level down.
     *
     * Your own return is refused first and separately, because the reason is
     * different in kind. It is not that you lack access; it is that on this one
     * you are the taxpayer, and the firm workspace is the wrong hat.
     */
    case 'view-return': {
      if (!rtn) return YES();
      if (user.side !== 'firm') return NO('Firm workspace is for staff at the practice.');
      if (isOwnReturn) {
        const prep = getUser(rtn.preparerId)?.name;
        const rev = getUser(rtn.reviewerId)?.name;
        return NO(
          `On this return you are the taxpayer, not the staff${prep ? ` — ${prep} prepares it` : ''}` +
          `${rev ? ` and ${rev} reviews it` : ''}. Open it from your own side instead.`,
        );
      }
      if (rtn.preparerId === user.id || rtn.reviewerId === user.id) return YES();
      if (has(user, 'firm-admin', 'reviewer')) return YES();
      const prep = getUser(rtn.preparerId)?.name;
      return NO(
        `${prep ?? 'A colleague'} is assigned to this return. Preparers see the returns assigned to them — ` +
        'ask an administrator for wider access.',
      );
    }

    case 'assign-work':
      return has(user, 'firm-admin', 'reviewer')
        ? YES()
        : NO('Only reviewers and administrators can reassign work.');

    case 'manage-firm':
      return has(user, 'firm-admin')
        ? YES()
        : NO('Firm settings are restricted to administrators.');

    case 'view-internal-notes':
    case 'post-internal-note':
      return user.side === 'firm'
        ? YES()
        : NO('Internal notes are never shown to clients.');

    case 'edit-field':
      if (isOwnReturn) return NO('This is your own return. A colleague prepares and reviews it.');
      if (has(user, 'preparer', 'seasonal')) return YES();
      if (has(user, 'firm-admin')) return YES();
      // A reviewer who retypes a figure destroys the thing review exists to
      // protect: the record of who decided what. They send it back instead, and
      // the change is recorded against the person who made it.
      if (has(user, 'reviewer')) {
        return NO('Reviewers query a figure rather than retyping it, so the change stays recorded against the preparer who made it.');
      }
      return NO('Clients answer questions; the return itself is prepared by your CPA.');

    case 'approve-field':
      if (isOwnReturn) return NO('You cannot approve figures on your own return.');
      return has(user, 'reviewer', 'firm-admin')
        ? YES()
        : has(user, 'seasonal')
          ? NO('Seasonal staff can prepare but not approve. Marcus Webb reviews this return.')
          : NO('Approval requires a reviewer.');

    case 'review-return':
      if (isOwnReturn) return NO('You cannot review your own return — Marcus Webb is assigned instead.');
      return has(user, 'reviewer', 'firm-admin')
        ? YES()
        : NO('Review is restricted to reviewers.');

    case 'sign-off':
      // Sign-off is the client's, always. A preparer signing for the client is
      // the exact confusion this platform should make impossible.
      return user.side === 'client'
        ? YES()
        : NO('Only the taxpayer can authorise filing. The client signs Form 8879.');

    case 'upload-document':
      return YES();

    case 'delete-document':
      return has(user, 'firm-admin')
        ? YES()
        : NO('Documents are retained for the audit trail. Ask an administrator to remove one.');
  }
}

/** Convenience for the common "is this allowed" branch. */
export const allows = (user: User, action: Action, target?: Ref) => can(user, action, target).allowed;

/** Nav items are declared once and filtered by capability, never duplicated per role. */
export type NavItem = {
  href: string;
  label: string;
  action?: Action;
  side: 'firm' | 'client' | 'both';
};
