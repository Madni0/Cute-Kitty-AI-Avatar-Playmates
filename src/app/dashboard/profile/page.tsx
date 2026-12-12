'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@/components/ui';
import { api } from '@/lib/client-api';
import { FlashMessage, PageHeader, Panel, StatusPill, errMsg, inputClass, type Flash } from '@/components/dashboard/kit';

interface Profile {
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: string;
  emailVerified: boolean;
  ageConfirmed: boolean;
  createdAt: string;
  status: string;
  bio: string;
  timezone: string;
  locale: string;
}

const LOCALES = ['en-US', 'en-GB', 'es-ES', 'fr-FR', 'de-DE', 'it-IT', 'pt-BR', 'nl-NL', 'ar-SA', 'hi-IN', 'ja-JP', 'ko-KR', 'zh-CN'];

export default function ProfilePage() {
  const [p, setP] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [tz, setTz] = useState('UTC');
  const [locale, setLocale] = useState('en-US');
  const [flash, setFlash] = useState<Flash>(null);
  const [pwFlash, setPwFlash] = useState<Flash>(null);
  const [picFlash, setPicFlash] = useState<Flash>(null);
  const [mailFlash, setMailFlash] = useState<Flash>(null);
  const [saving, setSaving] = useState(false);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [picBusy, setPicBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [zones, setZones] = useState<string[]>(['UTC']);

  const load = useCallback(async () => {
    try {
      const r = await api<Profile>('/api/user/profile');
      setP(r.data);
      setName(r.data.displayName ?? '');
      setBio(r.data.bio);
      setTz(r.data.timezone);
      setLocale(r.data.locale);
    } catch (e) {
      setFlash({ ok: false, text: errMsg(e, 'Could not load your profile.') });
    }
  }, []);
  useEffect(() => {
    load();
    try {
      const z = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
      if (z?.length) setZones(['UTC', ...z.filter((x) => x !== 'UTC')]);
    } catch {
      /* keep UTC */
    }
  }, [load]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setFlash({ ok: false, text: 'Display name is required.' });
    setSaving(true);
    try {
      await api('/api/user/profile', { method: 'PATCH', json: { displayName: name.trim(), bio, timezone: tz, locale } });
      setFlash({ ok: true, text: 'Profile saved.' });
      await load();
    } catch (err) {
      setFlash({ ok: false, text: errMsg(err) });
    } finally {
      setSaving(false);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setPicFlash({ ok: false, text: 'The image must be 2 MB or smaller.' });
    setPicBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/user/avatar', { method: 'POST', body: fd, credentials: 'same-origin' });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) throw new Error(body?.error ?? 'Upload failed.');
      setPicFlash({ ok: true, text: 'Profile picture updated.' });
      await load();
    } catch (err) {
      setPicFlash({ ok: false, text: errMsg(err) });
    } finally {
      setPicBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removePic = async () => {
    try {
      await api('/api/user/avatar', { method: 'DELETE' });
      setPicFlash({ ok: true, text: 'Profile picture removed.' });
      await load();
    } catch (err) {
      setPicFlash({ ok: false, text: errMsg(err) });
    }
  };

  const changePw = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return setPwFlash({ ok: false, text: 'New password must be at least 8 characters.' });
    if (next !== again) return setPwFlash({ ok: false, text: 'The new passwords do not match.' });
    setPwBusy(true);
    try {
      const r = await api<{ otherSessionsRevoked: number; noticeEmailSent: boolean; emailConfigured: boolean }>('/api/user/password', {
        method: 'POST',
        json: { currentPassword: cur, newPassword: next },
      });
      setCur('');
      setNext('');
      setAgain('');
      setPwFlash({
        ok: true,
        text: `Password changed. ${r.data.otherSessionsRevoked} other session(s) signed out. ${r.data.noticeEmailSent ? 'A confirmation email was sent.' : r.data.emailConfigured ? 'The confirmation email could not be sent.' : 'No confirmation email was sent because email delivery is not configured.'}`,
      });
    } catch (err) {
      setPwFlash({ ok: false, text: errMsg(err) });
    } finally {
      setPwBusy(false);
    }
  };

  const resend = async () => {
    try {
      const r = await api('/api/auth/resend-verification', { method: 'POST' });
      setMailFlash({ ok: true, text: r.message ?? 'Verification email sent.' });
    } catch (err) {
      setMailFlash({ ok: false, text: errMsg(err) });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Profile" subtitle="Your account details and security" />
      <FlashMessage flash={flash} testId="profile-flash" />

      <Panel title="Account">
        {!p ? (
          <p className="text-sm text-[var(--color-text-muted)]">Loading…</p>
        ) : (
          <dl className="grid gap-4 text-sm sm:grid-cols-2" data-testid="account-info">
            <div><dt className="text-xs text-[var(--color-text-muted)]">Email</dt><dd className="break-all text-[var(--color-text-primary)]">{p.email}</dd></div>
            <div><dt className="text-xs text-[var(--color-text-muted)]">Member since</dt><dd className="text-[var(--color-text-primary)]">{new Date(p.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</dd></div>
            <div><dt className="text-xs text-[var(--color-text-muted)]">Account status</dt><dd><StatusPill tone="ok">Active</StatusPill></dd></div>
            <div><dt className="text-xs text-[var(--color-text-muted)]">Role</dt><dd className="text-[var(--color-text-primary)]">{p.role === 'ADMIN' ? 'Administrator' : 'Member'}</dd></div>
            <div><dt className="text-xs text-[var(--color-text-muted)]">Email verification</dt><dd><StatusPill tone={p.emailVerified ? 'ok' : 'warn'}>{p.emailVerified ? 'Verified' : 'Not verified'}</StatusPill></dd></div>
            <div><dt className="text-xs text-[var(--color-text-muted)]">Age confirmation</dt><dd><StatusPill tone={p.ageConfirmed ? 'ok' : 'warn'}>{p.ageConfirmed ? 'Self-declared 18+' : 'Not confirmed'}</StatusPill></dd></div>
          </dl>
        )}
        {p && !p.emailVerified && (
          <div className="mt-4 space-y-2">
            <Button size="sm" variant="secondary" onClick={resend}>Resend verification email</Button>
            <FlashMessage flash={mailFlash} testId="mail-flash" />
          </div>
        )}
      </Panel>

      <Panel title="Profile picture" description="PNG, JPEG or WebP, up to 2 MB. Only you can see it.">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-accent-purple to-accent-pink text-2xl font-bold text-white">
            {p?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.avatarUrl} alt="Your profile picture" className="h-full w-full object-cover" data-testid="avatar-img" />
            ) : (
              <span aria-hidden>{(p?.displayName || p?.email || '?').slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} id="avatar-file" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
            <label htmlFor="avatar-file" className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[var(--color-border)] px-4 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)]">
              {picBusy ? 'Uploading…' : p?.avatarUrl ? 'Change picture' : 'Upload picture'}
            </label>
            {p?.avatarUrl && <Button variant="ghost" onClick={removePic}>Remove</Button>}
          </div>
        </div>
        <div className="mt-3"><FlashMessage flash={picFlash} testId="pic-flash" /></div>
      </Panel>

      <Panel title="Basic information">
        <form onSubmit={save} className="space-y-4" noValidate>
          <Input label="Display name" name="displayName" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} disabled={!p} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bio" className="text-sm font-medium text-[var(--color-text-secondary)]">Bio</label>
            <textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={500} rows={3} disabled={!p} className={inputClass} />
            <p className="text-xs text-[var(--color-text-muted)]">{bio.length}/500</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tz" className="text-sm font-medium text-[var(--color-text-secondary)]">Time zone</label>
              <select id="tz" value={tz} onChange={(e) => setTz(e.target.value)} disabled={!p} className={inputClass}>
                {(zones.includes(tz) ? zones : [tz, ...zones]).map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="locale" className="text-sm font-medium text-[var(--color-text-secondary)]">Locale</label>
              <select id="locale" value={locale} onChange={(e) => setLocale(e.target.value)} disabled={!p} className={inputClass}>
                {(LOCALES.includes(locale) ? LOCALES : [locale, ...LOCALES]).map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">Changing your email address is not supported yet.</p>
          <Button type="submit" loading={saving} disabled={!p || saving}>Save changes</Button>
        </form>
      </Panel>

      <Panel title="Change password" description="Other devices are signed out when you change it.">
        <form onSubmit={changePw} className="space-y-4" noValidate>
          <FlashMessage flash={pwFlash} testId="pw-flash" />
          <Input label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
          <Input label="New password" name="newPassword" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters" />
          <Input label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          <Button type="submit" loading={pwBusy} disabled={pwBusy || !cur}>Change password</Button>
        </form>
      </Panel>
    </div>
  );
}
