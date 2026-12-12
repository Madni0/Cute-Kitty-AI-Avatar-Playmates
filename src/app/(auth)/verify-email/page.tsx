'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';

function Verify() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'working' | 'ok' | 'error'>(token ? 'working' : 'error');
  const [msg, setMsg] = useState(token ? '' : 'This verification link is missing its token.');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true; // tokens are single-use: never submit twice (React strict mode)
    api('/api/auth/verify-email', { method: 'POST', json: { token } })
      .then(() => setState('ok'))
      .catch((e) => {
        setState('error');
        setMsg(e instanceof ClientApiError ? e.message : 'Verification failed.');
      });
  }, [token]);

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">
          {state === 'working' ? 'Verifying…' : state === 'ok' ? 'Email verified' : 'Verification failed'}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-6 text-center text-sm text-text-secondary" data-testid="verify-result" aria-live="polite">
        {state === 'ok' && <p>Thanks! Your email address is verified.</p>}
        {state === 'error' && <p>{msg} Sign in and use &ldquo;Resend verification email&rdquo; to get a new link.</p>}
        {state !== 'working' && (
          <Link href="/dashboard"><Button className="w-full">Go to dashboard</Button></Link>
        )}
      </CardContent>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <Verify />
    </Suspense>
  );
}
