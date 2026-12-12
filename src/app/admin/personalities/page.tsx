'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ClientApiError } from '@/lib/client-api';
import { cn } from '@/lib/utils';

const ALL_MODES = [
  'normal',
  'friendly',
  'creative_storytelling',
  'interactive_roleplay',
  'learning_discussion',
  'personal_assistant',
  'interactive_games',
  'entertainment',
] as const;

interface Cfg {
  slug: string;
  displayName: string;
  description?: string;
  background: string;
  traits: string[];
  communicationStyle: string;
  toneOfVoice: string;
  interests: string[];
  humorStyle: string;
  emotionalStyle: string;
  roleplayPreferences?: string;
  conversationModes: string[];
  systemInstructions: string;
  greeting: string;
  isProvisional: boolean;
}
interface Readiness {
  portrait: boolean;
  textChat: { aiConfigured: boolean };
  voice: { voiceVerified: boolean; ttsConfigured: boolean; sttConfigured: boolean };
  avatar: { provider: string; providerImplemented: boolean; providerConfigured: boolean; avatarIdSet: boolean; active: boolean };
  supportedModes: string[];
}
interface Row {
  slug: string;
  displayName: string;
  status: string;
  customized: boolean;
  customizedFields: string[];
  updatedAt: string | null;
  effective: Cfg;
  defaults: Cfg;
  readiness: Readiness | null;
}

type Form = {
  description: string;
  background: string;
  traits: string;
  communicationStyle: string;
  toneOfVoice: string;
  interests: string;
  humorStyle: string;
  emotionalStyle: string;
  roleplayPreferences: string;
  systemInstructions: string;
  greeting: string;
  conversationModes: string[];
};

// Games and entertainment are available to every character unless an admin has chosen an explicit mode list,
// so the checkboxes start from that effective set (otherwise they would misstate what users can do).
const ALWAYS_ON = ['interactive_games', 'entertainment'];
const toForm = (c: Cfg, modesCustomized: boolean): Form => ({
  description: c.description ?? '',
  background: c.background,
  traits: c.traits.join(', '),
  communicationStyle: c.communicationStyle,
  toneOfVoice: c.toneOfVoice,
  interests: c.interests.join(', '),
  humorStyle: c.humorStyle,
  emotionalStyle: c.emotionalStyle,
  roleplayPreferences: c.roleplayPreferences ?? '',
  systemInstructions: c.systemInstructions,
  greeting: c.greeting,
  conversationModes: modesCustomized ? c.conversationModes : [...new Set([...c.conversationModes, ...ALWAYS_ON])],
});

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function Pill({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300')}>
      {children}
    </span>
  );
}

export default function AdminPersonalitiesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ systemPrompt: string; sampleReply: string | null; sampleUnavailableReason: string | null } | null>(null);
  const [sample, setSample] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await api<{ personalities: Row[] }>('/api/admin/personalities');
      setRows(r.data.personalities);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Could not load personalities.' });
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const current = useMemo(() => rows.find((r) => r.slug === sel) ?? null, [rows, sel]);

  const select = (r: Row) => {
    setSel(r.slug);
    setForm(toForm(r.effective, r.customizedFields.includes('conversationModes')));
    setPreview(null);
    setMsg(null);
  };

  const buildFields = (f: Form, base: Cfg) => {
    // Only send fields that differ from the built-in default.
    const d = toForm(base, false);
    const out: Record<string, unknown> = {};
    (['description', 'background', 'communicationStyle', 'toneOfVoice', 'humorStyle', 'emotionalStyle', 'roleplayPreferences', 'systemInstructions', 'greeting'] as const).forEach((k) => {
      if (f[k] !== d[k]) out[k] = f[k].trim() === '' ? null : f[k];
    });
    if (f.traits !== d.traits) out.traits = list(f.traits);
    if (f.interests !== d.interests) out.interests = list(f.interests);
    if (JSON.stringify([...f.conversationModes].sort()) !== JSON.stringify([...d.conversationModes].sort())) out.conversationModes = f.conversationModes;
    return out;
  };

  const save = async () => {
    if (!current || !form) return;
    const fields = buildFields(form, current.defaults);
    setBusy(true);
    setMsg(null);
    try {
      // Replace the full override: fields equal to defaults are cleared with null.
      const clear: Record<string, null> = {};
      current.customizedFields.forEach((k) => {
        if (!(k in fields)) clear[k] = null;
      });
      await api(`/api/admin/personalities/${current.slug}`, { method: 'PATCH', json: { fields: { ...clear, ...fields } } });
      setMsg({ ok: true, text: 'Saved. New conversations use this immediately.' });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!current) return;
    setBusy(true);
    try {
      const r = await api<Row>(`/api/admin/personalities/${current.slug}`, { method: 'DELETE' });
      setForm(toForm(r.data.effective, false));
      setMsg({ ok: true, text: 'Reset to built-in defaults.' });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Reset failed.' });
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async (r: Row) => {
    setBusy(true);
    try {
      await api(`/api/admin/personalities/${r.slug}`, { method: 'PATCH', json: { enabled: r.status === 'DISABLED' } });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Update failed.' });
    } finally {
      setBusy(false);
    }
  };

  const runPreview = async () => {
    if (!current || !form) return;
    setBusy(true);
    try {
      const r = await api<{ systemPrompt: string; sampleReply: string | null; sampleUnavailableReason: string | null }>(
        `/api/admin/personalities/${current.slug}/preview`,
        { method: 'POST', json: { draft: buildFields(form, current.defaults), ...(sample.trim() ? { sample } : {}) } }
      );
      setPreview(r.data);
      setMsg(null);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ClientApiError ? e.message : 'Preview failed.' });
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-text-primary outline-none focus:border-accent-purple';
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => (f ? { ...f, [k]: e.target.value } : f));

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mb-1 text-2xl font-bold text-text-primary">Character personalities</h1>
      <p className="mb-6 text-sm text-text-muted">
        Edit how each character speaks and behaves. Edits are stored as overrides on top of the built-in defaults and can be reset. Disabling a character blocks chat, voice and avatar sessions.
      </p>
      {msg && (
        <div role={msg.ok ? 'status' : 'alert'} data-testid="admin-message" className={cn('mb-4 rounded-xl border px-4 py-3 text-sm', msg.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-red-500/40 bg-red-500/10 text-red-200')}>
          {msg.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <ul className="flex flex-col gap-2" data-testid="personality-list">
          {rows.map((r) => (
            <li key={r.slug}>
              <div className={cn('rounded-xl border p-3', r.slug === sel ? 'border-accent-purple bg-accent-purple/10' : 'border-border-subtle bg-surface')}>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => select(r)} className="min-w-0 flex-1 text-left" aria-label={`Edit ${r.displayName}`}>
                    <span className="block truncate text-sm font-semibold text-text-primary">{r.displayName}</span>
                    <span className="block text-xs text-text-muted">{r.customized ? `Customised (${r.customizedFields.length})` : 'Built-in defaults'}</span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={r.status !== 'DISABLED'}
                    aria-label={`${r.displayName} enabled`}
                    disabled={busy}
                    onClick={() => toggleEnabled(r)}
                    className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', r.status !== 'DISABLED' ? 'bg-accent-purple' : 'bg-border')}
                  >
                    <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', r.status !== 'DISABLED' ? 'left-[22px]' : 'left-0.5')} />
                  </button>
                </div>
                {r.readiness && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Pill ok={r.readiness.portrait}>Portrait {r.readiness.portrait ? '✓' : 'missing'}</Pill>
                    <Pill ok={r.readiness.textChat.aiConfigured}>Chat {r.readiness.textChat.aiConfigured ? 'AI ready' : 'AI not configured'}</Pill>
                    <Pill ok={r.readiness.voice.voiceVerified && r.readiness.voice.ttsConfigured}>
                      Voice {r.readiness.voice.voiceVerified ? (r.readiness.voice.ttsConfigured ? 'ready' : 'no TTS key') : 'voice ID unverified'}
                    </Pill>
                    <Pill ok={r.readiness.avatar.providerConfigured && r.readiness.avatar.avatarIdSet && r.readiness.avatar.active}>
                      Avatar {r.readiness.avatar.providerConfigured ? (r.readiness.avatar.avatarIdSet ? 'ready' : 'no avatar ID') : 'provider not configured'}
                    </Pill>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div>
          {!current || !form ? (
            <p className="rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-text-muted">Select a character to edit.</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-4 sm:p-6"
              data-testid="personality-form"
            >
              <h2 className="text-lg font-semibold text-text-primary">{current.displayName}</h2>
              {current.readiness && (
                <p className="text-xs text-text-muted">
                  Supported modes: {current.readiness.supportedModes.join(', ') || 'none'} · Avatar provider: {current.readiness.avatar.provider}
                </p>
              )}
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Description<textarea className={field} rows={2} value={form.description} onChange={set('description')} maxLength={1500} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Background<textarea className={field} rows={3} value={form.background} onChange={set('background')} maxLength={2000} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Traits (comma separated)<input className={field} value={form.traits} onChange={set('traits')} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Speaking style<textarea className={field} rows={2} value={form.communicationStyle} onChange={set('communicationStyle')} maxLength={1000} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Tone of voice<input className={field} value={form.toneOfVoice} onChange={set('toneOfVoice')} maxLength={500} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Interests (comma separated)<input className={field} value={form.interests} onChange={set('interests')} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Humor style<input className={field} value={form.humorStyle} onChange={set('humorStyle')} maxLength={500} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Behavior / emotional style<textarea className={field} rows={2} value={form.emotionalStyle} onChange={set('emotionalStyle')} maxLength={800} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Roleplay preferences<textarea className={field} rows={2} value={form.roleplayPreferences} onChange={set('roleplayPreferences')} maxLength={1500} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Extra instructions<textarea className={field} rows={3} value={form.systemInstructions} onChange={set('systemInstructions')} maxLength={4000} /></label>
              <label className="flex flex-col gap-1 text-sm text-text-secondary">Greeting<input className={field} value={form.greeting} onChange={set('greeting')} maxLength={500} /></label>

              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm text-text-secondary">Conversation modes</legend>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {ALL_MODES.map((m) => (
                    <label key={m} className="flex items-center gap-2 text-sm text-text-secondary">
                      <input
                        type="checkbox"
                        checked={form.conversationModes.includes(m)}
                        onChange={(e) =>
                          setForm((f) => (f ? { ...f, conversationModes: e.target.checked ? [...f.conversationModes, m] : f.conversationModes.filter((x) => x !== m) } : f))
                        }
                        className="accent-accent-purple"
                      />
                      {m.replace(/_/g, ' ')}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className="h-10 rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink px-5 text-sm font-semibold text-white disabled:opacity-60">Save</button>
                <button type="button" disabled={busy || !current.customized} onClick={reset} className="h-10 rounded-xl border border-border px-4 text-sm text-text-secondary disabled:opacity-40">Reset to defaults</button>
              </div>

              <div className="border-t border-border-subtle pt-4">
                <h3 className="mb-2 text-sm font-semibold text-text-primary">Preview (uses unsaved edits)</h3>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input className={field} placeholder="Optional sample user message (needs a configured AI provider)" value={sample} onChange={(e) => setSample(e.target.value)} maxLength={500} />
                  <button type="button" disabled={busy} onClick={runPreview} className="h-10 shrink-0 rounded-xl border border-border px-4 text-sm text-text-secondary">Preview</button>
                </div>
                {preview && (
                  <div className="mt-3 flex flex-col gap-3" data-testid="preview-result">
                    {sample.trim() && (
                      <p className="rounded-xl bg-background p-3 text-sm text-text-secondary">
                        {preview.sampleReply ?? `No sample reply: ${preview.sampleUnavailableReason}`}
                      </p>
                    )}
                    <details>
                      <summary className="cursor-pointer text-sm text-text-secondary">System prompt</summary>
                      <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-background p-3 text-xs text-text-muted">{preview.systemPrompt}</pre>
                    </details>
                  </div>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
