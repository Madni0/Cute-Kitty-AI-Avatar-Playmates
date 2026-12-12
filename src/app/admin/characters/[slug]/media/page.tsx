'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MediaUploadDropzone } from '@/components/admin';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CharacterImage,
  Skeleton,
  VideoPlayer,
} from '@/components/ui';
import { cn } from '@/lib/utils';

interface MediaRecord {
  id: string;
  characterId: string;
  type: string;
  url: string;
  filename: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  isPrimary: boolean;
  order: number;
  createdAt: string;
}

interface CharacterSummary {
  id: string;
  slug: string;
  displayName: string;
  referenceImage: string | null;
  previewVideo: string | null;
  status: string;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getTypeBadgeVariant(
  type: string
): 'default' | 'secondary' | 'success' | 'warning' | 'premium' {
  if (type === 'image') return 'default';
  if (type === 'video') return 'premium';
  if (type === 'audio') return 'success';
  return 'secondary';
}

export default function AdminCharacterMediaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = React.use(params);

  const [character, setCharacter] = useState<CharacterSummary | null>(null);
  const [media, setMedia] = useState<MediaRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyMediaId, setBusyMediaId] = useState<string | null>(null);

  const fetchCharacter = useCallback(async (): Promise<CharacterSummary | null> => {
    const res = await fetch(
      `/api/admin/characters?search=${encodeURIComponent(slug)}&pageSize=50`
    );
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: CharacterSummary[];
      error?: string;
    } | null;

    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Failed to load character (${res.status})`);
    }

    const match = (json.data ?? []).find((c) => c.slug === slug);
    if (!match) {
      throw new Error(`Character "${slug}" not found.`);
    }

    setCharacter(match);
    return match;
  }, [slug]);

  const fetchMedia = useCallback(async (characterId: string): Promise<void> => {
    const res = await fetch(`/api/admin/characters/${characterId}/media`);
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: MediaRecord[];
      error?: string;
    } | null;

    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `Failed to load media (${res.status})`);
    }

    setMedia(json.data ?? []);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const char = await fetchCharacter();
      if (char) {
        await fetchMedia(char.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [fetchCharacter, fetchMedia]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshMediaAndCharacter = useCallback(async () => {
    if (!character) return;
    setActionError(null);
    try {
      await Promise.all([fetchCharacter(), fetchMedia(character.id)]);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to refresh media.'
      );
    }
  }, [character, fetchCharacter, fetchMedia]);

  const handleDeleteMedia = useCallback(
    async (item: MediaRecord) => {
      if (!character || busyMediaId) return;
      const label = item.filename || item.type;
      const confirmed = window.confirm(
        `Delete "${label}"? This action cannot be undone.`
      );
      if (!confirmed) return;

      setBusyMediaId(item.id);
      setActionError(null);
      try {
        const res = await fetch(
          `/api/admin/characters/${character.id}/media/${item.id}`,
          { method: 'DELETE' }
        );
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
        } | null;

        if (!res.ok || !json?.success) {
          throw new Error(
            json?.error || `Failed to delete media (${res.status})`
          );
        }

        await refreshMediaAndCharacter();
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to delete media.'
        );
      } finally {
        setBusyMediaId(null);
      }
    },
    [busyMediaId, character, refreshMediaAndCharacter]
  );

  const handleSetPrimary = useCallback(
    async (item: MediaRecord) => {
      if (!character || busyMediaId) return;

      setBusyMediaId(item.id);
      setActionError(null);
      try {
        const res = await fetch(
          `/api/admin/characters/${character.id}/media/${item.id}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isPrimary: true }),
          }
        );
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
        } | null;

        if (!res.ok || !json?.success) {
          throw new Error(
            json?.error || `Failed to set primary media (${res.status})`
          );
        }

        await refreshMediaAndCharacter();
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to set primary media.'
        );
      } finally {
        setBusyMediaId(null);
      }
    },
    [busyMediaId, character, refreshMediaAndCharacter]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton shape="card" className="h-80" />
          <Skeleton shape="card" className="h-80" />
          <Skeleton shape="card" className="h-80" />
        </div>
        <Skeleton shape="card" className="h-56" />
      </div>
    );
  }

  if (error || !character) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin/characters"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
        >
          <span aria-hidden="true">&larr;</span>
          Back to Characters
        </Link>

        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader>
            <CardTitle className="text-red-400">Unable to Load Character Media</CardTitle>
            <CardDescription className="text-red-300/80">
              {error ?? 'Character could not be found.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="secondary" size="sm" onClick={() => void loadAll()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const primaryImage =
    media.find((m) => m.type === 'image' && m.isPrimary)?.url ??
    character.referenceImage ??
    null;

  const primaryVideo =
    media.find((m) => m.type === 'video' && m.isPrimary)?.url ??
    character.previewVideo ??
    null;

  const primaryAudio =
    media.find((m) => m.type === 'audio' && m.isPrimary)?.url ??
    media.find((m) => m.type === 'audio')?.url ??
    null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/characters"
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
          >
            <span aria-hidden="true">&larr;</span>
            Back to Characters
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold text-[var(--color-text-primary)]">
              {character.displayName}
            </h1>
            <code className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2.5 py-1 text-xs text-[var(--color-text-secondary)]">
              {character.slug}
            </code>
          </div>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Upload and manage profile images, preview videos, and audio clips.
          </p>
        </div>

        <Badge variant="default" className="self-start sm:self-center">
          {media.length} {media.length === 1 ? 'file' : 'files'}
        </Badge>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
        >
          {actionError}
        </div>
      )}

      {/* Upload Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Image Upload Card */}
        <Card>
          <CardHeader>
            <CardTitle>Image Upload</CardTitle>
            <CardDescription>
              Profile and gallery images (JPG, PNG, WebP, GIF)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)]">
              <CharacterImage
                src={primaryImage}
                alt={character.displayName}
                aspectRatio="4/3"
                className="w-full"
              />
            </div>
            <MediaUploadDropzone
              characterId={character.id}
              characterSlug={character.slug}
              mediaType="image"
              currentMediaUrl={primaryImage}
              onUploadComplete={() => void refreshMediaAndCharacter()}
            />
          </CardContent>
        </Card>

        {/* Video Upload Card */}
        <Card>
          <CardHeader>
            <CardTitle>Video Upload</CardTitle>
            <CardDescription>
              Preview and loop videos (MP4, WebM)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {primaryVideo ? (
              <VideoPlayer
                src={primaryVideo}
                poster={primaryImage ?? undefined}
                className="aspect-[4/3] w-full"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] text-sm text-[var(--color-text-muted)]">
                No primary video uploaded
              </div>
            )}
            <MediaUploadDropzone
              characterId={character.id}
              characterSlug={character.slug}
              mediaType="video"
              currentMediaUrl={primaryVideo}
              onUploadComplete={() => void refreshMediaAndCharacter()}
            />
          </CardContent>
        </Card>

        {/* Audio Upload Card */}
        <Card>
          <CardHeader>
            <CardTitle>Audio Upload</CardTitle>
            <CardDescription>
              Voice samples and audio clips (MP3, WAV, OGG, WebM)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {primaryAudio ? (
              <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] p-4">
                <p className="mb-2 text-xs font-medium text-[var(--color-text-secondary)]">
                  Current Audio Preview
                </p>
                <audio src={primaryAudio} controls className="w-full" />
              </div>
            ) : (
              <div className="flex h-24 w-full items-center justify-center rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] text-sm text-[var(--color-text-muted)]">
                No audio uploaded
              </div>
            )}
            <MediaUploadDropzone
              characterId={character.id}
              characterSlug={character.slug}
              mediaType="audio"
              currentMediaUrl={primaryAudio}
              onUploadComplete={() => void refreshMediaAndCharacter()}
            />
          </CardContent>
        </Card>
      </div>

      {/* Media Gallery */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)]">
              Media Gallery
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              All uploaded media assets for {character.displayName}.
            </p>
          </div>
        </div>

        {media.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-sm text-[var(--color-text-muted)]">
                No media uploaded yet. Use the upload cards above to add images,
                videos, or audio.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((item) => {
              const isBusy = busyMediaId === item.id;
              const displayName =
                item.filename || item.url.split('/').pop() || 'Untitled';

              return (
                <Card
                  key={item.id}
                  className={cn(
                    'flex flex-col justify-between overflow-hidden',
                    item.isPrimary &&
                      'border-[var(--color-accent-purple)]/50'
                  )}
                >
                  <CardContent className="space-y-3 p-4">
                    {/* Preview */}
                    {item.type === 'image' && (
                      <div className="overflow-hidden rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)]">
                        <img
                          src={item.url}
                          alt={displayName}
                          className="h-40 w-full object-cover"
                        />
                      </div>
                    )}

                    {item.type === 'video' && (
                      <div className="overflow-hidden rounded-lg border border-[var(--color-border-subtle)] bg-black">
                        <video
                          src={item.url}
                          controls
                          playsInline
                          preload="metadata"
                          className="h-40 w-full object-cover"
                        />
                      </div>
                    )}

                    {item.type === 'audio' && (
                      <div className="flex h-20 items-center rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] px-3">
                        <audio src={item.url} controls className="w-full" />
                      </div>
                    )}

                    {/* Metadata */}
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className="truncate text-sm font-medium text-[var(--color-text-primary)]"
                          title={displayName}
                        >
                          {displayName}
                        </p>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge variant={getTypeBadgeVariant(item.type)}>
                            {item.type}
                          </Badge>
                          {item.isPrimary && (
                            <Badge variant="default">Primary</Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)]">
                        <span>{formatBytes(item.sizeBytes)}</span>
                        <span>{formatDate(item.createdAt)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-2 pt-2">
                      {!item.isPrimary && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          loading={isBusy}
                          onClick={() => void handleSetPrimary(item)}
                        >
                          Set Primary
                        </Button>
                      )}
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleDeleteMedia(item)}
                      >
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
