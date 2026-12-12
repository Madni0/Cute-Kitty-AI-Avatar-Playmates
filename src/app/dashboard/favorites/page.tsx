'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, StatusPill, errMsg, type Flash } from '@/components/dashboard/kit';

interface Fav { slug: string; name: string; description: string; image: string; status: string; available: boolean; addedAt: string }

const STATUS_LABEL: Record<string, string> = { AVAILABLE: 'Available', COMING_SOON: 'Coming soon', PREMIUM: 'Premium', DISABLED: 'Unavailable' };

export default function FavoritesPage() {
  const [favs, setFavs] = useState<Fav[] | null>(null);
  const [flash, setFlash] = useState<Flash>(null);

  const load = useCallback(async () => {
    try {
      setFavs((await api<{ favorites: Fav[] }>('/api/user/favorites')).data.favorites);
    } catch (e) {
      setFlash({ ok: false, text: errMsg(e, 'Could not load your favorites.') });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async (f: Fav) => {
    try {
      await api(`/api/user/favorites/${f.slug}`, { method: 'DELETE' });
      setFlash({ ok: true, text: `${f.name} removed from favorites.` });
      await load();
    } catch (e) {
      setFlash({ ok: false, text: errMsg(e) });
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Favorite characters" subtitle="Quick access to the characters you love." />
      <div className="mb-4"><FlashMessage flash={flash} testId="fav-flash" /></div>
      {favs === null && !flash && <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>}
      {favs && favs.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--color-border-subtle)] p-10 text-center" data-testid="favorites-empty">
          <p className="text-sm text-[var(--color-text-secondary)]">You haven&apos;t favorited anyone yet.</p>
          <Link href="/dashboard/characters" className="mt-4 inline-block"><Button>Browse characters</Button></Link>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="favorites-list">
        {favs?.map((f) => (
          <li key={f.slug} className="overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
            <Link href={`/characters/${f.slug}`} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.image} alt={f.name} className="aspect-[4/5] w-full object-cover" />
            </Link>
            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="truncate text-base font-semibold text-[var(--color-text-primary)]">{f.name}</h2>
                <StatusPill tone={f.available ? 'ok' : 'warn'}>{STATUS_LABEL[f.status] ?? f.status}</StatusPill>
              </div>
              <div className="flex flex-wrap gap-2">
                {f.available ? (
                  <Link href={`/chat/${f.slug}`}><Button size="sm">Text chat</Button></Link>
                ) : (
                  <Button size="sm" disabled title="This character is not available right now">Text chat</Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => remove(f)} aria-label={`Remove ${f.name} from favorites`}>Remove</Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
