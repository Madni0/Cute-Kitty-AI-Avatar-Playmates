'use client';

import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Flash = { ok: boolean; text: string } | null;

export function FlashMessage({ flash, testId }: { flash: Flash; testId?: string }) {
  if (!flash) return null;
  return (
    <div
      role={flash.ok ? 'status' : 'alert'}
      data-testid={testId ?? 'flash'}
      className={cn(
        'rounded-xl border px-4 py-3 text-sm',
        flash.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-red-500/40 bg-red-500/10 text-red-200'
      )}
    >
      {flash.text}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-[var(--color-text-primary)] sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-[var(--color-text-muted)]">{subtitle}</p>}
    </div>
  );
}

export function Panel({ title, description, children, className }: { title: string; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 sm:p-6', className)}>
      <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">{title}</h2>
      {description && <p className="mt-1 text-sm text-[var(--color-text-muted)]">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
  badge,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  badge?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--color-text-primary)]">
          {label}
          {badge && <span className="ml-2 rounded-full bg-[var(--color-surface-hover)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">{badge}</span>}
        </p>
        {description && <p className="text-xs text-[var(--color-text-muted)]">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60', checked ? 'bg-accent-purple' : 'bg-[var(--color-surface-hover)]')}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-text-secondary)]">{label}</label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-background)] px-3 text-sm text-[var(--color-text-primary)] outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/40 disabled:opacity-60"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {hint && <p className="text-xs text-[var(--color-text-muted)]">{hint}</p>}
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: 'ok' | 'warn' | 'muted'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        tone === 'ok' && 'bg-emerald-500/15 text-emerald-300',
        tone === 'warn' && 'bg-amber-500/15 text-amber-300',
        tone === 'muted' && 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]'
      )}
    >
      {children}
    </span>
  );
}

export const inputClass =
  'w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-background)] px-3 py-2 text-sm text-[var(--color-text-primary)] outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/40 disabled:opacity-60';

export function errMsg(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const x = e as { message?: string; details?: Record<string, string[]> };
  if (x?.details) {
    const first = Object.values(x.details)[0]?.[0];
    if (first) return first;
  }
  return x?.message || fallback;
}
