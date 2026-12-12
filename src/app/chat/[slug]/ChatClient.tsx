'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { api, ClientApiError } from '@/lib/client-api';
import { cn } from '@/lib/utils';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  origin: 'user' | 'ai' | 'app';
  pending?: boolean;
}
interface Conv {
  id: string;
  title: string;
  mode: string;
  updatedAt: string;
  lastMessage?: string | null;
}
interface ListData {
  conversations: Conv[];
  status: { aiConfigured: boolean; provider: string | null };
  greeting: string | null;
  supportedModes: string[] | null;
}
interface ConvData {
  conversation: Conv;
  messages: Msg[];
  greeting: string | null;
  supportedModes: string[];
}

const MODE_LABELS: Record<string, string> = {
  normal: 'Normal conversation',
  storytelling: 'Storytelling',
  roleplay: 'Roleplay',
  games: 'Interactive games',
  learning: 'Learning and questions',
  entertainment: 'Entertainment',
};

const MAX_LEN = 2000;

type Notice =
  | { kind: 'age' }
  | { kind: 'email' }
  | { kind: 'ai_off' }
  | { kind: 'error'; text: string; retryAfter?: boolean };

export function ChatClient({
  character,
  user,
  initialConversationId,
}: {
  initialConversationId?: string;
  character: { slug: string; name: string; image: string; disabled: boolean };
  user: { ageConfirmed: boolean; needsEmailVerification: boolean };
}) {
  const [convs, setConvs] = useState<Conv[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [greeting, setGreeting] = useState<string | null>(null);
  const [modes, setModes] = useState<string[]>(['normal']);
  const [mode, setMode] = useState('normal');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<Notice | null>(
    character.disabled ? { kind: 'error', text: 'This character is currently unavailable.' } : null
  );
  const [ageConfirmed, setAgeConfirmed] = useState(user.ageConfirmed);
  const [emailNeeded, setEmailNeeded] = useState(user.needsEmailVerification);
  const [drawer, setDrawer] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [memory, setMemory] = useState<{ enabled: boolean; count: number } | null>(null);
  const [dob, setDob] = useState('');
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  const loadMemory = useCallback(async () => {
    try {
      const r = await api<{ enabled: boolean; memories: unknown[] }>(`/api/user/memories?characterSlug=${character.slug}`);
      setMemory({ enabled: r.data.enabled, count: r.data.memories.length });
    } catch {
      /* indicator is optional */
    }
  }, [character.slug]);

  const openConversation = useCallback(async (id: string) => {
    setLoading(true);
    setNotice(null);
    try {
      const r = await api<ConvData>(`/api/conversations/${id}`);
      setActive(id);
      setMessages(r.data.messages);
      setGreeting(r.data.greeting);
      setModes(r.data.supportedModes);
      setMode(r.data.conversation.mode);
      setDrawer(false);
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof ClientApiError ? e.message : 'Could not load the conversation.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api<ListData>(`/api/conversations?characterSlug=${character.slug}`);
        if (cancelled) return;
        setConvs(r.data.conversations);
        setAiConfigured(r.data.status.aiConfigured);
        setGreeting(r.data.greeting);
        if (r.data.supportedModes?.length) setModes(r.data.supportedModes);
        const startId = r.data.conversations.find((x) => x.id === initialConversationId)?.id ?? r.data.conversations[0]?.id;
        if (startId) await openConversation(startId);
        else setLoading(false);
      } catch (e) {
        if (cancelled) return;
        setLoading(false);
        setNotice({ kind: 'error', text: e instanceof ClientApiError ? e.message : 'Could not load your conversations.' });
      }
    })();
    loadMemory();
    return () => {
      cancelled = true;
    };
  }, [character.slug, initialConversationId, openConversation, loadMemory]);

  const refreshList = async () => {
    try {
      const r = await api<ListData>(`/api/conversations?characterSlug=${character.slug}`);
      setConvs(r.data.conversations);
    } catch {
      /* ignore */
    }
  };

  const handleApiFailure = (e: unknown) => {
    if (e instanceof ClientApiError) {
      if (e.code === 'AGE_REQUIRED') return setNotice({ kind: 'age' });
      if (e.code === 'EMAIL_NOT_VERIFIED') {
        setEmailNeeded(true);
        return setNotice({ kind: 'email' });
      }
      if (e.code === 'AI_NOT_CONFIGURED') {
        setAiConfigured(false);
        return setNotice({ kind: 'ai_off' });
      }
      return setNotice({ kind: 'error', text: e.message, retryAfter: e.code === 'AI_PROVIDER_ERROR' || e.code === 'RATE_LIMITED' });
    }
    setNotice({ kind: 'error', text: 'Something went wrong. Please try again.', retryAfter: true });
  };

  const newChat = () => {
    abortRef.current?.abort();
    setActive(null);
    setMessages([]);
    setNotice(null);
    setMode('normal');
    setDrawer(false);
  };

  const ensureConversation = async (): Promise<string> => {
    if (active) return active;
    const r = await api<{ conversation: Conv; greeting: string | null }>('/api/conversations', {
      method: 'POST',
      json: { characterSlug: character.slug, mode },
    });
    setActive(r.data.conversation.id);
    refreshList();
    return r.data.conversation.id;
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    if (text.length > MAX_LEN) return setNotice({ kind: 'error', text: `Messages can be up to ${MAX_LEN} characters.` });
    setNotice(null);
    setSending(true);
    const tempUser: Msg = { id: `tmp-u-${Date.now()}`, role: 'user', content: text, origin: 'user' };
    const tempAi: Msg = { id: `tmp-a-${Date.now()}`, role: 'assistant', content: '', origin: 'ai', pending: true };
    let convId: string;
    try {
      convId = await ensureConversation();
    } catch (err) {
      setSending(false);
      return handleApiFailure(err);
    }
    setInput('');
    setMessages((m) => [...m, tempUser, tempAi]);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const rollback = () => {
      setMessages((m) => m.filter((x) => x.id !== tempUser.id && x.id !== tempAi.id));
      setInput(text);
    };
    try {
      const res = await fetch(`/api/conversations/${convId}/messages/stream`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        let body: { error?: string; code?: string } = {};
        try {
          body = await res.json();
        } catch {
          /* ignore */
        }
        rollback();
        return handleApiFailure(new ClientApiError(body.error ?? `Request failed (${res.status})`, res.status, body.code));
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      let failed = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const raw = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const line = raw.split('\n').find((l) => l.startsWith('data: '));
          if (!line) continue;
          const ev = JSON.parse(line.slice(6));
          if (ev.type === 'user') {
            setMessages((m) => m.map((x) => (x.id === tempUser.id ? { ...ev.message } : x)));
          } else if (ev.type === 'delta') {
            setMessages((m) => m.map((x) => (x.id === tempAi.id ? { ...x, content: x.content + ev.text } : x)));
          } else if (ev.type === 'replace') {
            setMessages((m) => m.map((x) => (x.id === tempAi.id ? { ...x, content: ev.text } : x)));
          } else if (ev.type === 'done') {
            setMessages((m) => m.map((x) => (x.id === tempAi.id ? { ...ev.message } : x)));
          } else if (ev.type === 'error') {
            failed = true;
            rollback();
            handleApiFailure(new ClientApiError(ev.message, 502, ev.code));
          }
        }
      }
      if (!failed) refreshList();
      loadMemory();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        rollback();
        handleApiFailure(err);
      }
    } finally {
      setSending(false);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const changeMode = async (m: string) => {
    setMode(m);
    if (!active) return;
    try {
      await api(`/api/conversations/${active}`, { method: 'PATCH', json: { mode: m } });
    } catch (e) {
      handleApiFailure(e);
    }
  };

  const del = async (id: string) => {
    try {
      await api(`/api/conversations/${id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      if (id === active) newChat();
      refreshList();
    } catch (e) {
      handleApiFailure(e);
    }
  };

  const declareAge = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/user/age', { method: 'POST', json: { birthDate: dob } });
      setAgeConfirmed(true);
      setNotice(null);
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof ClientApiError ? err.message : 'Could not save your date of birth.' });
    }
  };

  const resend = async () => {
    try {
      const r = await api('/api/auth/resend-verification', { method: 'POST' });
      setResendMsg(r.message ?? 'Sent.');
    } catch (e) {
      setResendMsg(e instanceof ClientApiError ? e.message : 'Could not send.');
    }
  };

  const blocked = character.disabled;
  const canSend = !blocked && ageConfirmed && !emailNeeded && aiConfigured !== false;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-text-primary" data-testid="chat-root">
      {drawer && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setDrawer(false)} aria-hidden />}

      {/* Conversations */}
      <aside
        aria-label="Conversations"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col border-r border-border-subtle bg-surface transition-transform lg:static lg:translate-x-0',
          drawer ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border-subtle p-3">
          <Link href="/dashboard/characters" className="text-xs text-text-muted hover:text-text-primary">
            ← Characters
          </Link>
          <Link href="/dashboard/personalization" className="text-xs text-text-muted hover:text-text-primary">
            Preferences
          </Link>
          <button
            type="button"
            onClick={newChat}
            className="rounded-lg bg-gradient-to-r from-accent-purple to-accent-pink px-3 py-1.5 text-xs font-semibold text-white"
          >
            New chat
          </button>
        </div>
        <ul className="flex-1 overflow-y-auto p-2" data-testid="conversation-list">
          {convs.length === 0 && <li className="p-3 text-xs text-text-muted">No conversations yet.</li>}
          {convs.map((c) => (
            <li key={c.id} className="mb-1">
              <div className={cn('group flex items-center gap-1 rounded-xl', c.id === active ? 'bg-accent-purple/15' : 'hover:bg-surface-hover')}>
                <button type="button" onClick={() => openConversation(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                  <span className="block truncate text-sm font-medium">{c.title}</span>
                  <span className="block truncate text-xs text-text-muted">{c.lastMessage ?? 'Empty'}</span>
                </button>
                {confirmDelete === c.id ? (
                  <span className="flex shrink-0 gap-1 pr-2">
                    <button type="button" onClick={() => del(c.id)} className="rounded-md bg-red-600 px-2 py-1 text-xs text-white" aria-label="Confirm delete conversation">
                      Delete
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-md px-2 py-1 text-xs text-text-muted">
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(c.id)}
                    className="mr-1 shrink-0 rounded-md px-2 py-1 text-xs text-text-muted hover:text-red-400"
                    aria-label={`Delete conversation ${c.title}`}
                  >
                    ✕
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border-subtle bg-surface px-3 py-2.5 sm:px-4">
          <button type="button" onClick={() => setDrawer(true)} className="rounded-lg p-2 text-text-secondary hover:bg-surface-hover lg:hidden" aria-label="Open conversations">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={character.image} alt={character.name} className="h-10 w-10 shrink-0 rounded-full object-cover" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold sm:text-base">{character.name}</h1>
            <p className="truncate text-xs text-text-muted">
              AI character · fictional adult
              {memory && (
                <>
                  {' · '}
                  <Link href="/dashboard/memory" className="underline-offset-2 hover:underline" data-testid="memory-indicator">
                    {memory.enabled ? `Memory on (${memory.count} saved)` : 'Memory off'}
                  </Link>
                </>
              )}
            </p>
          </div>
          <label className="sr-only" htmlFor="mode">Conversation mode</label>
          <select
            id="mode"
            value={mode}
            onChange={(e) => changeMode(e.target.value)}
            disabled={sending}
            className="max-w-[9.5rem] rounded-lg border border-border-subtle bg-background px-2 py-1.5 text-xs text-text-primary sm:max-w-none"
          >
            {modes.map((m) => (
              <option key={m} value={m}>{MODE_LABELS[m] ?? m}</option>
            ))}
          </select>
        </header>

        {/* Notices */}
        <div className="space-y-2 px-3 pt-3 sm:px-4 empty:hidden">
          {aiConfigured === false && (
            <div role="status" data-testid="notice-ai-off" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              The AI service is not configured on this server yet, so {character.name} cannot reply. Your messages are not sent anywhere.
            </div>
          )}
          {!ageConfirmed && (
            <form onSubmit={declareAge} data-testid="notice-age" className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-sm sm:flex-row sm:items-end">
              <label className="flex flex-1 flex-col gap-1 text-text-secondary">
                Confirm your date of birth (18+ required) to chat
                <input type="date" name="birthDate" required value={dob} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDob(e.target.value)} className="h-10 rounded-xl border border-border-subtle bg-background px-3 text-text-primary" />
              </label>
              <button type="submit" className="h-10 rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-4 font-semibold text-white">Confirm</button>
            </form>
          )}
          {emailNeeded && (
            <div role="status" data-testid="notice-email" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Please verify your email address to chat.{' '}
              <button type="button" onClick={resend} className="font-semibold underline">Resend verification email</button>
              {resendMsg && <span className="ml-2">{resendMsg}</span>}
            </div>
          )}
          {notice?.kind === 'error' && (
            <div role="alert" data-testid="notice-error" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {notice.text}
              {notice.retryAfter && <span className="ml-1 text-red-300/80">Your message was kept — press Send to retry.</span>}
            </div>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-4" aria-live="polite" data-testid="messages">
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {loading && <p className="text-center text-sm text-text-muted">Loading…</p>}
            {!loading && greeting && (
              <div className="max-w-[85%] self-start rounded-2xl rounded-bl-md border border-border-subtle bg-surface px-4 py-2.5 text-sm" data-testid="greeting">
                {greeting}
                <span className="mt-1 block text-[10px] uppercase tracking-wide text-text-muted">Opening greeting</span>
              </div>
            )}
            {!loading && messages.length === 0 && !greeting && (
              <p className="text-center text-sm text-text-muted">Say hello to {character.name}.</p>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                data-role={m.role}
                data-origin={m.origin}
                className={cn(
                  'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm',
                  m.role === 'user'
                    ? 'self-end rounded-br-md bg-gradient-to-r from-accent-purple to-accent-pink text-white'
                    : 'self-start rounded-bl-md border border-border-subtle bg-surface'
                )}
              >
                {m.pending && !m.content ? <span className="animate-pulse text-text-muted">{character.name} is typing…</span> : m.content}
                {m.origin === 'app' && <span className="mt-1 block text-[10px] uppercase tracking-wide text-text-muted">Automated notice</span>}
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>

        {/* Composer */}
        <form onSubmit={send} className="border-t border-border-subtle bg-surface p-3 sm:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <label htmlFor="chat-input" className="sr-only">Message</label>
            <textarea
              id="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              maxLength={MAX_LEN + 200}
              placeholder={canSend ? `Message ${character.name}…` : 'Chat is unavailable right now'}
              disabled={!canSend || sending}
              className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-border-subtle bg-background px-4 py-2.5 text-sm text-text-primary outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/40 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!canSend || sending || !input.trim()}
              className="h-11 shrink-0 rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl text-[11px] text-text-muted">
            {character.name} is an AI character, not a real person. {input.length > MAX_LEN - 200 && `${input.length}/${MAX_LEN}`}
          </p>
        </form>
      </main>
    </div>
  );
}
