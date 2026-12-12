import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const shapes = {
  text: 'h-4 w-full rounded-md',
  circle: 'aspect-square rounded-full',
  card: 'h-48 w-full rounded-2xl',
  image: 'aspect-video w-full rounded-xl',
} as const;

type SkeletonShape = keyof typeof shapes;

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  shape?: SkeletonShape;
}

export function Skeleton({ shape, className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-pulse bg-[var(--color-surface-hover)]',
        shape ? shapes[shape] : 'rounded-md',
        className
      )}
      {...props}
    />
  );
}
