import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const variants = {
  default:
    'bg-accent-purple/15 text-[var(--color-accent-purple-light)] border-accent-purple/25',
  secondary:
    'bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
  success:
    'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  warning:
    'bg-amber-500/15 text-amber-400 border-amber-500/25',
  premium:
    'bg-gradient-to-r from-accent-purple/20 to-accent-pink/20 text-[var(--color-accent-pink-light)] border-accent-pink/25',
} as const;

type BadgeVariant = keyof typeof variants;

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  variant = 'default',
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-normal transition-colors',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
