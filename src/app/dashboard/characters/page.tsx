import { FavoriteButton } from '@/components/characters/FavoriteButton';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Card,
  CardContent,
  Badge,
  Button,
} from '@/components/ui';
import { CharacterImage } from '@/components/ui/CharacterImage';
import { OFFICIAL_CHARACTERS } from '@/config/characters';

export const metadata: Metadata = {
  title: 'My Characters',
};

/* ------------------------------------------------------------------ */
/*  SVG Icons                                                          */
/* ------------------------------------------------------------------ */

function IconHeart() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-text-muted)]">
      <path d="M16 28s-10-6.5-10-14a6 6 0 0112 0 6 6 0 0112 0c0 7.5-10 14-10 14z" />
    </svg>
  );
}

function IconExternalLink() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2H3a1 1 0 00-1 1v8a1 1 0 001 1h8a1 1 0 001-1V8" />
      <path d="M8 2h4v4M5 9l7-7" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function MyCharactersPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)] sm:text-3xl">
          My Characters
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Browse, discover, and manage your favorite AI companions
        </p>
      </div>

      {/* Your Favorites — empty state */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">
          Your Favorites
        </h2>
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-surface-hover)]">
              <IconHeart />
            </div>
            <h3 className="mb-2 text-base font-semibold text-[var(--color-text-primary)]">
              No favorites yet
            </h3>
            <p className="max-w-md text-sm text-[var(--color-text-muted)]">
              You haven&apos;t added any favorites yet. Browse our character
              library below to find your perfect AI companion.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Discover Characters */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Discover Characters
          </h2>
          <Badge variant="secondary">
            {OFFICIAL_CHARACTERS.length} available
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {OFFICIAL_CHARACTERS.map((character) => (
            <Card
              key={character.slug}
              className="group overflow-hidden transition-colors hover:border-[var(--color-border)]"
            >
              {/* Character image */}
              <div className="relative w-full overflow-hidden">
                <CharacterImage
                  src={character.referenceImage}
                  alt={character.displayName}
                  aspectRatio="4/3"
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                />
                {/* Tags */}
                <div className="absolute right-2 top-2 flex flex-col gap-1">
                  {character.tags?.includes('premium') && (
                    <Badge variant="premium" className="text-[10px]">Premium</Badge>
                  )}
                  {character.tags?.includes('featured') && (
                    <Badge variant="default" className="text-[10px]">Featured</Badge>
                  )}
                </div>
              </div>

              <CardContent className="p-4">
                <h3 className="mb-1 text-sm font-semibold text-[var(--color-text-primary)]">
                  {character.displayName}
                </h3>
                <p className="mb-3 line-clamp-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
                  {character.description}
                </p>
                <div className="flex flex-col gap-1.5">
                  <FavoriteButton slug={character.slug} name={character.displayName} compact className="w-full justify-center" />
                  <Link href={`/chat/${character.slug}`}>
                    <Button variant="primary" size="sm" className="w-full gap-1.5 text-xs">
                      Text Chat
                    </Button>
                  </Link>
                  <Link href={`/avatar/${character.slug}`}>
                    <Button variant="primary" size="sm" className="w-full gap-1.5 text-xs bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)]">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polygon points="23 7 16 12 23 17 23 7" />
                        <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                      </svg>
                      Live Avatar
                    </Button>
                  </Link>
                  <Link href={`/voice/${character.slug}`}>
                    <Button variant="secondary" size="sm" className="w-full gap-1.5 text-xs">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                      </svg>
                      Voice Call
                    </Button>
                  </Link>
                  <Link href={`/characters/${character.slug}`}>
                    <Button variant="ghost" size="sm" className="w-full gap-1.5 text-xs text-text-muted">
                      View Profile
                      <IconExternalLink />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
