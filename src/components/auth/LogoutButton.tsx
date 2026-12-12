'use client';

import { useState } from 'react';
import { api } from '@/lib/client-api';

export function LogoutButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={className}
      onClick={async () => {
        setBusy(true);
        try {
          await api('/api/auth/logout', { method: 'POST' });
        } catch {
          /* even if the request failed, leave the page; the session expires server-side */
        }
        window.location.href = '/login';
      }}
    >
      {children ?? (busy ? 'Signing out…' : 'Log out')}
    </button>
  );
}
