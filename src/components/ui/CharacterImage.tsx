'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface CharacterImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fill?: boolean;
  aspectRatio?: string;
}

type ImageStatus = 'loading' | 'loaded' | 'error';

/**
 * Extract up to 2 uppercase initials from alt text for the fallback avatar.
 */
function getInitials(alt: string): string {
  const words = alt.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function CharacterImage({
  src,
  alt,
  className,
  sizes = '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
  priority = false,
  fill = true,
  aspectRatio = '3/4',
}: CharacterImageProps) {
  const [status, setStatus] = useState<ImageStatus>(src ? 'loading' : 'error');

  useEffect(() => {
    setStatus(src ? 'loading' : 'error');
  }, [src]);

  const onLoad = useCallback(() => {
    setStatus('loaded');
  }, []);

  const onError = useCallback(() => {
    setStatus('error');
  }, []);

  const showFallback = !src || status === 'error';
  const initials = getInitials(alt);

  return (
    <div
      className={cn(
        'relative overflow-hidden bg-[var(--color-surface)]',
        className
      )}
      style={{ aspectRatio }}
    >
      {showFallback ? (
        <div
          className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--color-surface-elevated)] via-[var(--color-accent-purple)]/20 to-[var(--color-accent-pink)]/20"
          role="img"
          aria-label={alt}
        >
          <span className="select-none text-2xl font-semibold tracking-wider text-[var(--color-text-secondary)]">
            {initials}
          </span>
        </div>
      ) : (
        <>
          {status === 'loading' && (
            <div
              aria-hidden="true"
              className="animate-shimmer absolute inset-0 z-10"
            />
          )}
          {fill ? (
            <Image
              src={src}
              alt={alt}
              fill
              sizes={sizes}
              priority={priority}
              onLoad={onLoad}
              onError={onError}
              className={cn(
                'object-cover transition-opacity duration-300',
                status === 'loaded' ? 'opacity-100' : 'opacity-0'
              )}
            />
          ) : (
            <Image
              src={src}
              alt={alt}
              width={600}
              height={800}
              sizes={sizes}
              priority={priority}
              onLoad={onLoad}
              onError={onError}
              className={cn(
                'h-full w-full object-cover transition-opacity duration-300',
                status === 'loaded' ? 'opacity-100' : 'opacity-0'
              )}
            />
          )}
        </>
      )}
    </div>
  );
}
