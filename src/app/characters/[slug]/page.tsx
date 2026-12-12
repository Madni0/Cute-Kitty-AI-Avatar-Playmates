import { FavoriteButton } from '@/components/characters/FavoriteButton';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  getCharacterBySlug,
  CHARACTER_SLUGS,
  OFFICIAL_CHARACTERS,
} from '@/config/characters';
import { Header, Footer } from '@/components/layout';
import { Container } from '@/components/ui/Container';
import { Badge } from '@/components/ui/Badge';
import { CharacterImage } from '@/components/ui/CharacterImage';
import { VideoPlayer } from '@/components/ui/VideoPlayer';
import type { CharacterStatus } from '@/types/character';

// ─────────────────────────────────────────────────────────────
// Character Profile Page — Server Component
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

/** Pre-generate all 12 character pages */
export function generateStaticParams() {
  return CHARACTER_SLUGS.map((slug) => ({ slug }));
}

/** Dynamic metadata from character data */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);

  if (!character) {
    return {
      title: 'Character Not Found | Cute Kitty',
    };
  }

  return {
    title: `${character.displayName} | Cute Kitty`,
    description: character.description,
    openGraph: {
      title: `${character.displayName} — AI Avatar Playmate`,
      description: character.description,
      type: 'profile',
    },
  };
}

export default async function CharacterProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);

  if (!character) {
    notFound();
  }

  const relatedCharacters = OFFICIAL_CHARACTERS.filter(
    (c) => c.slug !== character.slug,
  )
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  return (
    <>
      <Header />

      <main className="min-h-screen bg-[var(--color-background)] pt-16">
        {/* ── Hero Section ── */}
        <section className="relative overflow-hidden border-b border-[var(--color-border-subtle)]">
          {/* Background glow */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute top-1/4 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--color-accent-purple)]/10 blur-[120px]" />
            <div className="absolute right-1/4 bottom-0 h-[300px] w-[300px] rounded-full bg-[var(--color-accent-pink)]/8 blur-[100px]" />
          </div>

          <Container size="xl" className="relative py-16 sm:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              {/* ── Character Image / Placeholder ── */}
              <div className="flex justify-center lg:justify-start">
                <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] shadow-2xl shadow-[var(--color-accent-purple)]/10">
                  <CharacterImage
                    src={character.referenceImage}
                    alt={character.displayName}
                    priority
                    sizes="(max-width: 640px) 100vw, 400px"
                  />
                </div>
              </div>

              {/* ── Character Info ── */}
              <div>
                {/* Status + tags row */}
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Badge variant={statusToBadgeVariant[character.status]}>
                    {statusLabel[character.status]}
                  </Badge>
                  {character.tags?.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>

                <h1 className="text-4xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-5xl">
                  {character.displayName}
                </h1>

                <p className="mt-4 max-w-lg text-lg leading-relaxed text-[var(--color-text-secondary)]">
                  {character.description}
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* ── Video Preview Section ── */}
        {character.previewVideo && (
          <section className="border-b border-[var(--color-border-subtle)]">
            <Container size="xl" className="py-12">
              <h2 className="mb-6 text-xl font-semibold text-[var(--color-text-primary)]">
                Preview
              </h2>
              <div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[var(--color-border-subtle)]">
                <VideoPlayer src={character.previewVideo} />
              </div>
            </Container>
          </section>
        )}

        {/* ── Info Section ── */}
        <section className="border-b border-[var(--color-border-subtle)]">
          <Container size="xl" className="py-16 sm:py-20">
            <div className="grid gap-12 lg:grid-cols-2">
              {/* Personality */}
              <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 sm:p-8">
                <h2 className="mb-4 text-xl font-semibold text-[var(--color-text-primary)]">
                  Personality
                </h2>
                {character.personality ? (
                  <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {character.personality}
                  </p>
                ) : (
                  <div className="flex items-center gap-3 rounded-xl bg-[var(--color-surface-hover)] px-4 py-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-5 w-5 shrink-0 text-[var(--color-text-muted)]"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <p className="text-sm text-[var(--color-text-muted)]">
                      Personality details coming soon
                    </p>
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 sm:p-8">
                <h2 className="mb-4 text-xl font-semibold text-[var(--color-text-primary)]">
                  About
                </h2>
                <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
                  {character.description}
                </p>

                {/* Character details */}
                <div className="mt-6 space-y-3 border-t border-[var(--color-border-subtle)] pt-6">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[var(--color-text-muted)]">Status</span>
                    <Badge variant={statusToBadgeVariant[character.status]}>
                      {statusLabel[character.status]}
                    </Badge>
                  </div>
                  {character.tags && character.tags.length > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--color-text-muted)]">Category</span>
                      <span className="text-[var(--color-text-primary)] capitalize">
                        {character.tags.join(', ')}
                      </span>
                    </div>
                  )}
                  {character.voiceConfig?.provider && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--color-text-muted)]">Voice</span>
                      <span className="text-[var(--color-text-primary)] capitalize">
                        {character.voiceConfig.provider}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* ── Actions Section ── */}
        <section>
          <Container size="xl" className="py-16 sm:py-20">
            <div className="flex flex-col items-center gap-6 text-center">
              <h2 className="text-2xl font-bold text-[var(--color-text-primary)] sm:text-3xl">
                Ready to chat with {character.displayName}?
              </h2>
              <p className="max-w-md text-sm text-[var(--color-text-muted)]">
                Chat by text, voice or live video. Sign in and confirm you are 18+ to start.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4">
                {/* Live Video Avatar — Real-time Audiovisual Digital Human Call */}
                <Link
                  href={`/avatar/${character.slug}`}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[var(--color-accent-purple)] to-[var(--color-accent-pink)] px-7 text-base font-semibold text-white shadow-lg shadow-[var(--color-accent-purple)]/25 transition-all hover:scale-105 active:scale-95"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="23 7 16 12 23 17 23 7" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                  <span>Live Video Avatar</span>
                </Link>

                {/* Voice Call — Active Real-time Neural Voice Conversation */}
                <Link
                  href={`/voice/${character.slug}`}
                  className="inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white/10 px-6 text-base font-medium text-white shadow-md transition-all hover:bg-white/15"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>Voice Call</span>
                </Link>

                {/* Start Conversation — text chat */}
                <Link
                  href={`/chat/${character.slug}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 text-base font-medium text-white shadow-md transition-all hover:bg-white/15"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-5 w-5"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 2c-2.236 0-4.43.18-6.57.524C1.993 2.755 1 3.952 1 5.286v5.448c0 1.334.993 2.53 2.43 2.762.459.074.923.138 1.39.192a.776.776 0 01.554.332l2.07 3.106a.678.678 0 001.11 0l2.072-3.106a.78.78 0 01.554-.332c.467-.054.931-.118 1.39-.192C14.007 13.264 15 12.068 15 10.734V5.286c0-1.334-.993-2.53-2.43-2.762A41.645 41.645 0 0010 2z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Text Chat
                </Link>

                <FavoriteButton slug={character.slug} name={character.displayName} />

                {/* Back to Characters */}
                <Link
                  href="/characters"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-7 text-base font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-5 w-5"
                  >
                    <path
                      fillRule="evenodd"
                      d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Back to Characters
                </Link>
              </div>
            </div>
          </Container>
        </section>

        {/* ── Related Characters Section ── */}
        {relatedCharacters.length > 0 && (
          <section className="border-t border-[var(--color-border-subtle)]">
            <Container size="xl" className="py-16 sm:py-20">
              <h2 className="mb-8 text-2xl font-bold text-[var(--color-text-primary)]">
                Related Characters
              </h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                {relatedCharacters.map((related) => (
                  <Link
                    key={related.slug}
                    href={`/characters/${related.slug}`}
                    className="group overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] transition-all duration-300 hover:border-[var(--color-accent-purple)]/50 hover:shadow-[0_0_24px_-6px_var(--color-accent-purple)]"
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden">
                      <CharacterImage
                        src={related.referenceImage}
                        alt={related.displayName}
                        sizes="(max-width: 640px) 100vw, 33vw"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-4">
                        <h3 className="text-base font-semibold text-white transition-colors group-hover:text-[var(--color-accent-pink)]">
                          {related.displayName}
                        </h3>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </Container>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}
