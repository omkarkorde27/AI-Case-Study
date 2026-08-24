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
        size === 'sm' ? 'h-8 px-2.5 text-sm' : 'h-11 px-4 text-base',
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
      {icon && <Icon name={icon} size={14} />}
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
      {icon && <Icon name={icon} size={14} className="shrink-0" />}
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
      {icon && <Icon name={icon} size={14} className="shrink-0 self-center" />}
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
          {icon && <Icon name={icon} size={14} className="text-ink-subtle" />}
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

/* ---------------------------------------------------------------- Money

   The figure a screen is about, rendered so it cannot be mistaken for a
   label. Mono and tabular because a tax figure is a quantity you compare
   down a column, not prose; tight tracking because at display size the
   default mono spacing reads as a licence plate.

   `display` is for ONE figure per screen — the refund, the liability, the
   number under discussion. Two of them and neither is the answer.          */

export function Money({
  value, size = 'md', tone = 'ink', prefix = '$', className, title,
}: {
  value: number | null;
  size?: 'display' | 'xl' | 'lg' | 'md' | 'sm';
  tone?: 'ink' | 'ok' | 'danger' | 'muted' | 'inverse';
  prefix?: string;
  className?: string;
  title?: string;
}) {
  const sizes = {
    display: 'text-4xl font-semibold',
    xl: 'text-3xl font-semibold',
    lg: 'text-2xl font-semibold',
    md: 'text-lg font-semibold',
    sm: 'text-sm font-medium',
  };
  const tones = {
    ink: 'text-ink', ok: 'text-ok', danger: 'text-danger',
    muted: 'text-ink-muted', inverse: 'text-chrome-ink',
  };
  const abs = value === null ? null : Math.abs(value);
  return (
    <span
      title={title}
      className={cx('tnum inline-flex items-baseline font-mono whitespace-nowrap', sizes[size], tones[tone], className)}
    >
      {value === null ? (
        <span className="font-sans">—</span>
      ) : (
        <>
          {value < 0 && '−'}
          <span className={cx('opacity-55', size === 'display' && 'text-3xl', size === 'xl' && 'text-2xl')}>{prefix}</span>
          {abs!.toLocaleString('en-US')}
        </>
      )}
    </span>
  );
}

/* ------------------------------------------------------- SegmentedControl

   Two or three views over the SAME data, where the reader must be able to
   get back as cheaply as they got in. A one-way "open the full form" link
   with the exit tucked in a corner is how people end up clicking the tab
   they are already on to escape.

   The rule: if a control takes you into a view, it stays on screen inside
   that view with the current option marked. */

export function SegmentedControl<T extends string>({
  value, options, onChange, className, ariaLabel,
}: {
  value: T;
  options: { value: T; label: string; icon?: IconName; title?: string }[];
  onChange: (v: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx('inline-flex items-center gap-0.5 rounded-sm bg-sunken p-0.5 ring-1 ring-line', className)}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={on}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-6 items-center gap-1.5 rounded-xs px-2 text-xs font-medium transition-colors',
              on ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(16,24,40,0.08)]' : 'text-ink-muted hover:text-ink',
            )}
          >
            {o.icon && <Icon name={o.icon} size={14} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
