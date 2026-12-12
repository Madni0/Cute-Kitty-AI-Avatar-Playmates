'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api, ClientApiError } from '@/lib/client-api';

const OK_COOKIE = 'ck_age_ok';
const BLOCK_COOKIE = 'ck_age_block';

function hasCookie(name: string): boolean {
  return document.cookie.split('; ').some((c) => c.startsWith(`${name}=`));
}

/**
 * Site-wide adults-only gate. It asks for a date of birth and records a SELF-DECLARATION.
 * This is a gate, not identity or age verification, and the server does not rely on it for AI access.
 */
export function AgeGate() {
  const [mode, setMode] = useState<'hidden' | 'ask' | 'blocked'>('hidden');
  const [dob, setDob] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (hasCookie(BLOCK_COOKIE)) setMode('blocked');
    else if (!hasCookie(OK_COOKIE)) setMode('ask');
  }, []);

  if (mode === 'hidden') return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!dob) return setError('Please enter your date of birth.');
    setBusy(true);
    try {
      await api('/api/age/declare', { method: 'POST', json: { birthDate: dob } });
      setMode('hidden');
    } catch (err) {
      if (err instanceof ClientApiError && err.code === 'AGE_RESTRICTED') setMode('blocked');
      else setError(err instanceof ClientApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-gate-title"
      data-testid="age-gate"
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/90 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface p-6 shadow-2xl">
        {mode === 'blocked' ? (
          <>
            <h2 id="age-gate-title" className="text-xl font-bold text-text-primary">Adults only</h2>
            <p className="mt-3 text-sm text-text-secondary">
              Cute Kitty is only for people aged 18 and over. You can&apos;t use this site.
            </p>
          </>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <h2 id="age-gate-title" className="text-xl font-bold text-text-primary">Adults only (18+)</h2>
            <p className="text-sm text-text-secondary">
              This site features fictional adult AI characters. Please enter your date of birth to continue.
            </p>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-secondary">
              Date of birth
              <input
                type="date"
                name="age-gate-dob"
                max={today}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="h-10 w-full rounded-xl border border-border-subtle bg-background px-3 text-sm text-text-primary outline-none focus:border-accent-purple focus:ring-2 focus:ring-accent-purple/40"
              />
            </label>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="h-10 rounded-xl bg-gradient-to-r from-accent-purple to-accent-pink text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Checking…' : 'Enter'}
            </button>
            <p className="text-[11px] leading-relaxed text-text-muted">
              This is a self-declaration. It does not verify your identity.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
