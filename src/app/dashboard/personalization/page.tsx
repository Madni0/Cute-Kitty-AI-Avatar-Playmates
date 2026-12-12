'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, Panel, SelectField, StatusPill, Switch, errMsg, inputClass, type Flash } from '@/components/dashboard/kit';
import { OFFICIAL_CHARACTERS } from '@/config/characters';

interface Opt { value: string; label: string }
interface Prefs {
  conversationStyle: string; responseLength: string; language: string; tone: string;
  preferredModes: string[]; greetingPreference: string; voiceRate: string;
}
interface Payload {
  preferences: Prefs;
  options: {
    conversationStyles: Opt[]; responseLengths: Opt[]; tones: Opt[]; languages: Opt[];
    greetingPreferences: Opt[]; voiceRates: Opt[]; modes: string[]; limits: { speakingStyle: number; notes: number };
  };
  status: { chat: { configured: boolean; provider: string | null }; voice: { sttConfigured: boolean; ttsConfigured: boolean } };
}
interface CharPrefs { preferredMode: string | null; speakingStyle: string | null; language: string | null; notes: string | null; useMemory: boolean | null }

const MODE_LABELS: Record<string, string> = {
  normal: 'Normal conversation', storytelling: 'Storytelling', roleplay: 'Roleplay',
  games: 'Interactive games', learning: 'Learning and questions', entertainment: 'Entertainment',
};

export default function PersonalizationPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const [busy, setBusy] = useState(false);
  const [memoryOn, setMemoryOn] = useState<boolean | null>(null);

  const [slug, setSlug] = useState(OFFICIAL_CHARACTERS[0]?.slug ?? '');
  const [cp, setCp] = useState<CharPrefs | null>(null);
  const [modes, setModes] = useState<string[]>([]);
  const [cFlash, setCFlash] = useState<Flash>(null);
  const [cBusy, setCBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [r, m] = await Promise.all([api<Payload>('/api/user/preferences'), api<{ memoryEnabled: boolean }>('/api/user/settings')]);
        setData(r.data);
        setPrefs(r.data.preferences);
        setMemoryOn(m.data.memoryEnabled);
      } catch (e) {
        setFlash({ ok: false, text: errMsg(e, 'Could not load your preferences.') });
      }
    })();
  }, []);

  const loadChar = useCallback(async (s: string) => {
    setCp(null);
    try {
      const r = await api<{ preferences: CharPrefs; supportedModes: string[] }>(`/api/user/character-preferences/${s}`);
      setCp(r.data.preferences);
      setModes(r.data.supportedModes);
    } catch (e) {
      setCFlash({ ok: false, text: errMsg(e, 'Could not load this character.') });
    }
  }, []);
  useEffect(() => {
    loadChar(slug);
    setCFlash(null);
  }, [slug, loadChar]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!prefs) return;
    setBusy(true);
    try {
      const r = await api<Prefs>('/api/user/preferences', { method: 'PUT', json: prefs });
      setPrefs(r.data);
      setFlash({ ok: true, text: 'Preferences saved. They apply to your next message.' });
    } catch (err) {
      setFlash({ ok: false, text: errMsg(err) });
    } finally {
      setBusy(false);
    }
  };

  const saveChar = async (e: FormEvent) => {
    e.preventDefault();
    if (!cp) return;
    setCBusy(true);
    try {
      const r = await api<CharPrefs>(`/api/user/character-preferences/${slug}`, { method: 'PUT', json: cp });
      setCp(r.data);
      setCFlash({ ok: true, text: 'Character preferences saved.' });
    } catch (err) {
      setCFlash({ ok: false, text: errMsg(err) });
    } finally {
      setCBusy(false);
    }
  };

  const resetChar = async () => {
    try {
      await api(`/api/user/character-preferences/${slug}`, { method: 'DELETE' });
      await loadChar(slug);
      setCFlash({ ok: true, text: 'Reset to your account-wide preferences.' });
    } catch (err) {
      setCFlash({ ok: false, text: errMsg(err) });
    }
  };

  const o = data?.options;
  const toggleMode = (m: string, on: boolean) => setPrefs((p) => (p ? { ...p, preferredModes: on ? [...p.preferredModes, m] : p.preferredModes.filter((x) => x !== m) } : p));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Personalization" subtitle="How characters talk to you. Your preferences adjust style only; each character's personality and the safety rules always come first." />

      {data && (
        <div className="flex flex-wrap gap-2" data-testid="service-status">
          <StatusPill tone={data.status.chat.configured ? 'ok' : 'warn'}>{data.status.chat.configured ? `AI chat connected (${data.status.chat.provider})` : 'AI chat not configured on this server'}</StatusPill>
          <StatusPill tone={data.status.voice.ttsConfigured ? 'ok' : 'warn'}>{data.status.voice.ttsConfigured ? 'Voice output available' : 'Voice output not configured'}</StatusPill>
          <StatusPill tone={data.status.voice.sttConfigured ? 'ok' : 'warn'}>{data.status.voice.sttConfigured ? 'Speech recognition available' : 'Speech recognition not configured'}</StatusPill>
        </div>
      )}

      <Panel title="Account-wide preferences">
        <form onSubmit={save} className="space-y-5" noValidate>
          <FlashMessage flash={flash} testId="prefs-flash" />
          {!prefs || !o ? (
            <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Conversation style" value={prefs.conversationStyle} onChange={(v) => setPrefs({ ...prefs, conversationStyle: v })} options={o.conversationStyles} />
                <SelectField label="Conversation tone" value={prefs.tone} onChange={(v) => setPrefs({ ...prefs, tone: v })} options={o.tones} />
                <SelectField label="Response length" value={prefs.responseLength} onChange={(v) => setPrefs({ ...prefs, responseLength: v })} options={o.responseLengths} />
                <SelectField label="Preferred language" value={prefs.language} onChange={(v) => setPrefs({ ...prefs, language: v })} options={o.languages} hint="The AI model is asked to reply in this language; quality depends on the model." />
                <SelectField label="Greeting" value={prefs.greetingPreference} onChange={(v) => setPrefs({ ...prefs, greetingPreference: v })} options={o.greetingPreferences} />
                <SelectField label="Voice speed" value={prefs.voiceRate} onChange={(v) => setPrefs({ ...prefs, voiceRate: v })} options={o.voiceRates} hint="Applied only when the voice provider supports speed changes." />
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-[var(--color-text-secondary)]">Preferred interaction modes</legend>
                <p className="mb-2 text-xs text-[var(--color-text-muted)]">New chats start in the first of these that the character supports.</p>
                <div className="grid gap-1 sm:grid-cols-2">
                  {o.modes.map((m) => (
                    <label key={m} className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                      <input type="checkbox" className="accent-accent-purple" checked={prefs.preferredModes.includes(m)} onChange={(e) => toggleMode(m, e.target.checked)} />
                      {MODE_LABELS[m] ?? m}
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="text-sm text-[var(--color-text-muted)]">
                Memory is <strong>{memoryOn === null ? '…' : memoryOn ? 'on' : 'off'}</strong>. Manage it under <a className="underline" href="/dashboard/privacy">Privacy</a>.
              </p>
              <Button type="submit" loading={busy} disabled={busy}>Save preferences</Button>
            </>
          )}
        </form>
      </Panel>

      <Panel title="Per-character preferences" description="Override your account-wide choices for one character. This never changes the character's own personality.">
        <form onSubmit={saveChar} className="space-y-4" noValidate>
          <FlashMessage flash={cFlash} testId="char-flash" />
          <SelectField label="Character" value={slug} onChange={setSlug} options={OFFICIAL_CHARACTERS.map((c) => ({ value: c.slug, label: c.displayName }))} />
          {!cp || !o ? (
            <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label="Preferred mode" value={cp.preferredMode ?? ''} onChange={(v) => setCp({ ...cp, preferredMode: v || null })} options={[{ value: '', label: 'Use my account setting' }, ...modes.map((m) => ({ value: m, label: MODE_LABELS[m] ?? m }))]} hint="Only modes this character supports are listed." />
                <SelectField label="Language" value={cp.language ?? ''} onChange={(v) => setCp({ ...cp, language: v || null })} options={[{ value: '', label: 'Use my account setting' }, ...o.languages]} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="speakingStyle" className="text-sm font-medium text-[var(--color-text-secondary)]">Preferred speaking style</label>
                <input id="speakingStyle" className={inputClass} maxLength={o.limits.speakingStyle} value={cp.speakingStyle ?? ''} onChange={(e) => setCp({ ...cp, speakingStyle: e.target.value || null })} placeholder="e.g. a bit more formal, fewer emojis" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="notes" className="text-sm font-medium text-[var(--color-text-secondary)]">Conversation preferences</label>
                <textarea id="notes" rows={2} className={inputClass} maxLength={o.limits.notes} value={cp.notes ?? ''} onChange={(e) => setCp({ ...cp, notes: e.target.value || null })} placeholder="e.g. I enjoy short riddles" />
                <p className="text-xs text-[var(--color-text-muted)]">Don&apos;t include passwords or contact details.</p>
              </div>
              <Switch
                label="Use saved memory with this character"
                description={memoryOn ? 'Turn off to stop this character using your saved notes.' : 'Memory is off for your account, so this has no effect until you turn it on.'}
                checked={cp.useMemory !== false}
                onChange={(v) => setCp({ ...cp, useMemory: v ? null : false })}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" loading={cBusy} disabled={cBusy}>Save for this character</Button>
                <Button type="button" variant="secondary" onClick={resetChar}>Reset</Button>
              </div>
            </>
          )}
        </form>
      </Panel>
    </div>
  );
}
