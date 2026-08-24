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

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-brand text-ink-inverse hover:bg-brand-hover border-brand',
  secondary: 'bg-surface text-ink hover:bg-sunken border-line-strong',
  ghost: 'bg-transparent text-ink-muted hover:bg-sunken hover:text-ink border-transparent',
  danger: 'bg-surface text-danger hover:bg-danger-soft border-danger-line',
};

export function Button({
  variant = 'secondary', size = 'sm', icon, iconRight, className, children, ...rest
}: ButtonProps) {
  return (
    <button
      className={cx(
        'inline-flex items-center gap-1.5 rounded-sm border font-medium transition-colors',
        'disabled:opacity-45 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-9 px-3.5 text-sm',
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

/* ----------------------------------------------------------------- Chip */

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
        'inline-flex items-center gap-1 rounded-xs border px-1.5 py-px text-xs font-medium whitespace-nowrap',
        tones[tone], className,
      )}
    >
      {icon && <Icon name={icon} size={11} />}
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- Panel */

export function Panel({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx('rounded-md border border-line bg-surface', className)} {...rest}>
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
        <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink uppercase">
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
