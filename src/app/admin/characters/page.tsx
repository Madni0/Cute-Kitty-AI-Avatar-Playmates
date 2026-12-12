import type { Metadata } from 'next';
import Link from 'next/link';
import { OFFICIAL_CHARACTERS } from '@/config/characters';
import { Badge } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Character Management',
};

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getInitials(name: string): string {
  return name
    .split(/[\s–-]+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getInitialColors(index: number): string {
  const palettes = [
    'from-purple-500 to-pink-500',
    'from-blue-500 to-cyan-500',
    'from-emerald-500 to-teal-500',
    'from-amber-500 to-orange-500',
    'from-rose-500 to-pink-500',
    'from-violet-500 to-purple-500',
    'from-sky-500 to-blue-500',
    'from-lime-500 to-green-500',
    'from-fuchsia-500 to-purple-500',
    'from-orange-500 to-red-500',
    'from-teal-500 to-cyan-500',
    'from-indigo-500 to-violet-500',
  ];
  return palettes[index % palettes.length];
}

/* ------------------------------------------------------------------ */
/*  SVG Icons                                                          */
/* ------------------------------------------------------------------ */

function EditIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function ImageIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function CogIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminCharactersPage() {
  const availableCount = OFFICIAL_CHARACTERS.filter((c) => c.status === 'available').length;
  const comingSoonCount = OFFICIAL_CHARACTERS.filter((c) => c.status === 'coming-soon').length;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          Character Management
        </h1>
        <p className="mt-1 text-text-muted">
          Manage AI character profiles, media, and configurations.
        </p>
      </div>

      {/* Summary stats */}
      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent-purple-light">
            <circle cx="12" cy="8" r="5" />
            <path d="M20 21a8 8 0 0 0-16 0" />
          </svg>
          <span className="text-sm font-semibold text-text-primary">{OFFICIAL_CHARACTERS.length}</span>
          <span className="text-sm text-text-muted">Characters</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5">
          <span className="h-2 w-2 rounded-full bg-success" />
          <span className="text-sm font-semibold text-text-primary">{availableCount}</span>
          <span className="text-sm text-text-muted">Available</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5">
          <span className="h-2 w-2 rounded-full bg-warning" />
          <span className="text-sm font-semibold text-text-primary">{comingSoonCount}</span>
          <span className="text-sm text-text-muted">Coming Soon</span>
        </div>
      </div>

      {/* Character table */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        {/* Table header */}
        <div className="hidden border-b border-border-subtle bg-surface-hover/50 px-6 py-3 md:grid md:grid-cols-[1fr_120px_120px_140px_200px]">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Character</span>
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Slug</span>
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Status</span>
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Tags</span>
          <span className="text-right text-xs font-semibold uppercase tracking-wider text-text-muted">Actions</span>
        </div>

        {/* Character rows */}
        <div className="divide-y divide-border-subtle">
          {OFFICIAL_CHARACTERS.map((character, index) => (
            <div
              key={character.slug}
              className="group flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-surface-hover/30 md:grid md:grid-cols-[1fr_120px_120px_140px_200px] md:items-center md:gap-0"
            >
              {/* Character info */}
              <div className="flex items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${getInitialColors(index)} text-xs font-bold text-white`}>
                  {getInitials(character.displayName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {character.displayName}
                  </p>
                  <p className="truncate text-xs text-text-muted md:hidden">
                    {character.slug}
                  </p>
                </div>
              </div>

              {/* Slug */}
              <div className="hidden md:block">
                <code className="rounded-md bg-surface-hover px-2 py-1 text-xs text-text-secondary">
                  {character.slug}
                </code>
              </div>

              {/* Status */}
              <div>
                <Badge variant={character.status === 'available' ? 'success' : 'warning'}>
                  {character.status === 'available' ? 'Available' : 'Coming Soon'}
                </Badge>
              </div>

              {/* Tags */}
              <div className="flex flex-wrap gap-1">
                {character.tags?.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-1.5">
                <button
                  disabled
                  className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-muted opacity-50 transition-colors"
                  title="Editing coming soon"
                >
                  <EditIcon />
                  Edit
                </button>
                <Link
                  href={`/admin/characters/${character.slug}/media`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                >
                  <ImageIcon />
                  Media
                </Link>
                <Link
                  href="/admin/voices"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                  title="Configure character voice"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  </svg>
                  Voice
                </Link>
                <Link
                  href="/admin/avatars"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                  title="Configure digital human avatar"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="23 7 16 12 23 17 23 7" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                  Avatar
                </Link>
                <button
                  disabled
                  className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-text-muted opacity-50 transition-colors"
                  title="AI configuration coming soon"
                >
                  <CogIcon />
                  Configure AI
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
