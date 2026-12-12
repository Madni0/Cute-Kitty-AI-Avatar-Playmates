'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';
import { OFFICIAL_CHARACTERS } from '@/config/characters';

interface Mem {
  id: string;
  value: string;
  characterSlug: string;
  characterName: string;
  createdAt: string;
}

export default function MemoryPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [mems, setMems] = useState<Mem[]>([]);
  const [max, setMax] = useState(300);
  const [slug, setSlug] = useState(OFFICIAL_CHARACTERS[0]?.slug ?? '');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ enabled: boolean; memories: Mem[]; maxLength: number }>('/api/user/memories');
      setEnabled(r.data.enabled);
      setMems(r.data.memories);
      setMax(r.data.maxLength);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Could not load memory.' });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async () => {
    try {
      await api('/api/user/settings', { method: 'PATCH', json: { memoryEnabled: !enabled } });
      setEnabled(!enabled);
      setMsg({ ok: true, text: !enabled ? 'Memory is on.' : 'Memory is off. Saved items are kept until you delete them, but characters will not use them.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Could not update the setting.' });
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/user/memories', { method: 'POST', json: { characterSlug: slug, value: text } });
      setText('');
      setMsg({ ok: true, text: 'Saved.' });
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ClientApiError ? err.message : 'Could not save.' });
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/api/user/memories/${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Could not delete.' });
    }
  };

  const removeAll = async () => {
    try {
      const r = await api<{ deleted: number }>('/api/user/memories', { method: 'DELETE' });
      setConfirmAll(false);
      setMsg({ ok: true, text: `Deleted ${r.data.deleted} saved ${r.data.deleted === 1 ? 'item' : 'items'}.` });
      load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Could not delete.' });
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold text-[var(--color-text-primary)]">Memory</h1>
      <p className="mb-6 text-sm text-[var(--color-text-muted)]">
        Memory is optional and off by default. When on, a character can use short notes you choose to save for it. Nothing is saved
        automatically, and characters only remember what is listed here.
      </p>

      {msg && (
        <div role={msg.ok ? 'status' : 'alert'} data-testid="memory-message" className={`mb-4 rounded-xl border px-4 py-3 text-sm ${msg.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-red-500/40 bg-red-500/10 text-red-200'}`}>
          {msg.text}
        </div>
      )}

      <Card className="mb-6">
        <CardContent className="flex items-center justify-between gap-4 p-4">
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">Use memory</p>
            <p className="text-xs text-[var(--color-text-muted)]">{enabled === null ? 'Loading…' : enabled ? 'On' : 'Off'}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled === true}
            aria-label="Use memory"
            disabled={enabled === null}
            onClick={toggle}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${enabled ? 'bg-accent-purple' : 'bg-border'}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Add a note</CardTitle>
          <CardDescription>Don&apos;t include passwords, contact details, addresses, payment, health or ID information.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={add} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm text-[var(--color-text-secondary)]">
              Character
              <select value={slug} onChange={(e) => setSlug(e.target.value)} className="h-10 rounded-xl border border-border-subtle bg-background px-3 text-sm text-text-primary">
                {OFFICIAL_CHARACTERS.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.displayName}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm text-[var(--color-text-secondary)]">
              Note ({text.length}/{max})
              <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={max} rows={2} placeholder="e.g. I like jazz and hiking" className="rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-text-primary" />
            </label>
            <Button type="submit" disabled={!enabled || text.trim().length < 2} className="self-start">Save note</Button>
            {enabled === false && <p className="text-xs text-[var(--color-text-muted)]">Turn memory on to save notes.</p>}
          </form>
        </CardContent>
      </Card>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">Saved notes ({mems.length})</h2>
        {mems.length > 0 &&
          (confirmAll ? (
            <span className="flex gap-2">
              <Button size="sm" variant="danger" onClick={removeAll}>Delete all</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmAll(false)}>Cancel</Button>
            </span>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setConfirmAll(true)}>Delete all</Button>
          ))}
      </div>
      {mems.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]" data-testid="memory-empty">Nothing saved.</p>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="memory-list">
          {mems.map((m) => (
            <li key={m.id} className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface p-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm text-[var(--color-text-primary)]">{m.value}</p>
                <p className="text-xs text-[var(--color-text-muted)]">For {m.characterName} · {new Date(m.createdAt).toLocaleDateString()}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => remove(m.id)} aria-label={`Delete note: ${m.value.slice(0, 30)}`}>Delete</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
