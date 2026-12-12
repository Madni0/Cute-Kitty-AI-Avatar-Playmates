'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Heart toggle backed by /api/user/favorites. Signed-out visitors get a sign-in link instead. */
export function FavoriteButton({ slug, name, className, compact }: { slug: string; name: string; className?: string; compact?: boolean }) {
  const [state, setState] = useState<'loading' | 'anon' | 'on' | 'off'>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/user/favorites', { credentials: 'same-origin' })
      .then(async (r) => {
        if (cancelled) return;
        if (r.status === 401) return setState('anon');
        const b = await r.json();
        setState(b?.data?.favorites?.some((f: { slug: string }) => f.slug === slug) ? 'on' : 'off');
      })
      .catch(() => !cancelled && setState('off'));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (state === 'anon') {
    return (
      <Link href={`/login?redirect=/characters/${slug}`} className={cn('text-xs text-[var(--color-text-muted)] underline', className)}>
        Sign in to favorite
      </Link>
    );
  }

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(state === 'on' ? `/api/user/favorites/${slug}` : '/api/user/favorites', {
        method: state === 'on' ? 'DELETE' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: state === 'on' ? undefined : JSON.stringify({ characterSlug: slug }),
      });
      if (state === 'on') {
        if (res.ok || res.status === 404) setState('off');
        else throw new Error();
      } else if (res.ok || res.status === 409) setState('on');
      else throw new Error();
    } catch {
      setError('Could not update favorites.');
    } finally {
      setBusy(false);
    }
  };

  const on = state === 'on';
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={toggle}
        disabled={busy || state === 'loading'}
        aria-pressed={on}
        aria-label={on ? `Remove ${name} from favorites` : `Add ${name} to favorites`}
        data-testid={`favorite-${slug}`}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors disabled:opacity-60',
          compact ? 'h-8 text-xs' : 'h-10',
          on ? 'border-accent-pink/60 bg-accent-pink/15 text-accent-pink' : 'border-white/20 bg-white/10 text-white hover:bg-white/15',
          className
        )}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
        </svg>
        {on ? 'Favorited' : 'Favorite'}
      </button>
      {error && <span role="alert" className="mt-1 text-xs text-red-300">{error}</span>}
    </span>
  );
}
