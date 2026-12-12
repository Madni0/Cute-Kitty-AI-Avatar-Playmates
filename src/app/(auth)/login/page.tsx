'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Button } from '@/components/ui';
import { api, ClientApiError } from '@/lib/client-api';
import { safeRedirect } from '@/components/auth/RedirectIfSignedIn';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const next: typeof errors = {};
    if (!email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await api('/api/auth/login', { method: 'POST', json: { email: email.trim(), password } });
      const target = safeRedirect(new URLSearchParams(window.location.search).get('redirect')) ?? '/dashboard';
      window.location.assign(target);
    } catch (err) {
      setLoading(false);
      if (err instanceof ClientApiError) {
        setFormError(
          err.status === 429
            ? 'Too many attempts. Please wait a few minutes and try again.'
            : err.status === 401
              ? 'Invalid email or password.'
              : err.message
        );
      } else setFormError('Something went wrong. Please try again.');
    }
  };

  return (
    <Card>
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Welcome Back</CardTitle>
        <CardDescription>Sign in to your account</CardDescription>
      </CardHeader>

      <CardContent className="pt-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {formError}
            </div>
          )}
          <Input
            label="Email"
            type="email"
            name="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Input
            label="Password"
            type="password"
            name="password"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-accent-purple-light transition-colors hover:text-accent-purple"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" className="w-full" loading={loading} disabled={loading}>
            Sign In
          </Button>

          <p className="text-center text-sm text-text-muted">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-medium text-accent-purple-light transition-colors hover:text-accent-purple">
              Sign up
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
