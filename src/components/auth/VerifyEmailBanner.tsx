'use client';

import { useState } from 'react';
import { api, ClientApiError } from '@/lib/client-api';

/** Shown when email verification is enforced and the signed-in user has not verified yet. */
export function VerifyEmailBanner() {
  const [state, setState] = useState<{ kind: 'idle' | 'sending' | 'ok' | 'err'; msg?: string }>({ kind: 'idle' });
  return (
    <div role="status" className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1">
        <span>Please verify your email address to chat with characters.</span>
        <button
          type="button"
          disabled={state.kind === 'sending'}
          className="font-semibold underline underline-offset-2 hover:text-white disabled:opacity-60"
          onClick={async () => {
            setState({ kind: 'sending' });
            try {
              const r = await api<{ emailSent?: boolean }>('/api/auth/resend-verification', { method: 'POST' });
              setState({ kind: 'ok', msg: r.message ?? 'Verification email sent.' });
            } catch (e) {
              setState({ kind: 'err', msg: e instanceof ClientApiError ? e.message : 'Could not send email.' });
            }
          }}
        >
          {state.kind === 'sending' ? 'Sending…' : 'Resend verification email'}
        </button>
        {state.msg && <span className={state.kind === 'err' ? 'text-red-300' : 'text-emerald-300'}>{state.msg}</span>}
      </div>
    </div>
  );
}
