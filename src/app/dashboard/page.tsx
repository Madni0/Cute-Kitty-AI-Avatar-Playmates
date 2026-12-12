'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/client-api';
import { FlashMessage, Panel, StatusPill, errMsg, type Flash } from '@/components/dashboard/kit';

interface Summary {
  user: { displayName: string | null; email: string; avatarUrl: string | null; createdAt: string; emailVerified: boolean; ageConfirmed: boolean };
  favorites: { slug: string; name: string; image: string; available: boolean; status: string }[];
  recentCharacters: { slug: string; name: string; image: string; lastAccessed: string; via: string }[];
  recentConversations: { id: string; title: string; characterSlug: string; characterName: string; updatedAt: string; messageCount: number }[];
  usage: { messagesSent: number; conversations: number; voiceSessions: number; voiceMinutes: number; videoSessions: number; videoMinutes: number };
  subscription: { tier: string | null; status: string | null; allowance: { basis: string; allowanceMinutes: number; usedMinutes: number; remainingMinutes: number } };
  services: { chatAiConfigured: boolean; chatProvider: string | null; emailConfigured: boolean };
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function DashboardPage() {
  const [s, setS] = useState<Summary | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  useEffect(() => {
    api<Summary>('/api/user/summary').then((r) => setS(r.data)).catch((e) => setFlash({ ok: false, text: errMsg(e, 'Could not load your dashboard.') }));
  }, []);

  const name = s?.user.displayName || 'there';
  const sub = s?.subscription;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text-primary)] sm:text-3xl" data-testid="welcome">Welcome back, {name}</h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">Everything below comes from your account.</p>
      </div>
      <FlashMessage flash={flash} testId="dash-flash" />
      {!s && !flash && <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>}

      {s && (
        <>
          <div className="flex flex-wrap gap-2" data-testid="service-pills">
            <StatusPill tone={s.services.chatAiConfigured ? 'ok' : 'warn'}>{s.services.chatAiConfigured ? 'AI chat connected' : 'AI chat not configured on this server'}</StatusPill>
            {!s.user.emailVerified && <StatusPill tone="warn">Email not verified</StatusPill>}
            {!s.user.ageConfirmed && <StatusPill tone="warn">Age not confirmed</StatusPill>}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="Profile summary" className="lg:col-span-1">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-accent-purple to-accent-pink text-lg font-bold text-white">
                  {s.user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (s.user.displayName || s.user.email).slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{s.user.displayName || 'No display name'}</p>
                  <p className="truncate text-xs text-[var(--color-text-muted)]">{s.user.email}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-2 text-sm" data-testid="account-summary">
                <div className="flex justify-between gap-2"><dt className="text-[var(--color-text-muted)]">Member since</dt><dd className="text-[var(--color-text-primary)]">{new Date(s.user.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--color-text-muted)]">Status</dt><dd><StatusPill tone="ok">Active</StatusPill></dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--color-text-muted)]">Email</dt><dd><StatusPill tone={s.user.emailVerified ? 'ok' : 'warn'}>{s.user.emailVerified ? 'Verified' : 'Not verified'}</StatusPill></dd></div>
                <div className="flex justify-between gap-2"><dt className="text-[var(--color-text-muted)]">Plan</dt><dd className="text-[var(--color-text-primary)]">{sub?.tier ?? 'None'}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <Link href="/dashboard/profile" className="underline">Edit profile</Link>
                <Link href="/dashboard/personalization" className="underline" data-testid="quick-personalization">Personalization</Link>
              </div>
            </Panel>

            <Panel title="Usage summary" className="lg:col-span-1" description="Counted from your account activity.">
              <dl className="grid grid-cols-2 gap-4 text-sm" data-testid="usage-summary">
                <div><dt className="text-xs text-[var(--color-text-muted)]">Messages sent</dt><dd className="text-xl font-semibold text-[var(--color-text-primary)]">{s.usage.messagesSent}</dd></div>
                <div><dt className="text-xs text-[var(--color-text-muted)]">Conversations</dt><dd className="text-xl font-semibold text-[var(--color-text-primary)]">{s.usage.conversations}</dd></div>
                <div><dt className="text-xs text-[var(--color-text-muted)]">Voice sessions</dt><dd className="text-xl font-semibold text-[var(--color-text-primary)]">{s.usage.voiceSessions}</dd></div>
                <div><dt className="text-xs text-[var(--color-text-muted)]">Video minutes</dt><dd className="text-xl font-semibold text-[var(--color-text-primary)]">{s.usage.videoMinutes}</dd></div>
              </dl>
              <p className="mt-4 text-xs text-[var(--color-text-muted)]">
                {sub?.allowance.basis === 'none' ? 'Video allowance: pending configuration.' : `Video allowance remaining: ${sub?.allowance.remainingMinutes} min.`}{' '}
                <Link href="/dashboard/subscription" className="underline">Details</Link>
              </p>
            </Panel>

            <Panel title="Quick access" className="lg:col-span-1">
              <ul className="grid grid-cols-2 gap-2 text-sm">
                {[['Personalization', '/dashboard/personalization'], ['Favorites', '/dashboard/favorites'], ['Privacy', '/dashboard/privacy'], ['Notifications', '/dashboard/notifications'], ['Subscription', '/dashboard/subscription'], ['Conversations', '/dashboard/conversations']].map(([l, h]) => (
                  <li key={h}><Link href={h} className="block rounded-xl border border-[var(--color-border-subtle)] px-3 py-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)]">{l}</Link></li>
                ))}
              </ul>
            </Panel>
          </div>

          <Panel title="Favorite characters">
            {s.favorites.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]" data-testid="dash-favorites-empty">No favorites yet. <Link href="/dashboard/characters" className="underline">Browse characters</Link></p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="dash-favorites">
                {s.favorites.map((f) => (
                  <li key={f.slug}>
                    <Link href={f.available ? `/chat/${f.slug}` : `/characters/${f.slug}`} className="block overflow-hidden rounded-xl border border-[var(--color-border-subtle)] hover:border-accent-purple">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={f.image} alt={f.name} className="aspect-square w-full object-cover" />
                      <span className="block truncate px-2 py-1.5 text-xs font-medium text-[var(--color-text-primary)]">{f.name}</span>
                      {!f.available && <span className="block px-2 pb-1.5 text-[10px] text-amber-300">Unavailable</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Recently accessed characters">
              {s.recentCharacters.length === 0 ? (
                <p className="text-sm text-[var(--color-text-muted)]" data-testid="dash-recent-empty">You haven&apos;t chatted with anyone yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border-subtle)]" data-testid="dash-recent-characters">
                  {s.recentCharacters.map((c) => (
                    <li key={c.slug}>
                      <Link href={`/characters/${c.slug}`} className="flex items-center gap-3 py-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={c.image} alt="" className="h-10 w-10 rounded-full object-cover" />
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[var(--color-text-primary)]">{c.name}</span><span className="block text-xs text-[var(--color-text-muted)]">{c.via} · {when(c.lastAccessed)}</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Recent conversations">
              {s.recentConversations.length === 0 ? (
                <p className="text-sm text-[var(--color-text-muted)]" data-testid="dash-convs-empty">No conversations yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--color-border-subtle)]" data-testid="dash-recent-conversations">
                  {s.recentConversations.map((c) => (
                    <li key={c.id}>
                      <Link href={`/chat/${c.characterSlug}?c=${c.id}`} className="block py-2.5">
                        <span className="block truncate text-sm font-medium text-[var(--color-text-primary)]">{c.title}</span>
                        <span className="block text-xs text-[var(--color-text-muted)]">{c.characterName} · {c.messageCount} messages · {when(c.updatedAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
