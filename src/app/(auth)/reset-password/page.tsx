'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <Card>
        <CardHeader className="text-center"><CardTitle className="text-2xl">Invalid link</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4 pt-6 text-center text-sm text-text-secondary">
          <p>This password reset link is missing its token.</p>
          <Link href="/forgot-password"><Button className="w-full">Request a new link</Button></Link>
        </CardContent>
      </Card>
    );
  }

  if (done) {
    return (
      <Card>
        <CardHeader className="text-center"><CardTitle className="text-2xl">Password updated</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4 pt-6 text-center text-sm text-text-secondary" data-testid="reset-done">
          <p>Your password has been changed and all other sessions were signed out.</p>
          <Link href="/login"><Button className="w-full">Sign in</Button></Link>
        </CardContent>
      </Card>
    );
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const next: typeof errors = {};
    if (password.length < 8) next.password = 'Password must be at least 8 characters';
    if (confirm !== password) next.confirm = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await api('/api/auth/reset-password', { method: 'POST', json: { token, password } });
      setDone(true);
    } catch (err) {
      setFormError(err instanceof ClientApiError ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Choose a new password</CardTitle>
        <CardDescription>Use at least 8 characters</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {formError} <Link href="/forgot-password" className="underline">Request a new link</Link>
            </div>
          )}
          <Input label="New password" name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" className="w-full" loading={loading} disabled={loading}>Update password</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
