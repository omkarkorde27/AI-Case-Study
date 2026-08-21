import { IconName } from '@/components/ds/Icon';
import { Action } from '@/lib/capabilities/can';

/**
 * Navigation is declared once and filtered by capability — never duplicated per
 * role. `deferredUntil` is challenge 03's mechanism: a first-run client sees the
 * item greyed with a reason rather than not at all, because a hidden item makes
 * people hunt for what they half-remember seeing.
 */
export type NavSpec = {
  href: string;
  label: string;
  icon: IconName;
  action?: Action;
  deferredUntil?: string;
};

export const FIRM_NAV: NavSpec[] = [
  { href: '/firm', label: 'Today', icon: 'grid' },
  { href: '/firm/returns', label: 'Returns', icon: 'list' },
  { href: '/messages', label: 'Messages', icon: 'message' },
];

export const CLIENT_NAV: NavSpec[] = [
  { href: '/client', label: 'Home', icon: 'grid' },
  { href: '/client/return', label: 'Your return', icon: 'list' },
  { href: '/client/documents', label: 'Documents', icon: 'doc' },
  { href: '/client/questions', label: 'Questions', icon: 'task' },
  { href: '/client/messages', label: 'Messages', icon: 'message' },
];

export const UTILITY_NAV: NavSpec[] = [
  { href: '/design-system', label: 'Design system', icon: 'swap' },
  { href: '/demo', label: 'Demo controls', icon: 'eye' },
];
