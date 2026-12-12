'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button, Input } from '@/components/ui';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, Panel, Switch, errMsg, type Flash } from '@/components/dashboard/kit';

interface Mem { id: string; value: string; characterName: string; createdAt: string }

export default function PrivacyPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [mems, setMems] = useState<Mem[]>([]);
  const [memFlash, setMemFlash] = useState<Flash>(null);
  const [histFlash, setHistFlash] = useState<Flash>(null);
  const [confirmHist, setConfirmHist] = useState(false);
  const [expFlash, setExpFlash] = useState<Flash>(null);
  const [expBusy, setExpBusy] = useState(false);
  const [delFlash, setDelFlash] = useState<Flash>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [pw, setPw] = useState('');
  const [typed, setTyped] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api<{ enabled: boolean; memories: Mem[] }>('/api/user/memories');
      setEnabled(r.data.enabled);
      setMems(r.data.memories);
    } catch (e) {
      setMemFlash({ ok: false, text: errMsg(e, 'Could not load memory.') });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const toggleMemory = async (v: boolean) => {
    try {
      await api('/api/user/settings', { method: 'PATCH', json: { memoryEnabled: v } });
      setEnabled(v);
      setMemFlash({ ok: true, text: v ? 'Memory is on.' : 'Memory is off. Saved notes are kept until you delete them, but characters will not use them.' });
    } catch (e) {
      setMemFlash({ ok: false, text: errMsg(e) });
    }
  };

  const deleteMem = async (m: Mem) => {
    try {
      await api(`/api/user/memories/${m.id}`, { method: 'DELETE' });
      setMemFlash({ ok: true, text: 'Memory deleted.' });
      await load();
    } catch (e) {
      setMemFlash({ ok: false, text: errMsg(e) });
    }
  };

  const clearHistory = async () => {
    try {
      const r = await api<{ deletedConversations: number; deletedMessages: number }>('/api/user/conversations/clear', { method: 'POST', json: { confirm: true } });
      setConfirmHist(false);
      setHistFlash({ ok: true, text: `Deleted ${r.data.deletedConversations} conversation(s) and ${r.data.deletedMessages} message(s).` });
    } catch (e) {
      setHistFlash({ ok: false, text: errMsg(e) });
    }
  };

  const download = async () => {
    setExpBusy(true);
    try {
      const res = await fetch('/api/user/export', { credentials: 'same-origin' });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'Export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cute-kitty-data-export.json';
      a.click();
      URL.revokeObjectURL(url);
      setExpFlash({ ok: true, text: `Your data export was generated and downloaded (${Math.round(blob.size / 1024) || 1} KB).` });
    } catch (e) {
      setExpFlash({ ok: false, text: errMsg(e) });
    } finally {
      setExpBusy(false);
    }
  };

  const deleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (typed !== 'DELETE') return setDelFlash({ ok: false, text: 'Type DELETE to confirm.' });
    setDelBusy(true);
    try {
      const r = await api<{ deleted: boolean }>('/api/user/delete', { method: 'POST', json: { password: pw, confirmation: typed } });
      if (!r.data.deleted) throw new Error('The server could not confirm the deletion. Your account may still exist.');
      window.location.href = '/?account=deleted';
    } catch (err) {
      setDelFlash({ ok: false, text: errMsg(err) });
      setDelBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Privacy" subtitle="Control what is remembered, export your data, or delete it." />

      <Panel title="Memory" description="Optional. Characters only remember notes you chose to save, and only while memory is on.">
        <FlashMessage flash={memFlash} testId="memory-flash" />
        <Switch label="Use memory" description={enabled === null ? 'Loading…' : enabled ? 'On' : 'Off'} checked={enabled === true} disabled={enabled === null} onChange={toggleMemory} />
        <h3 className="mt-2 text-sm font-semibold text-[var(--color-text-primary)]">Saved notes ({mems.length})</h3>
        {mems.length === 0 ? (
          <p className="mt-1 text-sm text-[var(--color-text-muted)]" data-testid="privacy-memory-empty">Nothing saved.</p>
        ) : (
          <ul className="mt-2 space-y-2" data-testid="privacy-memory-list">
            {mems.map((m) => (
              <li key={m.id} className="flex items-start gap-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm text-[var(--color-text-primary)]">{m.value}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">For {m.characterName} · {new Date(m.createdAt).toLocaleDateString()}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => deleteMem(m)} aria-label={`Delete note: ${m.value.slice(0, 30)}`}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-[var(--color-text-muted)]"><Link href="/dashboard/memory" className="underline">Add or manage notes</Link></p>
      </Panel>

      <Panel title="Conversation history" description="Permanently deletes all your text chats and their messages.">
        <FlashMessage flash={histFlash} testId="history-flash" />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {confirmHist ? (
            <>
              <span className="text-sm text-[var(--color-text-secondary)]">This cannot be undone.</span>
              <Button variant="danger" size="sm" onClick={clearHistory}>Yes, delete all history</Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmHist(false)}>Cancel</Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmHist(true)}>Clear conversation history</Button>
          )}
        </div>
      </Panel>

      <Panel title="Export your data" description="Downloads a JSON file with your profile, settings, preferences, favorites, conversations, saved memory and usage records. Password hashes and session tokens are never included.">
        <FlashMessage flash={expFlash} testId="export-flash" />
        <div className="mt-3"><Button variant="secondary" onClick={download} loading={expBusy} disabled={expBusy}>Download my data</Button></div>
      </Panel>

      <Panel title="Delete account" description="Permanently deletes your account, conversations, memory, preferences and usage records. This cannot be undone.">
        <FlashMessage flash={delFlash} testId="delete-flash" />
        {showDelete ? (
          <form onSubmit={deleteAccount} className="mt-3 space-y-4" noValidate>
            <Input label="Your password" name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <Input label="Type DELETE to confirm" name="confirmation" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            <div className="flex gap-2">
              <Button type="submit" variant="danger" loading={delBusy} disabled={delBusy || !pw}>Permanently delete my account</Button>
              <Button type="button" variant="ghost" onClick={() => { setShowDelete(false); setPw(''); setTyped(''); }}>Cancel</Button>
            </div>
          </form>
        ) : (
          <div className="mt-3"><Button variant="danger" onClick={() => setShowDelete(true)}>Delete my account…</Button></div>
        )}
      </Panel>

      <Panel title="Privacy information">
        <ul className="list-disc space-y-2 pl-5 text-sm text-[var(--color-text-secondary)]">
          <li>Your conversations, saved memory, preferences, favorites and usage records are stored in this site&apos;s database and are visible only to your account (and to administrators who operate the database).</li>
          <li>When you chat, your messages and the character instructions are sent to the AI provider configured by the site operator to produce replies. Voice and video sessions use the speech and avatar providers the operator configured. Each provider has its own retention policy.</li>
          <li>Memory is off by default and only holds notes you save. Sensitive details (passwords, contact details, payment, health and ID information) are rejected.</li>
          <li>Age confirmation is a self-declared date of birth; it is stored with your account.</li>
          <li>Deleting history or your account removes the data from this site&apos;s database. It cannot recall copies already processed by third-party providers.</li>
        </ul>
      </Panel>
    </div>
  );
}
