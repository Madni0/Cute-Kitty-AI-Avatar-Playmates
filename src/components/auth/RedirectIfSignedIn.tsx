'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const STAY = ['/reset-password', '/verify-email'];

/** If a valid server-side session exists, leave the login/register/forgot pages. */
export function RedirectIfSignedIn() {
  const pathname = usePathname();
  useEffect(() => {
    if (STAY.some((p) => pathname.startsWith(p))) return;
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (!cancelled && b?.success && b.data?.user) {
          const next = new URLSearchParams(window.location.search).get('redirect');
          window.location.replace(safeRedirect(next) ?? '/dashboard');
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pathname]);
  return null;
}

/** Only same-site absolute paths. */
export function safeRedirect(target: string | null | undefined): string | null {
  if (!target) return null;
  if (!target.startsWith('/') || target.startsWith('//') || target.includes('\\')) return null;
  return target;
}
