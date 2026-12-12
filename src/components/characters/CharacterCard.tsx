'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CharacterImage } from '@/components/ui/CharacterImage';
import type { CharacterPreview, CharacterStatus } from '@/types/character';

// ─────────────────────────────────────────────────────────────
// CharacterCard — Premium character grid card
// ─────────────────────────────────────────────────────────────

/** Map CharacterStatus → Badge variant */
const statusToBadgeVariant: Record<CharacterStatus, 'success' | 'warning' | 'premium' | 'secondary'> = {
  available: 'success',
  'coming-soon': 'warning',
  premium: 'premium',
  disabled: 'secondary',
};

/** Map CharacterStatus → display label */
const statusLabel: Record<CharacterStatus, string> = {
  available: 'Available',
  'coming-soon': 'Coming Soon',
  premium: 'Premium',
  disabled: 'Unavailable',
};

export interface CharacterCardProps {
  character: CharacterPreview;
  className?: string;
}

export function CharacterCard({ character, className }: CharacterCardProps) {
  const isAvailable = character.status === 'available';
  const firstTag = character.tags?.[0];

  return (
    <motion.div
      whileHover={{ scale: 1.03 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className={cn(
        'group relative overflow-hidden rounded-2xl',
        'border border-[var(--color-border-subtle)]',
        'bg-[var(--color-surface)]',
        'transition-shadow duration-300',
        'hover:shadow-[0_0_30px_-5px_var(--color-accent-purple)] hover:border-[var(--color-accent-purple)]/50',
        className,
      )}
    >
      {/* ── Image / Placeholder ── */}
      <div className="relative aspect-[3/4] w-full overflow-hidden">
        <CharacterImage
          src={character.referenceImage}
          alt={character.displayName}
          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />

        {/* Gradient overlay at bottom */}
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />

        {/* Status badge — top right */}
        <div className="absolute top-3 right-3">
          <Badge variant={statusToBadgeVariant[character.status]}>
            {statusLabel[character.status]}
          </Badge>
        </div>

        {/* ── Bottom overlay: name, description, tag ── */}
        <div className="absolute inset-x-0 bottom-0 p-4">
          {/* Tag pill */}
          {firstTag && (
            <span className="mb-2 inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/60 backdrop-blur-sm">
              {firstTag}
            </span>
          )}

          <h3 className="text-lg font-semibold leading-tight text-white drop-shadow-lg">
            {character.displayName}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/70">
            {character.description}
          </p>

          {/* ── Action buttons — revealed on hover with slide-up ── */}
          <div
            className={cn(
              'mt-3 flex items-center gap-2',
              'translate-y-4 opacity-0 transition-all duration-300 ease-out',
              'group-hover:translate-y-0 group-hover:opacity-100',
            )}
          >
            <Link
              href={`/characters/${character.slug}`}
              className={cn(
                'inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-medium transition-all duration-200',
                'bg-white/10 text-white/90 backdrop-blur-sm',
                'hover:bg-white/20 hover:text-white',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-purple',
              )}
            >
              View Profile
            </Link>

            {isAvailable ? (
              <Link
                href={`/voice/${character.slug}`}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] px-3 text-xs font-semibold text-white shadow-md transition-all hover:scale-105"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Voice Call
              </Link>
            ) : (
              <Button size="sm" variant="secondary" disabled className="h-8 text-xs">
                Coming Soon
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
