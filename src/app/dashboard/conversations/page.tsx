'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';

interface Conv {
  id: string;
  characterSlug: string;
  characterName: string;
  title: string;
  updatedAt: string;
  lastMessage?: string | null;
  messageCount?: number;
}

export default function ConversationsPage() {
  const [convs, setConvs] = useState<Conv[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ conversations: Conv[] }>('/api/conversations');
      setConvs(r.data.conversations);
      setError(null);
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : 'Could not load conversations.');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id: string) => {
    try {
      await api(`/api/conversations/${id}`, { method: 'DELETE' });
      setConfirm(null);
      load();
    } catch (e) {
      setError(e instanceof ClientApiError ? e.message : 'Could not delete.');
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold text-[var(--color-text-primary)]">Conversations</h1>
      <p className="mb-6 text-sm text-[var(--color-text-muted)]">Your text chat history. Only you can see it.</p>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {convs === null && !error && <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>}

      {convs && convs.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-[var(--color-text-secondary)]">You haven&apos;t started any conversations yet.</p>
            <Link href="/dashboard/characters"><Button>Choose a character</Button></Link>
          </CardContent>
        </Card>
      )}

      <ul className="flex flex-col gap-3" data-testid="conversation-history">
        {convs?.map((c) => (
          <li key={c.id}>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <Link href={`/chat/${c.characterSlug}?c=${c.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{c.title}</p>
                  <p className="truncate text-xs text-[var(--color-text-muted)]">
                    {c.characterName} · {c.messageCount ?? 0} messages · {new Date(c.updatedAt).toLocaleDateString()}
                  </p>
                  {c.lastMessage && <p className="mt-1 truncate text-xs text-[var(--color-text-secondary)]">{c.lastMessage}</p>}
                </Link>
                {confirm === c.id ? (
                  <span className="flex shrink-0 gap-2">
                    <Button size="sm" variant="danger" onClick={() => remove(c.id)}>Delete</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                  </span>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(c.id)} aria-label={`Delete conversation ${c.title}`}>✕</Button>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
