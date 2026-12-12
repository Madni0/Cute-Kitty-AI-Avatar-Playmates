'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ emailConfigured: boolean } | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(undefined);
    if (!email.trim()) return setError('Email is required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address');
    setLoading(true);
    try {
      const r = await api<{ emailConfigured?: boolean }>('/api/auth/forgot-password', { method: 'POST', json: { email: email.trim() } });
      setDone({ emailConfigured: r.data?.emailConfigured !== false });
    } catch (err) {
      setError(err instanceof ClientApiError ? (err.status === 429 ? 'Too many requests. Please wait and try again.' : err.message) : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Check your email</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-6 text-center text-sm text-text-secondary" data-testid="forgot-result">
          {done.emailConfigured ? (
            <p>If an account exists for <strong>{email}</strong>, a password reset link is on its way. The link expires soon and can be used once.</p>
          ) : (
            <p>Email delivery is not configured on this server, so no reset email can be sent. Please contact the site administrator.</p>
          )}
          <Link href="/login"><Button variant="secondary" className="w-full">Back to sign in</Button></Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Forgot password</CardTitle>
        <CardDescription>Enter your email and we&apos;ll send you a reset link</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <Input label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" className="w-full" loading={loading} disabled={loading}>Send reset link</Button>
          <p className="text-center text-sm text-text-muted">
            <Link href="/login" className="font-medium text-accent-purple-light hover:text-accent-purple">Back to sign in</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
