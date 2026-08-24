'use client';

import { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { Icon, IconName } from './Icon';

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

/* --------------------------------------------------------------- Button */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: IconName;
  iconRight?: IconName;
};

/* Secondary and ghost used to be two bordered boxes at the same height as a
   Chip, so a button and a label were indistinguishable. Rings instead of
   borders, and only primary carries a shadow.

   ONE primary per view. A list of six cards each with a primary button has
   no primary — reserve it for the screen-level verdict and make the
   card-level actions secondary. */
const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-brand text-ink-inverse hover:bg-brand-hover shadow-[0_1px_2px_rgba(16,24,40,0.10)]',
  secondary: 'bg-surface text-ink ring-1 ring-line-strong hover:bg-sunken',
  ghost: 'bg-transparent text-ink-muted hover:bg-sunken hover:text-ink',
  danger: 'bg-surface text-danger ring-1 ring-danger-line hover:bg-danger-soft',
};

export function Button({
  variant = 'secondary', size = 'sm', icon, iconRight, className, children, ...rest
}: ButtonProps) {
  return (
    <button
      className={cx(
        'inline-flex items-center gap-1.5 rounded-sm font-medium transition-colors',
        'disabled:opacity-45 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-8 px-2.5 text-sm' : 'h-10 px-3.5 text-base',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={14} />}
      {children}
      {iconRight && <Icon name={iconRight} size={14} />}
    </button>
  );
}

/* --------------------------------------------------- Chip / Tag / Count

   Three labelling primitives, deliberately kept apart. Chip used to be the
   only one, so it absorbed status, provenance, counts, dates, line numbers
   and role flags alike — five bordered pills to a row, none of them
   dominant, and no way to tell a lifecycle stage from a form type.

     Chip   status — stage, owner, blockers. It has a box because it changes.
     Tag    attributes — provenance, form type, line number, due date.
     Count  quantities — a numeral and its unit, nothing drawn around it.

   The test is whether the thing moves as work progresses. "Waiting on Carla"
   is a Chip. "Form 1040" will be Form 1040 forever, so it is a Tag.         */

export function Chip({
  tone = 'neutral', icon, children, className, title,
}: {
  tone?: 'neutral' | 'brand' | 'ai' | 'ok' | 'warn' | 'danger';
  icon?: IconName;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const tones = {
    neutral: 'bg-sunken text-ink-muted border-line',
    brand: 'bg-brand-soft text-brand-ink border-brand-line',
    ai: 'bg-ai-soft text-ai border-ai-line',
    ok: 'bg-ok-soft text-ok border-ok-line',
    warn: 'bg-warn-soft text-warn border-warn-line',
    danger: 'bg-danger-soft text-danger border-danger-line',
  };
  return (
    <span
      title={title}
      className={cx(
        'inline-flex h-5 items-center gap-1 rounded-sm border px-1.5 text-xs font-medium whitespace-nowrap',
        tones[tone], className,
      )}
    >
      {icon && <Icon name={icon} size={11} />}
      {children}
    </span>
  );
}

/* An attribute. No border, no fill — colour and an optional dot carry it. */
export function Tag({
  tone = 'neutral', dot, icon, children, className, title,
}: {
  tone?: 'neutral' | 'brand' | 'ai' | 'ok' | 'warn' | 'danger';
  dot?: boolean;
  icon?: IconName;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const tones = {
    neutral: 'text-ink-subtle', brand: 'text-brand-ink', ai: 'text-ai',
    ok: 'text-ok', warn: 'text-warn', danger: 'text-danger',
  };
  const dots = {
    neutral: 'bg-ink-subtle', brand: 'bg-brand', ai: 'bg-ai',
    ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger',
  };
  return (
    <span
      title={title}
      className={cx('inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap', tones[tone], className)}
    >
      {dot && <span className={cx('size-1 shrink-0 rounded-full', dots[tone])} />}
      {icon && <Icon name={icon} size={11} className="shrink-0" />}
      {children}
    </span>
  );
}

/* A quantity. Tabular so a column of these lines up. */
export function Count({
  value, tone = 'neutral', label, icon, className, title,
}: {
  value: number;
  tone?: 'neutral' | 'warn' | 'danger' | 'ok';
  label?: string;
  icon?: IconName;
  className?: string;
  title?: string;
}) {
  const tones = { neutral: 'text-ink-muted', warn: 'text-warn', danger: 'text-danger', ok: 'text-ok' };
  return (
    <span title={title} className={cx('inline-flex items-baseline gap-1 text-xs whitespace-nowrap', tones[tone], className)}>
      {icon && <Icon name={icon} size={11} className="shrink-0 self-center" />}
      <span className="tnum font-semibold">{value}</span>
      {label && <span className="text-ink-subtle">{label}</span>}
    </span>
  );
}

/* ---------------------------------------------------------------- Panel

   Depth comes from background steps and hairlines. Borders mark only the
   outermost card; shadows belong exclusively to things that float. Nesting
   reached three deep here — Panel > AICard > uncertainty box — and with every
   level drawing the same 1px line the eye could not tell containment from
   decoration.

   `ring` rather than `border` so a nested panel never shifts layout by 1px.

   ONE elevated Panel per screen, and it is the primary action.             */

export function Panel({
  className, elevated, children, ...rest
}: HTMLAttributes<HTMLDivElement> & { elevated?: boolean }) {
  return (
    <div
      className={cx(
        'rounded-lg bg-surface',
        elevated
          ? 'shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_-2px_rgba(16,24,40,0.06)] ring-1 ring-line/70'
          : 'ring-1 ring-line',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title, subtitle, actions, icon,
}: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: IconName }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-line px-3 py-2">
      <div className="min-w-0">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          {icon && <Icon name={icon} size={13} className="text-ink-subtle" />}
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-subtle">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}

/* ------------------------------------------------------------- Empty/Meta */

export function Empty({ icon = 'info', title, hint }: { icon?: IconName; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-10 text-center">
      <Icon name={icon} size={20} className="text-ink-subtle" />
      <p className="text-sm font-medium text-ink-muted">{title}</p>
      {hint && <p className="max-w-xs text-xs text-ink-subtle">{hint}</p>}
    </div>
  );
}

export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('text-xs text-ink-subtle', className)}>{children}</span>;
}

export function Avatar({ initials, tone = 'neutral', size = 22 }: { initials: string; tone?: 'neutral' | 'brand' | 'client'; size?: number }) {
  const tones = {
    neutral: 'bg-sunken text-ink-muted border-line',
    brand: 'bg-brand-soft text-brand-ink border-brand-line',
    client: 'bg-client-soft text-client border-client-line',
  };
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-full border font-semibold', tones[tone])}
    >
      {initials}
    </span>
  );
}
