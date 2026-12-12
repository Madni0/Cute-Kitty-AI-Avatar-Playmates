import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const maxWidths = {
  sm: 'max-w-screen-sm',   // 640px
  md: 'max-w-screen-md',   // 768px
  lg: 'max-w-screen-lg',   // 1024px
  xl: 'max-w-screen-xl',   // 1280px
  full: 'max-w-full',
} as const;

type ContainerSize = keyof typeof maxWidths;

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
  size?: ContainerSize;
  /** Remove horizontal padding */
  noPadding?: boolean;
}

export function Container({
  size = 'xl',
  noPadding = false,
  className,
  ...props
}: ContainerProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full',
        maxWidths[size],
        !noPadding && 'px-4 sm:px-6 lg:px-8',
        className
      )}
      {...props}
    />
  );
}
